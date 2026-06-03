import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import cors from "cors";
import multer from "multer";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = Number(process.env.PORT || 3000);
const AUTH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const dataDir = path.join(process.cwd(), "data");
const uploadsDir = path.join(process.cwd(), "uploads");
const avatarsDir = path.join(uploadsDir, "avatars");
const iconsDir = path.join(uploadsDir, "icons");
const backgroundsDir = path.join(uploadsDir, "backgrounds");
const dbPath = path.join(dataDir, "database.sqlite");

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(avatarsDir, { recursive: true });
fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(backgroundsDir, { recursive: true });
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

interface AuthTokenRow {
  token_hash: string;
  uuid: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

interface ImageUrlRecordRow {
  id: string;
  user_id: string;
  file_name: string;
  full_url: string;
  thumb_url: string;
  cover_url: string;
  created_at: string;
}

type AuthedRequest = express.Request & {
  authUser?: UserRow;
  authToken?: string;
};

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

  await dbRun(`
    CREATE TABLE IF NOT EXISTS auth_tokens (
      token_hash TEXT PRIMARY KEY,
      uuid TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (uuid) REFERENCES users(uuid) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS image_url_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      full_url TEXT NOT NULL,
      thumb_url TEXT NOT NULL,
      cover_url TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(uuid) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE INDEX IF NOT EXISTS idx_image_url_records_user_id_created_at
    ON image_url_records (user_id, created_at DESC)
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

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function createTokenExpiry() {
  return new Date(Date.now() + AUTH_TOKEN_TTL_MS).toISOString();
}

function toPublicUser(user: UserRow) {
  return {
    uuid: user.uuid,
    email: user.email,
    nickname: user.nickname,
    avatar: user.avatar || null,
  };
}

async function issueAuthToken(uuid: string) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = createTokenExpiry();
  await dbRun(
    "INSERT INTO auth_tokens (token_hash, uuid, expires_at) VALUES (?, ?, ?)",
    [tokenHash, uuid, expiresAt]
  );
  return { token, expiresAt };
}

function readBearerToken(req: express.Request) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

async function getUserByToken(token: string) {
  const tokenHash = hashToken(token);
  const tokenRow = await dbGet<AuthTokenRow>(
    "SELECT * FROM auth_tokens WHERE token_hash = ?",
    [tokenHash]
  );
  if (!tokenRow) return null;

  if (Date.parse(tokenRow.expires_at) <= Date.now()) {
    await dbRun("DELETE FROM auth_tokens WHERE token_hash = ?", [tokenHash]);
    return null;
  }

  const user = await dbGet<UserRow>("SELECT * FROM users WHERE uuid = ?", [tokenRow.uuid]);
  if (!user) {
    await dbRun("DELETE FROM auth_tokens WHERE token_hash = ?", [tokenHash]);
    return null;
  }

  return user;
}

async function refreshAuthToken(token: string) {
  const expiresAt = createTokenExpiry();
  await dbRun(
    "UPDATE auth_tokens SET expires_at = ?, updated_at = CURRENT_TIMESTAMP WHERE token_hash = ?",
    [expiresAt, hashToken(token)]
  );
  return expiresAt;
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

function buildBackgroundLink(req: express.Request, file: Express.Multer.File) {
  return `${normalizeBaseUrl(req)}/uploads/backgrounds/${file.filename}`;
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

const backgroundStorage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, backgroundsDir);
  },
  filename: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    callback(null, `${generateUUID()}${ext || ".png"}`);
  },
});

const backgroundUpload = multer({
  storage: backgroundStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype.startsWith("image/")) {
      callback(null, true);
      return;
    }
    callback(new Error("Only image uploads are allowed"));
  },
}).single("background");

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

function uploadBackgroundMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  backgroundUpload(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    const message = err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
      ? "Background image must be less than 5MB"
      : err.message || "Background upload failed";
    res.status(400).json({ error: message });
  });
}

async function requireAuthTokenMiddleware(req: AuthedRequest, res: express.Response, next: express.NextFunction) {
  const token = readBearerToken(req);
  if (!token) {
    cleanupUploadedFile(req.file);
    return res.status(401).json({ error: "Login token is required" });
  }

  try {
    const user = await getUserByToken(token);
    if (!user) {
      cleanupUploadedFile(req.file);
      return res.status(401).json({ error: "Invalid or expired login token" });
    }
    req.authUser = user;
    req.authToken = token;
    return next();
  } catch (err) {
    cleanupUploadedFile(req.file);
    console.error("Failed to validate user session:", err);
    return res.status(500).json({ error: "Database error" });
  }
}

function collectUploadUrls(value: unknown, urls = new Set<string>()) {
  if (typeof value === "string") {
    if (value.includes("/uploads/icons/") || value.includes("/uploads/backgrounds/")) {
      urls.add(value);
    }
    return urls;
  }

  if (Array.isArray(value)) {
    value.forEach((item) => collectUploadUrls(item, urls));
    return urls;
  }

  if (value && typeof value === "object") {
    Object.values(value).forEach((item) => collectUploadUrls(item, urls));
  }

  return urls;
}

function uploadUrlToLocalPath(fileUrl: string) {
  try {
    const parsedUrl = fileUrl.startsWith("http")
      ? new URL(fileUrl)
      : new URL(fileUrl, "http://local");
    const decodedPath = decodeURIComponent(parsedUrl.pathname);
    if (!decodedPath.startsWith("/uploads/icons/") && !decodedPath.startsWith("/uploads/backgrounds/")) {
      return null;
    }

    const relativePath = decodedPath.replace(/^\/uploads\//, "");
    const localPath = path.resolve(uploadsDir, relativePath);
    const uploadsRoot = path.resolve(uploadsDir);
    if (!localPath.startsWith(uploadsRoot + path.sep)) {
      return null;
    }
    return localPath;
  } catch {
    return null;
  }
}

function cleanupReferencedUploadFiles(payload: unknown) {
  const urls = collectUploadUrls(payload);
  urls.forEach((url) => {
    const localPath = uploadUrlToLocalPath(url);
    if (!localPath) return;
    fs.unlink(localPath, (err) => {
      if (err && err.code !== "ENOENT") {
        console.error("Failed to remove referenced upload file:", err);
      }
    });
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/upload/icon", requireAuthTokenMiddleware, uploadIconMiddleware, (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No icon file uploaded" });
  }
  return res.json({ success: true, url: buildIconLink(req, req.file) });
});

app.post("/api/upload/background", requireAuthTokenMiddleware, uploadBackgroundMiddleware, (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No background file uploaded" });
  }
  return res.json({ success: true, url: buildBackgroundLink(req, req.file) });
});

app.post("/api/image-url-records", requireAuthTokenMiddleware, async (req: AuthedRequest, res) => {
  const { fileName, fullUrl, thumbUrl, coverUrl } = req.body;
  const normalizedRecord = {
    fileName: typeof fileName === "string" ? fileName.trim() : "",
    fullUrl: typeof fullUrl === "string" ? fullUrl.trim() : "",
    thumbUrl: typeof thumbUrl === "string" ? thumbUrl.trim() : "",
    coverUrl: typeof coverUrl === "string" ? coverUrl.trim() : "",
  };

  if (!normalizedRecord.fileName || !normalizedRecord.fullUrl || !normalizedRecord.thumbUrl || !normalizedRecord.coverUrl) {
    return res.status(400).json({ error: "fileName, fullUrl, thumbUrl, and coverUrl are required" });
  }

  try {
    const record: ImageUrlRecordRow = {
      id: generateUUID(),
      user_id: req.authUser!.uuid,
      file_name: normalizedRecord.fileName,
      full_url: normalizedRecord.fullUrl,
      thumb_url: normalizedRecord.thumbUrl,
      cover_url: normalizedRecord.coverUrl,
      created_at: new Date().toISOString(),
    };

    await dbRun(
      `INSERT INTO image_url_records
        (id, user_id, file_name, full_url, thumb_url, cover_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.user_id,
        record.file_name,
        record.full_url,
        record.thumb_url,
        record.cover_url,
        record.created_at,
      ]
    );

