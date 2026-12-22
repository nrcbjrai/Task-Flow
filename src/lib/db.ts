import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  Comment,
  Issue,
  IssueEffort,
  IssueLink,
  Subtask,
  User,
  WorkspaceSettings,
} from "./types";

export const DATA_DIR = path.join(process.cwd(), "data");
export const DB_PATH = path.join(DATA_DIR, "taskflow.db");
export const BACKUP_DIR = path.join(DATA_DIR, "backups");
const MAX_BACKUPS = 12;

export interface BackupFileInfo {
  filename: string;
  size: number;
  created_at: string;
}

export function isValidBackupFilename(filename: string): boolean {
  return /^taskflow-[a-zA-Z0-9_-]+\.db$/.test(filename);
}

export function closeDb(): void {
  if (globalThis.__taskflowDb) {
    try {
      globalThis.__taskflowDb.close();
    } catch {
      // ignore close errors
    }
    globalThis.__taskflowDb = undefined;
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __taskflowDb: DatabaseSync | undefined;
}

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPasswordSync(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const hash = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (hash.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(hash, keyBuf);
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#3b82f6',
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      issue_key TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'backlog',
      priority TEXT NOT NULL DEFAULT 'medium',
      type TEXT NOT NULL DEFAULT 'task',
      labels TEXT NOT NULL DEFAULT '[]',
      project TEXT,
      impact INTEGER NOT NULL DEFAULT 3,
      effort TEXT NOT NULL DEFAULT 'M',
      links TEXT NOT NULL DEFAULT '[]',
      is_archived INTEGER NOT NULL DEFAULT 0,
      assignee_id INTEGER,
      reporter_id INTEGER,
      external_reporter_name TEXT,
      external_reporter_email TEXT,
      source TEXT NOT NULL DEFAULT 'internal',
      position INTEGER NOT NULL DEFAULT 0,
      start_date TEXT,
      due_date TEXT,
      finish_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS subtasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      issue_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      is_done INTEGER NOT NULL DEFAULT 0,
      assignee_id INTEGER,
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
      FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      issue_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migrations for existing databases
  const cols = db
    .prepare("PRAGMA table_info(issues)")
    .all() as Array<Record<string, unknown>>;
  const colNames = new Set(cols.map((c) => String(c.name)));
  if (!colNames.has("start_date")) {
    db.exec("ALTER TABLE issues ADD COLUMN start_date TEXT");
  }
  if (!colNames.has("finish_date")) {
    db.exec("ALTER TABLE issues ADD COLUMN finish_date TEXT");
  }
  if (!colNames.has("project")) {
    db.exec("ALTER TABLE issues ADD COLUMN project TEXT");
  }
  if (!colNames.has("impact")) {
    db.exec("ALTER TABLE issues ADD COLUMN impact INTEGER NOT NULL DEFAULT 3");
  }
  if (!colNames.has("effort")) {
    db.exec("ALTER TABLE issues ADD COLUMN effort TEXT NOT NULL DEFAULT 'M'");
  }
  if (!colNames.has("links")) {
    db.exec("ALTER TABLE issues ADD COLUMN links TEXT NOT NULL DEFAULT '[]'");
  }
  if (!colNames.has("is_archived")) {
    db.exec("ALTER TABLE issues ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0");
  }

  const userCount = db.prepare("SELECT COUNT(*) as c FROM users").get() as {
    c: number;
  };
  if (userCount.c === 0) {
    seedInitialUsers(db);
  }
}

const SEED_COLORS = ["#2563eb", "#059669", "#9333ea", "#d97706", "#e11d48"];

function seedInitialUsers(db: DatabaseSync) {
  const now = new Date().toISOString();
  const rawSeed = process.env.SEED_ADMIN_USERS ?? "";
  const pairs = rawSeed
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const insertUser = db.prepare(
    `INSERT OR IGNORE INTO users (name, username, password_hash, avatar_color, role, created_at)
     VALUES (?, ?, ?, ?, 'admin', ?)`
  );

  pairs.forEach((pair, idx) => {
    const colonIdx = pair.indexOf(":");
    if (colonIdx <= 0) return;
    const username = pair.slice(0, colonIdx).trim().toLowerCase();
    const password = pair.slice(colonIdx + 1).trim();
    if (!username || !password) return;
    const color = SEED_COLORS[idx % SEED_COLORS.length];
    insertUser.run(username, username, hashPasswordSync(password), color, now);
  });

  db.prepare(
    "INSERT OR IGNORE INTO meta (key, value) VALUES ('next_issue_num', '1')"
  ).run();
}

export function getDb(): DatabaseSync {
  if (!globalThis.__taskflowDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    globalThis.__taskflowDb = db;
  }
  return globalThis.__taskflowDb;
}

export function getNextIssueKey(db: DatabaseSync): string {
  const row = db
    .prepare("SELECT value FROM meta WHERE key = 'next_issue_num'")
    .get() as { value: string } | undefined;
  const nextNum = row ? parseInt(row.value, 10) : 1;
  db.prepare(
    "INSERT OR REPLACE INTO meta (key, value) VALUES ('next_issue_num', ?)"
  ).run(String(nextNum + 1));
  return `TF-${nextNum}`;
}

export function getWorkspaceSettings(db: DatabaseSync): WorkspaceSettings {
  const rows = db
    .prepare("SELECT key, value FROM meta")
    .all() as Array<Record<string, unknown>>;
  const map = new Map<string, string>();
  for (const r of rows) {
    map.set(String(r.key), String(r.value));
  }
  const wipRaw = parseInt(map.get("wip_limit_in_progress") ?? "2", 10);
  return {
    wip_limit_in_progress: Number.isFinite(wipRaw) && wipRaw >= 0 ? wipRaw : 2,
    discord_webhook_url: map.get("discord_webhook_url") ?? "",
    telegram_bot_token: map.get("telegram_bot_token") ?? "",
    telegram_chat_id: map.get("telegram_chat_id") ?? "",
    custom_webhook_url: map.get("custom_webhook_url") ?? "",
  };
}

export function saveWorkspaceSettings(
  db: DatabaseSync,
  settings: Partial<WorkspaceSettings>
): WorkspaceSettings {
  const upsert = db.prepare(
    "INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)"
  );
  if (settings.wip_limit_in_progress !== undefined) {
    const val = Math.max(0, Math.min(99, Number(settings.wip_limit_in_progress) || 0));
    upsert.run("wip_limit_in_progress", String(val));
  }
  if (settings.discord_webhook_url !== undefined) {
    upsert.run("discord_webhook_url", String(settings.discord_webhook_url).trim());
  }
  if (settings.telegram_bot_token !== undefined) {
    upsert.run("telegram_bot_token", String(settings.telegram_bot_token).trim());
  }
  if (settings.telegram_chat_id !== undefined) {
    upsert.run("telegram_chat_id", String(settings.telegram_chat_id).trim());
  }
  if (settings.custom_webhook_url !== undefined) {
    upsert.run("custom_webhook_url", String(settings.custom_webhook_url).trim());
  }
  return getWorkspaceSettings(db);
}

export function listUsers(db: DatabaseSync): User[] {
  const rows = db
    .prepare(
      "SELECT id, name, username, avatar_color, role, created_at FROM users ORDER BY name ASC"
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    username: String(row.username),
    avatar_color: String(row.avatar_color),
    role: String(row.role),
    created_at: String(row.created_at),
  }));
}

