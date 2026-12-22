import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, getIssueById } from "@/lib/db";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const subtaskId = Number(id);
  const db = getDb();

  const existing = db
    .prepare("SELECT * FROM subtasks WHERE id = ?")
    .get(subtaskId) as
    | {
        id: number;
        issue_id: number;
        title: string;
        is_done: number;
        assignee_id: number | null;
      }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Subtask not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const title =
      body.title !== undefined ? String(body.title).trim() : existing.title;
    const isDone =
      body.is_done !== undefined
        ? body.is_done
          ? 1
          : 0
        : existing.is_done;
    let assigneeId = existing.assignee_id;
    if (body.assignee_id !== undefined) {
      assigneeId =
        body.assignee_id === null || body.assignee_id === ""
          ? null
          : Number(body.assignee_id);
    }

    const now = new Date().toISOString();
    db.prepare(
      "UPDATE subtasks SET title = ?, is_done = ?, assignee_id = ? WHERE id = ?"
    ).run(title || existing.title, isDone, assigneeId, subtaskId);

    db.prepare("UPDATE issues SET updated_at = ? WHERE id = ?").run(
      now,
      existing.issue_id
    );

    const updatedIssue = getIssueById(db, existing.issue_id);
    return NextResponse.json({ issue: updatedIssue });
  } catch (err) {
    console.error("Update subtask error:", err);
    return NextResponse.json(
      { error: "Failed to update subtask" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const subtaskId = Number(id);
  const db = getDb();

  const existing = db
    .prepare("SELECT issue_id FROM subtasks WHERE id = ?")
    .get(subtaskId) as { issue_id: number } | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Subtask not found" }, { status: 404 });
  }

  db.prepare("DELETE FROM subtasks WHERE id = ?").run(subtaskId);
  db.prepare("UPDATE issues SET updated_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    existing.issue_id
  );

  const updatedIssue = getIssueById(db, existing.issue_id);
  return NextResponse.json({ issue: updatedIssue });
}