    return res.json({
      success: true,
      record: {
        id: record.id,
        userId: record.user_id,
        fileName: record.file_name,
        fullUrl: record.full_url,
        thumbUrl: record.thumb_url,
        coverUrl: record.cover_url,
        createdAt: record.created_at,
      },
    });
  } catch (err) {
    console.error("Failed to save image URL record:", err);
    return res.status(500).json({ error: "Failed to save image URL record" });
  }
});

app.post("/api/auth/register", uploadAvatarMiddleware, async (req, res) => {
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

    const auth = await issueAuthToken(uuid);
    return res.json({
      success: true,
      ...auth,
      user: { uuid, email, nickname, avatar },
    });
  } catch (err) {
    cleanupUploadedFile(req.file);
    console.error("Failed to register user:", err);
    return res.status(500).json({ error: "Failed to create user record" });
  }
});

app.post("/api/auth/login", async (req, res) => {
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

    const auth = await issueAuthToken(user.uuid);
    return res.json({
      success: true,
      ...auth,
      user: toPublicUser(user),
    });
  } catch (err) {
    console.error("Failed to login user:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

app.get("/api/auth/session", requireAuthTokenMiddleware, async (req: AuthedRequest, res) => {
  if (!req.authUser || !req.authToken) {
    return res.status(401).json({ error: "Invalid login token" });
  }

  try {
    const expiresAt = await refreshAuthToken(req.authToken);
    return res.json({
      success: true,
      token: req.authToken,
      expiresAt,
      user: toPublicUser(req.authUser),
    });
  } catch (err) {
    console.error("Failed to refresh login session:", err);
    return res.status(500).json({ error: "Failed to refresh login session" });
  }
});

app.post("/api/auth/logout", requireAuthTokenMiddleware, async (req: AuthedRequest, res) => {
  if (req.authToken) {
    await dbRun("DELETE FROM auth_tokens WHERE token_hash = ?", [hashToken(req.authToken)]);
  }
  return res.json({ success: true });
});

app.post("/api/sync/push", requireAuthTokenMiddleware, async (req: AuthedRequest, res) => {
  const { payload } = req.body;
  if (!payload) {
    return res.status(400).json({ error: "Payload is required" });
  }

  const payloadStr = typeof payload === "string" ? payload : JSON.stringify(payload);
  try {
    await dbRun(
      "REPLACE INTO sync_data (uuid, payload, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
      [req.authUser!.uuid, payloadStr]
    );
    return res.json({ success: true, message: "Sync successful" });
  } catch (err) {
    console.error("Sync error:", err);
    return res.status(500).json({ error: "Failed to save sync payload" });
  }
});

app.get("/api/sync/pull", requireAuthTokenMiddleware, async (req: AuthedRequest, res) => {
  try {
    const row = await dbGet<SyncRow>("SELECT payload FROM sync_data WHERE uuid = ?", [req.authUser!.uuid]);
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

app.delete("/api/sync/cloud", requireAuthTokenMiddleware, async (req: AuthedRequest, res) => {
  try {
    const uuid = req.authUser!.uuid;
    const row = await dbGet<SyncRow>("SELECT payload FROM sync_data WHERE uuid = ?", [uuid]);
    if (row) {
      try {
        cleanupReferencedUploadFiles(JSON.parse(row.payload));
      } catch {
        cleanupReferencedUploadFiles(row.payload);
      }
    }

    await dbRun("DELETE FROM sync_data WHERE uuid = ?", [uuid]);
    return res.json({ success: true });
  } catch (err) {
    console.error("Failed to delete cloud sync data:", err);
    return res.status(500).json({ error: "Failed to delete cloud data" });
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
