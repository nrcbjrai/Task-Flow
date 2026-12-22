import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, getIssueById } from "@/lib/db";
import { triggerNotification } from "@/lib/notify";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const issueId = Number(id);
  const db = getDb();
  const existing = getIssueById(db, issueId);
  if (!existing) {
    return NextResponse.json({ error: "Issue not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const content = String(body.content ?? "").trim();
    if (!content) {
      return NextResponse.json(
        { error: "Comment content is required" },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO comments (issue_id, user_id, content, created_at)
       VALUES (?, ?, ?, ?)`
    ).run(issueId, user.id, content, now);

    db.prepare("UPDATE issues SET updated_at = ? WHERE id = ?").run(
      now,
      issueId
    );

    const updatedIssue = getIssueById(db, issueId);
    triggerNotification({
      event: "comment_added",
      issue_key: existing.issue_key,
      title: `คอมเมนต์ใหม่ใน ${existing.issue_key} โดย ${user.name}`,
      message: `${existing.title}\n💬 "${content}"`,
    });

    return NextResponse.json({ issue: updatedIssue }, { status: 201 });
  } catch (err) {
    console.error("Create comment error:", err);
    return NextResponse.json(
      { error: "Failed to create comment" },
      { status: 500 }
    );
  }
}
