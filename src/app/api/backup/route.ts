import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createBackup, listBackups } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(
    { backups: listBackups() },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const backup = createBackup("manual");
    return NextResponse.json(
      { backup, backups: listBackups() },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create backup error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างไฟล์ Backup ได้" },
      { status: 500 }
    );
  }
}