export function listIssuesWithSubtasks(db: DatabaseSync): Issue[] {
  const users = listUsers(db);
  const userMap = new Map<number, User>();
  for (const u of users) userMap.set(u.id, u);

  const issueRows = db
    .prepare("SELECT * FROM issues ORDER BY position ASC, id DESC")
    .all() as Array<Record<string, unknown>>;

  const subtaskRows = db
    .prepare("SELECT * FROM subtasks ORDER BY position ASC, id ASC")
    .all() as Array<Record<string, unknown>>;

  const commentRows = db
    .prepare("SELECT * FROM comments ORDER BY id ASC")
    .all() as Array<Record<string, unknown>>;

  const subtasksByIssue = new Map<number, Subtask[]>();
  for (const st of subtaskRows) {
    const issueId = Number(st.issue_id);
    const assigneeId = st.assignee_id != null ? Number(st.assignee_id) : null;
    const assigneeUser = assigneeId ? userMap.get(assigneeId) : null;
    const item: Subtask = {
      id: Number(st.id),
      issue_id: issueId,
      title: String(st.title),
      is_done: Boolean(st.is_done),
      assignee_id: assigneeId,
      assignee: assigneeUser
        ? {
            id: assigneeUser.id,
            name: assigneeUser.name,
            avatar_color: assigneeUser.avatar_color,
          }
        : null,
      position: Number(st.position ?? 0),
      created_at: String(st.created_at),
    };
    const arr = subtasksByIssue.get(issueId) ?? [];
    arr.push(item);
    subtasksByIssue.set(issueId, arr);
  }

  const commentsByIssue = new Map<number, Comment[]>();
  for (const cm of commentRows) {
    const issueId = Number(cm.issue_id);
    const userId = Number(cm.user_id);
    const author = userMap.get(userId);
    const item: Comment = {
      id: Number(cm.id),
      issue_id: issueId,
      user_id: userId,
      user: author
        ? {
            id: author.id,
            name: author.name,
            username: author.username,
            avatar_color: author.avatar_color,
          }
        : null,
      content: String(cm.content),
      created_at: String(cm.created_at),
    };
    const arr = commentsByIssue.get(issueId) ?? [];
    arr.push(item);
    commentsByIssue.set(issueId, arr);
  }

  return issueRows.map((row) => {
    const id = Number(row.id);
    const assigneeId = row.assignee_id != null ? Number(row.assignee_id) : null;
    const reporterId = row.reporter_id != null ? Number(row.reporter_id) : null;
    const assigneeUser = assigneeId ? userMap.get(assigneeId) : null;
    const reporterUser = reporterId ? userMap.get(reporterId) : null;

    let labels: string[] = [];
    try {
      const parsed = JSON.parse(String(row.labels ?? "[]"));
      if (Array.isArray(parsed)) labels = parsed.map(String);
    } catch {
      labels = [];
    }

    let links: IssueLink[] = [];
    try {
      const parsed = JSON.parse(String(row.links ?? "[]"));
      if (Array.isArray(parsed)) {
        links = parsed
          .filter((l) => l && typeof l.url === "string")
          .map((l) => ({
            title: String(l.title || l.url),
            url: String(l.url),
          }));
      }
    } catch {
      links = [];
    }

    const rawEffort = String(row.effort ?? "M");
    const effort: IssueEffort =
      rawEffort === "S" || rawEffort === "L" ? rawEffort : "M";
    const impactNum = Number(row.impact ?? 3);
    const impact =
      Number.isFinite(impactNum) && impactNum >= 1 && impactNum <= 5
        ? Math.round(impactNum)
        : 3;

    return {
      id,
      issue_key: String(row.issue_key),
      title: String(row.title),
      description: String(row.description ?? ""),
      status: String(row.status) as Issue["status"],
      priority: String(row.priority) as Issue["priority"],
      type: String(row.type) as Issue["type"],
      labels,
      project: row.project ? String(row.project) : null,
      impact,
      effort,
      links,
      is_archived: Boolean(row.is_archived),
      assignee_id: assigneeId,
      assignee: assigneeUser
        ? {
            id: assigneeUser.id,
            name: assigneeUser.name,
            username: assigneeUser.username,
            avatar_color: assigneeUser.avatar_color,
          }
        : null,
      reporter_id: reporterId,
      reporter: reporterUser
        ? {
            id: reporterUser.id,
            name: reporterUser.name,
            username: reporterUser.username,
            avatar_color: reporterUser.avatar_color,
          }
        : null,
      external_reporter_name: row.external_reporter_name
        ? String(row.external_reporter_name)
        : null,
      external_reporter_email: row.external_reporter_email
        ? String(row.external_reporter_email)
        : null,
      source: String(row.source) as Issue["source"],
      position: Number(row.position ?? 0),
      start_date: row.start_date ? String(row.start_date) : null,
      due_date: row.due_date ? String(row.due_date) : null,
      finish_date: row.finish_date ? String(row.finish_date) : null,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
      subtasks: subtasksByIssue.get(id) ?? [],
      comments: commentsByIssue.get(id) ?? [],
    };
  });
}

