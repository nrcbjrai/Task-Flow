import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  BACKUP_DIR,
  isValidBackupFilename,
  listBackups,
  restoreBackupFromPath,
} from "@/lib/db";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentType = req.headers.get("content-type") ?? "";

  // Case 1: Upload a .db file via multipart/form-data
  if (contentType.includes("multipart/form-data")) {
    let tempPath: string | null = null;
    try {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!file || !(file instanceof File)) {
        return NextResponse.json(
          { error: "กรุณาเลือกไฟล์ .db สำหรับ Restore" },
          { status: 400 }
        );
      }
      if (!file.name.toLowerCase().endsWith(".db")) {
        return NextResponse.json(
          { error: "รองรับเฉพาะไฟล์ .db เท่านั้น" },
          { status: 400 }
        );
      }
      if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "ขนาดไฟล์ต้องอยู่ระหว่าง 1 byte ถึง 50 MB" },
          { status: 400 }
        );
      }

      const buf = Buffer.from(await file.arrayBuffer());
      // Check SQLite magic header ("SQLite format 3\0")
      const header = buf.subarray(0, 16).toString("utf8");
      if (!header.startsWith("SQLite format 3")) {
        return NextResponse.json(
          { error: "ไฟล์นี้ไม่ใช่ไฟล์ SQLite database ที่ถูกต้อง" },
          { status: 400 }
        );
      }

      tempPath = path.join(
        os.tmpdir(),
        `taskflow-upload-${crypto.randomBytes(8).toString("hex")}.db`
      );
      fs.writeFileSync(tempPath, buf);

      const safetyBackup = restoreBackupFromPath(tempPath);
      return NextResponse.json({
        ok: true,
        safety_backup: safetyBackup.filename,
        backups: listBackups(),
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "ไม่สามารถ Restore ไฟล์นี้ได้";
      return NextResponse.json({ error: msg }, { status: 400 });
    } finally {
      if (tempPath && fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch {
          // ignore cleanup error
        }
      }
    }
  }

  // Case 2: Restore from an existing backup filename on the server
  try {
    const body = await req.json();
    const filename = String(body.filename ?? "").trim();
    if (!isValidBackupFilename(filename)) {
      return NextResponse.json(
        { error: "ชื่อไฟล์ Backup ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const fullPath = path.join(BACKUP_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์ Backup ที่เลือก" },
        { status: 404 }
      );
    }

    const safetyBackup = restoreBackupFromPath(fullPath);
    return NextResponse.json({
      ok: true,
      restored_from: filename,
      safety_backup: safetyBackup.filename,
      backups: listBackups(),
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "ไม่สามารถ Restore ได้";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
