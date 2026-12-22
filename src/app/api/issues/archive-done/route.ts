import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, listIssuesWithSubtasks } from "@/lib/db";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    "UPDATE issues SET is_archived = 1, updated_at = ? WHERE status = 'done' AND is_archived = 0"
  ).run(now);

  const issues = listIssuesWithSubtasks(db);
  return NextResponse.json({ issues });
}