export function getIssueById(db: DatabaseSync, id: number): Issue | null {
  const all = listIssuesWithSubtasks(db);
  return all.find((i) => i.id === id) ?? null;
}

export function listBackups(): BackupFileInfo[] {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => isValidBackupFilename(f));

  return files
    .map((filename) => {
      const stat = fs.statSync(path.join(BACKUP_DIR, filename));
      return {
        filename,
        size: stat.size,
        created_at: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function createBackup(label?: string): BackupFileInfo {
  const db = getDb();
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const safeLabel = label
    ? `-${label.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20)}`
    : "";
  const filename = `taskflow-${stamp}${safeLabel}.db`;
  const targetPath = path.join(BACKUP_DIR, filename);

  // SQLite VACUUM INTO creates a consistent online hot backup safely in WAL mode
  const escapedPath = targetPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escapedPath}'`);

  // Prune old backups beyond MAX_BACKUPS
  const all = listBackups();
  if (all.length > MAX_BACKUPS) {
    for (const old of all.slice(MAX_BACKUPS)) {
      try {
        fs.unlinkSync(path.join(BACKUP_DIR, old.filename));
      } catch {
        // ignore prune error
      }
    }
  }

  const stat = fs.statSync(targetPath);
  return {
    filename,
    size: stat.size,
    created_at: stat.mtime.toISOString(),
  };
}

export function validateSqliteBackupFile(filePath: string): void {
  const testDb = new DatabaseSync(filePath, { readOnly: true });
  try {
    const check = testDb.prepare("PRAGMA integrity_check").get() as
      | { integrity_check?: string }
      | undefined;
    if (!check || check.integrity_check !== "ok") {
      throw new Error("ไฟล์ Backup เสียหายหรือไม่สมบูรณ์ (integrity check failed)");
    }
    const tables = testDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name: string }>;
    const names = new Set(tables.map((t) => String(t.name)));
    if (!names.has("users") || !names.has("issues")) {
      throw new Error("ไฟล์นี้ไม่ใช่ฐานข้อมูลของ TaskFlow (ไม่พบตาราง users/issues)");
    }
  } finally {
    testDb.close();
  }
}

export function restoreBackupFromPath(sourcePath: string): BackupFileInfo {
  validateSqliteBackupFile(sourcePath);

  // Create a safety backup of the current database before replacing
  const safetyBackup = createBackup("pre-restore");

  closeDb();

  // Remove WAL/SHM sidecar files before replacing DB
  for (const suffix of ["-wal", "-shm"]) {
    const sidecar = `${DB_PATH}${suffix}`;
    if (fs.existsSync(sidecar)) {
      fs.unlinkSync(sidecar);
    }
  }

  fs.copyFileSync(sourcePath, DB_PATH);

  // Re-open and ensure schema migrations are applied
  getDb();
  return safetyBackup;
}
