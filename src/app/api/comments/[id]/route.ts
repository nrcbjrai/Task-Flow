import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, getIssueById } from "@/lib/db";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const commentId = Number(id);
  const db = getDb();

  const existing = db
    .prepare("SELECT issue_id FROM comments WHERE id = ?")
    .get(commentId) as { issue_id: number } | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }

  db.prepare("DELETE FROM comments WHERE id = ?").run(commentId);
  const updatedIssue = getIssueById(db, existing.issue_id);
  return NextResponse.json({ issue: updatedIssue });
}
