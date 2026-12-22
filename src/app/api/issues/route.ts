import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getDb,
  getIssueById,
  getNextIssueKey,
  listIssuesWithSubtasks,
} from "@/lib/db";
import { triggerNotification } from "@/lib/notify";
import { sanitizeLinks } from "@/lib/security";

export const dynamic = "force-dynamic";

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

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const issues = listIssuesWithSubtasks(db);
  return NextResponse.json(
    { issues },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    if (!title) {
      return NextResponse.json(
        { error: "Title is required" },
        { status: 400 }
      );
    }

    const description = String(body.description ?? "");
    const status = ALLOWED_STATUSES.has(String(body.status))
      ? String(body.status)
      : "backlog";
    const priority = ALLOWED_PRIORITIES.has(String(body.priority))
      ? String(body.priority)
      : "medium";
    const type = ALLOWED_TYPES.has(String(body.type))
      ? String(body.type)
      : "task";
    const project = body.project ? String(body.project).trim() : null;
    const rawImpact = Number(body.impact ?? 3);
    const impact =
      Number.isFinite(rawImpact) && rawImpact >= 1 && rawImpact <= 5
        ? Math.round(rawImpact)
        : 3;
    const effort = ALLOWED_EFFORTS.has(String(body.effort))
      ? String(body.effort)
      : "M";

    const assigneeId =
      body.assignee_id !== undefined &&
      body.assignee_id !== null &&
      body.assignee_id !== ""
        ? Number(body.assignee_id)
        : null;
    const startDate = body.start_date ? String(body.start_date) : null;
    const dueDate = body.due_date ? String(body.due_date) : null;
    const finishDate = body.finish_date ? String(body.finish_date) : null;
    const labels = Array.isArray(body.labels)
      ? body.labels.map((l: unknown) => String(l).trim()).filter(Boolean)
      : [];
    const links = sanitizeLinks(body.links);

    const db = getDb();
    const issueKey = getNextIssueKey(db);
    const now = new Date().toISOString();

    const maxPosRow = db
      .prepare(
        "SELECT COALESCE(MAX(position), -1) as maxPos FROM issues WHERE status = ?"
      )
      .get(status) as { maxPos: number };
    const nextPos = Number(maxPosRow.maxPos) + 1;

    const res = db
      .prepare(
        `INSERT INTO issues (
          issue_key, title, description, status, priority, type, labels,
          project, impact, effort, links, is_archived,
          assignee_id, reporter_id, source, position, start_date, due_date, finish_date, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'internal', ?, ?, ?, ?, ?, ?)`
      )
      .run(
        issueKey,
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
        assigneeId,
        user.id,
        nextPos,
        startDate,
        dueDate,
        finishDate,
        now,
        now
      );

    const issue = getIssueById(db, Number(res.lastInsertRowid));
    if (issue) {
      triggerNotification({
        event: "issue_created",
        issue_key: issue.issue_key,
        title: `งานใหม่ ${issue.issue_key} โดย ${user.name}`,
        message: `${issue.title} [${issue.priority.toUpperCase()} • Impact ${issue.impact}/5 • Effort ${issue.effort}]`,
      });
    }
    return NextResponse.json({ issue }, { status: 201 });
  } catch (err) {
    console.error("Create issue error:", err);
    return NextResponse.json(
      { error: "Failed to create issue" },
      { status: 500 }
    );
  }
}
