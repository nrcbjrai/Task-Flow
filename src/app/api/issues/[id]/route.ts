import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, getIssueById } from "@/lib/db";
import { triggerNotification } from "@/lib/notify";
import { sanitizeLinks } from "@/lib/security";

const ALLOWED_STATUSES = new Set([
  "backlog",
  "todo",
  "in_progress",
  "review",
  "done",
]);
const ALLOWED_PRIORITIES = new Set(["urgent", "high", "medium", "low"]);
const ALLOWED_TYPES = new Set(["story", "task", "bug", "request"]);
const ALLOWED_EFFORTS = new Set(["S", "M", "L"]);

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const issueId = Number(id);
  const db = getDb();
  const issue = getIssueById(db, issueId);
  if (!issue) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ issue });
}

export async function PATCH(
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
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const title =
      body.title !== undefined ? String(body.title).trim() : existing.title;
    if (!title) {
      return NextResponse.json(
        { error: "Title cannot be empty" },
        { status: 400 }
      );
    }

    const description =
      body.description !== undefined
        ? String(body.description)
        : existing.description;
    const status =
      body.status !== undefined && ALLOWED_STATUSES.has(String(body.status))
        ? String(body.status)
        : existing.status;
    const priority =
      body.priority !== undefined &&
      ALLOWED_PRIORITIES.has(String(body.priority))
        ? String(body.priority)
        : existing.priority;
    const type =
      body.type !== undefined && ALLOWED_TYPES.has(String(body.type))
        ? String(body.type)
        : existing.type;

    const project =
      body.project !== undefined
        ? body.project
          ? String(body.project).trim()
          : null
        : existing.project;

    let impact = existing.impact;
    if (body.impact !== undefined) {
      const n = Number(body.impact);
      if (Number.isFinite(n) && n >= 1 && n <= 5) impact = Math.round(n);
    }

    const effort =
      body.effort !== undefined && ALLOWED_EFFORTS.has(String(body.effort))
        ? String(body.effort)
        : existing.effort;

    const links =
      body.links !== undefined && Array.isArray(body.links)
        ? sanitizeLinks(body.links)
        : existing.links;

    const isArchived =
      body.is_archived !== undefined
        ? body.is_archived
          ? 1
          : 0
        : existing.is_archived
          ? 1
          : 0;

    let assigneeId = existing.assignee_id;
    if (body.assignee_id !== undefined) {
      assigneeId =
        body.assignee_id === null || body.assignee_id === ""
          ? null
          : Number(body.assignee_id);
    }

    const startDate =
      body.start_date !== undefined
        ? body.start_date
          ? String(body.start_date)
          : null
        : existing.start_date;

    const dueDate =
      body.due_date !== undefined
        ? body.due_date
          ? String(body.due_date)
          : null
        : existing.due_date;

    let finishDate =
      body.finish_date !== undefined
        ? body.finish_date
          ? String(body.finish_date)
          : null
        : existing.finish_date;

    if (
      status === "done" &&
      existing.status !== "done" &&
      body.finish_date === undefined &&
      !finishDate
    ) {
      finishDate = new Date().toISOString().slice(0, 10);
    }

    const labels =
      body.labels !== undefined && Array.isArray(body.labels)
        ? body.labels.map((l: unknown) => String(l).trim()).filter(Boolean)
        : existing.labels;

    const position =
      body.position !== undefined ? Number(body.position) : existing.position;

    const now = new Date().toISOString();

    db.prepare(
      `UPDATE issues
       SET title = ?, description = ?, status = ?, priority = ?, type = ?,
           labels = ?, project = ?, impact = ?, effort = ?, links = ?, is_archived = ?,
           assignee_id = ?, start_date = ?, due_date = ?, finish_date = ?, position = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      title,
      description,
      status,
      priority,
      type,
      JSON.stringify(labels),
      project,
      impact,
      effort,
      JSON.stringify(links),
      isArchived,
      assigneeId,
      startDate,
      dueDate,
      finishDate,
      position,
      now,
      issueId
    );

    const updated = getIssueById(db, issueId);

    if (
      updated &&
      status !== existing.status &&
      (status === "review" || status === "done")
    ) {
      triggerNotification({
        event: "status_changed",
        issue_key: updated.issue_key,
        title: `${updated.issue_key} เปลี่ยนสถานะเป็น ${status === "done" ? "Done ✅" : "In Review 👀"}`,
        message: `${updated.title} (อัปเดตโดย ${user.name})`,
      });
    }

    return NextResponse.json({ issue: updated });
  } catch (err) {
    console.error("Update issue error:", err);
    return NextResponse.json(
      { error: "Failed to update issue" },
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
  const issueId = Number(id);
  const db = getDb();
  db.prepare("DELETE FROM issues WHERE id = ?").run(issueId);
  return NextResponse.json({ ok: true });
}
