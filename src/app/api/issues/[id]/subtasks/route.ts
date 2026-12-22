import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, getIssueById } from "@/lib/db";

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
    const title = String(body.title ?? "").trim();
    if (!title) {
      return NextResponse.json(
        { error: "Subtask title is required" },
        { status: 400 }
      );
    }

    const assigneeId =
      body.assignee_id !== undefined && body.assignee_id !== null && body.assignee_id !== ""
        ? Number(body.assignee_id)
        : null;

    const maxPosRow = db
      .prepare(
        "SELECT COALESCE(MAX(position), -1) as maxPos FROM subtasks WHERE issue_id = ?"
      )
      .get(issueId) as { maxPos: number };

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO subtasks (issue_id, title, is_done, assignee_id, position, created_at)
       VALUES (?, ?, 0, ?, ?, ?)`
    ).run(issueId, title, assigneeId, Number(maxPosRow.maxPos) + 1, now);

    db.prepare("UPDATE issues SET updated_at = ? WHERE id = ?").run(
      now,
      issueId
    );

    const updatedIssue = getIssueById(db, issueId);
    return NextResponse.json({ issue: updatedIssue }, { status: 201 });
  } catch (err) {
    console.error("Create subtask error:", err);
    return NextResponse.json(
      { error: "Failed to create subtask" },
      { status: 500 }
    );
  }
}
