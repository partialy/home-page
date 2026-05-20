import fs from "fs";
import path from "path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "app-out");

function copyIfExists(source, target) {
  if (!fs.existsSync(source)) return;
  fs.cpSync(source, target, { recursive: true });
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeKeepFile(dirPath) {
  ensureDir(dirPath);
  fs.writeFileSync(path.join(dirPath, ".gitkeep"), "");
}

fs.rmSync(outDir, { recursive: true, force: true });
ensureDir(outDir);

copyIfExists(path.join(rootDir, "dist"), path.join(outDir, "dist"));
copyIfExists(path.join(rootDir, "server.cjs"), path.join(outDir, "server.cjs"));
copyIfExists(path.join(rootDir, "server.cjs.map"), path.join(outDir, "server.cjs.map"));
copyIfExists(path.join(rootDir, "package.json"), path.join(outDir, "package.json"));
copyIfExists(path.join(rootDir, "package-lock.json"), path.join(outDir, "package-lock.json"));
copyIfExists(path.join(rootDir, ".env.example"), path.join(outDir, ".env.example"));
copyIfExists(path.join(rootDir, "README.md"), path.join(outDir, "README.md"));

writeKeepFile(path.join(outDir, "data"));
writeKeepFile(path.join(outDir, "uploads", "avatars"));

fs.writeFileSync(
  path.join(outDir, "DEPLOY.md"),
  [
    "# 部署说明",
    "",
    "1. 上传整个 `app-out` 目录到服务器。",
    "2. 在服务器的 `app-out` 目录执行 `npm install --omit=dev`。",
    "3. 按需复制 `.env.example` 为 `.env` 并配置 `PORT`、`API_SECRET_KEY`、`PUBLIC_BASE_URL`。",
    "4. 执行 `npm start` 启动服务。",
    "",
    "服务器 Node.js 版本需支持内置 `node:sqlite`。",
    "SQLite 数据库会在首次启动时自动创建到 `data/database.sqlite`。",
    "用户头像上传文件会保存到 `uploads/avatars/`，数据库只保存头像访问链接。",
    "",
  ].join("\n"),
  "utf8"
);

console.log(`Application package written to ${outDir}`);
