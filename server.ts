import express from "express";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "15mb" }));

// Post-modern Lightweight Pure-JS JSON Data Storage Engine
interface UserRow {
  uuid: string;
  email: string;
  password?: string;
  nickname: string;
  avatar: string | null;
  created_at?: string;
}

interface SyncRow {
  uuid: string;
  payload: string;
  updated_at: string;
}

interface DBStructure {
  users: UserRow[];
  sync_data: SyncRow[];
}

const dbJsonPath = path.join(process.cwd(), "database.json");

function readDB(): DBStructure {
  try {
    if (!fs.existsSync(dbJsonPath)) {
      const initData: DBStructure = { users: [], sync_data: [] };
      fs.writeFileSync(dbJsonPath, JSON.stringify(initData, null, 2), "utf8");
      return initData;
    }
    const content = fs.readFileSync(dbJsonPath, "utf8");
    if (!content.trim()) {
      const initData: DBStructure = { users: [], sync_data: [] };
      fs.writeFileSync(dbJsonPath, JSON.stringify(initData, null, 2), "utf8");
      return initData;
    }
    return JSON.parse(content);
  } catch (err) {
    console.error("Failed to read JSON database, reverting to safe baseline:", err);
    return { users: [], sync_data: [] };
  }
}

function writeDB(data: DBStructure) {
  try {
    fs.writeFileSync(dbJsonPath, JSON.stringify(data, null, 2), "utf8");
  } catch (err) {
    console.error("Failed to persist JSON database to disk:", err);
  }
}

// Emulated Database Adapter to preserve all core server route bindings
const db = {
  serialize(callback: () => void) {
    callback();
  },
  get(query: string, params: any[], callback: (err: any, row: any) => void) {
    try {
      const data = readDB();
      // SELECT uuid FROM users WHERE email = ?
      // SELECT * FROM users WHERE email = ?
      if (query.includes("FROM users WHERE email =")) {
        const email = params[0];
        const user = data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
        return callback(null, user || null);
      }
      // SELECT payload FROM sync_data WHERE uuid = ?
      if (query.includes("FROM sync_data WHERE uuid =")) {
        const uuid = params[0];
        const sync = data.sync_data.find(s => s.uuid === uuid);
        return callback(null, sync || null);
      }
      callback(new Error(`SQL query not modeled in JSON simulator: ${query}`), null);
    } catch (e) {
      callback(e, null);
    }
  },
  run(query: string, params?: any[] | (() => void), callback?: (err: any) => void) {
    let actualParams: any[] = [];
    let actualCallback: ((err: any) => void) | undefined = undefined;

    if (typeof params === "function") {
      actualCallback = params as (err: any) => void;
    } else if (Array.isArray(params)) {
      actualParams = params;
      actualCallback = callback;
    }

    try {
      const data = readDB();
      if (query.toUpperCase().includes("CREATE TABLE") || query.toUpperCase().includes("ALTER TABLE")) {
        if (actualCallback) actualCallback(null);
        return;
      }
      
      // INSERT INTO users (uuid, email, password, nickname, avatar) VALUES (?, ?, ?, ?, ?)
      if (query.includes("INSERT INTO users")) {
        const [uuid, email, password, nickname, avatar] = actualParams;
        const newUser: UserRow = {
          uuid,
          email,
          password,
          nickname,
          avatar: avatar || null,
          created_at: new Date().toISOString()
        };
        data.users.push(newUser);
        writeDB(data);
        if (actualCallback) actualCallback(null);
        return;
      }

      // REPLACE INTO sync_data (uuid, payload, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
      if (query.includes("REPLACE INTO sync_data")) {
        const [uuid, payload] = actualParams;
        const index = data.sync_data.findIndex(s => s.uuid === uuid);
        const syncRow: SyncRow = {
          uuid,
          payload,
          updated_at: new Date().toISOString()
        };
        if (index > -1) {
          data.sync_data[index] = syncRow;
        } else {
          data.sync_data.push(syncRow);
        }
        writeDB(data);
        if (actualCallback) actualCallback(null);
        return;
      }

      if (actualCallback) actualCallback(null);
    } catch (e) {
      if (actualCallback) actualCallback(e);
    }
  }
};

// Auto-initialize base JSON structures
readDB();
console.log(`Connected to stable, compiler-independent JSON core at ${dbJsonPath}`);

function generateUUID() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Secret key middleware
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

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// App registration
app.post("/api/auth/register", authKeyMiddleware, (req, res) => {
  const { email, password, nickname, avatar } = req.body;
  if (!email || !password || !nickname) {
    return res.status(400).json({ error: "Email, password, and nickname are required" });
  }

  db.get("SELECT uuid FROM users WHERE email = ?", [email], (err, row) => {
    if (err) {
      return res.status(500).json({ error: "Database error" });
    }
    if (row) {
      return res.status(400).json({ error: "Email already registered" });
    }

    bcrypt.hash(password, 10, (hashErr, hashedPassword) => {
      if (hashErr) {
        return res.status(500).json({ error: "Password hashing failed" });
      }

      const uuid = generateUUID();
      db.run(
        "INSERT INTO users (uuid, email, password, nickname, avatar) VALUES (?, ?, ?, ?, ?)",
        [uuid, email, hashedPassword, nickname, avatar || null],
        (insertErr) => {
          if (insertErr) {
            return res.status(500).json({ error: "Failed to create user record" });
          }
          res.json({
            success: true,
            user: { uuid, email, nickname, avatar: avatar || null }
          });
        }
      );
    });
  });
});

// App login
app.post("/api/auth/login", authKeyMiddleware, (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  db.get("SELECT * FROM users WHERE email = ?", [email], (err, row: any) => {
    if (err) {
      return res.status(500).json({ error: "Database error" });
    }
    if (!row) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    bcrypt.compare(password, row.password, (cmpErr, isMatch) => {
      if (cmpErr) {
        return res.status(500).json({ error: "Comparison error" });
      }
      if (!isMatch) {
        return res.status(401).json({ error: "Invalid email or password" });
      }
      res.json({
        success: true,
        user: {
          uuid: row.uuid,
          email: row.email,
          nickname: row.nickname,
          avatar: row.avatar || null
        }
      });
    });
  });
});

// App sync push
app.post("/api/sync/push", authKeyMiddleware, (req, res) => {
  const { uuid, payload } = req.body;
  if (!uuid || !payload) {
    return res.status(400).json({ error: "UUID and payload are required" });
  }

  const payloadStr = typeof payload === "string" ? payload : JSON.stringify(payload);
  db.run(
    "REPLACE INTO sync_data (uuid, payload, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
    [uuid, payloadStr],
    (syncErr) => {
      if (syncErr) {
        console.error("Sync error:", syncErr);
        return res.status(500).json({ error: "Failed to save sync payload" });
      }
      res.json({ success: true, message: "Sync successful" });
    }
  );
});

// App sync pull
app.get("/api/sync/pull", authKeyMiddleware, (req, res) => {
  const uuid = req.headers["x-user-uuid"] || req.query.uuid;
  if (!uuid) {
    return res.status(400).json({ error: "User UUID is required" });
  }

  db.get("SELECT payload FROM sync_data WHERE uuid = ?", [uuid], (err, row: any) => {
    if (err) {
      return res.status(500).json({ error: "Database error" });
    }
    if (!row) {
      return res.json({ success: true, payload: null });
    }
    try {
      const parsed = JSON.parse(row.payload);
      res.json({ success: true, payload: parsed });
    } catch {
      res.json({ success: true, payload: row.payload });
    }
  });
});

// Vite Development integration & fallback
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

start();
