import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";
import cors from "cors";
import multer from "multer";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = Number(process.env.PORT || 3000);

const dataDir = path.join(process.cwd(), "data");
const uploadsDir = path.join(process.cwd(), "uploads");
const avatarsDir = path.join(uploadsDir, "avatars");
const iconsDir = path.join(uploadsDir, "icons");
const dbPath = path.join(dataDir, "database.sqlite");

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(avatarsDir, { recursive: true });
fs.mkdirSync(iconsDir, { recursive: true });
app.use("*", (req, _res, next) => {
  console.log(`[${new Date().toLocaleString()}][${req.method}]${req.originalUrl}`);
  next();
})
app.set("trust proxy", true);
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(uploadsDir));

interface UserRow {
  uuid: string;
  email: string;
  password: string;
  nickname: string;
  avatar: string | null;
  created_at: string;
}

interface SyncRow {
  uuid: string;
  payload: string;
  updated_at: string;
}

const db = new DatabaseSync(dbPath);

function dbRun(sql: string, params: SQLInputValue[] = []) {
  db.prepare(sql).run(...params);
}

function dbGet<T>(sql: string, params: SQLInputValue[] = []) {
  return db.prepare(sql).get(...params) as T | undefined;
}

async function initDB() {
  await dbRun(`
    CREATE TABLE IF NOT EXISTS users (
      uuid TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password TEXT NOT NULL,
      nickname TEXT NOT NULL,
      avatar TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS sync_data (
      uuid TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  console.log(`SQLite database ready at ${dbPath}`);
}

function generateUUID() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function normalizeBaseUrl(req: express.Request) {
  const publicBaseUrl = process.env.PUBLIC_BASE_URL?.trim();
  if (publicBaseUrl) {
    return publicBaseUrl.replace(/\/+$/, "");
  }
  return `${req.protocol}://${req.get("host")}`;
}

function buildAvatarLink(req: express.Request, file: Express.Multer.File) {
  return `${normalizeBaseUrl(req)}/uploads/avatars/${file.filename}`;
}

function buildIconLink(req: express.Request, file: Express.Multer.File) {
  return `${normalizeBaseUrl(req)}/uploads/icons/${file.filename}`;
}

function cleanupUploadedFile(file?: Express.Multer.File) {
  if (!file) return;
  fs.unlink(file.path, (err) => {
    if (err) console.error("Failed to remove unused uploaded avatar:", err);
  });
}

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, avatarsDir);
  },
  filename: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    callback(null, `${generateUUID()}${ext || ".png"}`);
  },
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype.startsWith("image/")) {
      callback(null, true);
      return;
    }
    callback(new Error("Only image uploads are allowed"));
  },
}).single("avatar");

function uploadAvatarMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  avatarUpload(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    const message = err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
      ? "Avatar image must be less than 2MB"
      : err.message || "Avatar upload failed";
    res.status(400).json({ error: message });
  });
}

const iconStorage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, iconsDir);
  },
  filename: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    callback(null, `${generateUUID()}${ext || ".png"}`);
  },
});

const iconUpload = multer({
  storage: iconStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype.startsWith("image/")) {
      callback(null, true);
      return;
    }
    callback(new Error("Only image uploads are allowed"));
  },
}).single("icon");

function uploadIconMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  iconUpload(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    const message = err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
      ? "Icon image must be less than 2MB"
      : err.message || "Icon upload failed";
    res.status(400).json({ error: message });
  });
}

function authKeyMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  const secretKey = process.env.API_SECRET_KEY;
  if (!secretKey) {
    return next();
  }

  const clientKey = req.headers["x-api-key"] || req.headers["authorization"]?.toString().replace(/^Bearer /, "");
  if (clientKey === secretKey) {
    return next();
  }

  return res.status(401).json({ error: "Unauthorized: Invalid or missing API Key (X-API-Key)" });
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/upload/icon", authKeyMiddleware, uploadIconMiddleware, (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No icon file uploaded" });
  }
  return res.json({ success: true, url: buildIconLink(req, req.file) });
});

app.post("/api/auth/register", authKeyMiddleware, uploadAvatarMiddleware, async (req, res) => {
  const { email, password, nickname } = req.body;
  const avatar = req.file ? buildAvatarLink(req, req.file) : req.body.avatar || null;

  if (!email || !password || !nickname) {
    cleanupUploadedFile(req.file);
    return res.status(400).json({ error: "Email, password, and nickname are required" });
  }

  try {
    const existingUser = await dbGet<Pick<UserRow, "uuid">>(
      "SELECT uuid FROM users WHERE email = ?",
      [email]
    );
    if (existingUser) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ error: "Email already registered" });
    }

    const uuid = generateUUID();
    const hashedPassword = await bcrypt.hash(password, 10);
    await dbRun(
      "INSERT INTO users (uuid, email, password, nickname, avatar) VALUES (?, ?, ?, ?, ?)",
      [uuid, email, hashedPassword, nickname, avatar]
    );

    return res.json({
      success: true,
      user: { uuid, email, nickname, avatar },
    });
  } catch (err) {
    cleanupUploadedFile(req.file);
    console.error("Failed to register user:", err);
    return res.status(500).json({ error: "Failed to create user record" });
  }
});

app.post("/api/auth/login", authKeyMiddleware, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  try {
    const user = await dbGet<UserRow>("SELECT * FROM users WHERE email = ?", [email]);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    return res.json({
      success: true,
      user: {
        uuid: user.uuid,
        email: user.email,
        nickname: user.nickname,
        avatar: user.avatar || null,
      },
    });
  } catch (err) {
    console.error("Failed to login user:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

app.post("/api/sync/push", authKeyMiddleware, async (req, res) => {
  const { uuid, payload } = req.body;
  if (!uuid || !payload) {
    return res.status(400).json({ error: "UUID and payload are required" });
  }

  const payloadStr = typeof payload === "string" ? payload : JSON.stringify(payload);
  try {
    await dbRun(
      "REPLACE INTO sync_data (uuid, payload, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
      [uuid, payloadStr]
    );
    return res.json({ success: true, message: "Sync successful" });
  } catch (err) {
    console.error("Sync error:", err);
    return res.status(500).json({ error: "Failed to save sync payload" });
  }
});

app.get("/api/sync/pull", authKeyMiddleware, async (req, res) => {
  const rawUuid = req.headers["x-user-uuid"] || req.query.uuid;
  const uuid = Array.isArray(rawUuid) ? rawUuid[0] : rawUuid;
  if (!uuid) {
    return res.status(400).json({ error: "User UUID is required" });
  }

  try {
    const row = await dbGet<SyncRow>("SELECT payload FROM sync_data WHERE uuid = ?", [String(uuid)]);
    if (!row) {
      return res.json({ success: true, payload: null });
    }

    try {
      return res.json({ success: true, payload: JSON.parse(row.payload) });
    } catch {
      return res.json({ success: true, payload: row.payload });
    }
  } catch (err) {
    console.error("Failed to pull sync payload:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

async function start() {
  await initDB();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
