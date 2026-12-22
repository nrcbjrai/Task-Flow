import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const PROJECT_DIR = path.resolve(import.meta.dirname, "..");
const DATA_DIR = path.join(PROJECT_DIR, "data");
const DB_PATH = path.join(DATA_DIR, "taskflow.db");
const BACKUP_DIR = path.join(DATA_DIR, "backups");
const MAX_BACKUPS = 12;

if (!fs.existsSync(DB_PATH)) {
  console.error("Database not found at:", DB_PATH);
  process.exit(1);
}

fs.mkdirSync(BACKUP_DIR, { recursive: true });

const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
const filename = `taskflow-${stamp}-weekly.db`;
const targetPath = path.join(BACKUP_DIR, filename);

const db = new DatabaseSync(DB_PATH);
try {
  const escaped = targetPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}'`);
} finally {
  db.close();
}

const backups = fs
  .readdirSync(BACKUP_DIR)
  .filter((f) => /^taskflow-[a-zA-Z0-9_-]+\.db$/.test(f))
  .map((f) => ({
    filename: f,
    mtime: fs.statSync(path.join(BACKUP_DIR, f)).mtimeMs,
  }))
  .sort((a, b) => b.mtime - a.mtime);

if (backups.length > MAX_BACKUPS) {
  for (const old of backups.slice(MAX_BACKUPS)) {
    fs.unlinkSync(path.join(BACKUP_DIR, old.filename));
  }
}

const sizeKb = (fs.statSync(targetPath).size / 1024).toFixed(1);
console.log(`[${now.toISOString()}] Backup created: ${filename} (${sizeKb} KB), kept ${Math.min(backups.length, MAX_BACKUPS)} files.`);
