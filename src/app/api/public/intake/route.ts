import { NextResponse } from "next/server";
import { getDb, getIssueById, getNextIssueKey } from "@/lib/db";
import { triggerNotification } from "@/lib/notify";
import { checkRateLimit, getClientIp } from "@/lib/security";

const ALLOWED_TYPES = new Set(["request", "bug", "task", "story"]);
const ALLOWED_PRIORITIES = new Set(["low", "medium", "high", "urgent"]);

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`intake:${ip}`, 10, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `ส่งคำขอถี่เกินไป กรุณารออีก ${limit.retryAfterSec} วินาที`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();
    const reporterName = String(body.reporter_name ?? "").trim();
    const reporterEmail = String(body.reporter_email ?? "").trim();
    const rawType = String(body.type ?? "request");
    const rawPriority = String(body.priority ?? "medium");

    if (!title) {
      return NextResponse.json(
        { error: "กรุณาระบุหัวข้องาน (Title)" },
        { status: 400 }
      );
    }
    if (title.length > 200) {
      return NextResponse.json(
        { error: "หัวข้องานต้องไม่เกิน 200 ตัวอักษร" },
        { status: 400 }
      );
    }
    if (description.length > 5000) {
      return NextResponse.json(
        { error: "รายละเอียดต้องไม่เกิน 5,000 ตัวอักษร" },
        { status: 400 }
      );
    }
    if (!reporterName || reporterName.length > 100) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อผู้แจ้ง (ไม่เกิน 100 ตัวอักษร)" },
        { status: 400 }
      );
    }
    if (reporterEmail.length > 150) {
      return NextResponse.json(
        { error: "อีเมลต้องไม่เกิน 150 ตัวอักษร" },
        { status: 400 }
      );
    }

    const type = ALLOWED_TYPES.has(rawType) ? rawType : "request";
    const priority = ALLOWED_PRIORITIES.has(rawPriority)
      ? rawPriority
      : "medium";

    const db = getDb();
    const issueKey = getNextIssueKey(db);
    const now = new Date().toISOString();

    const maxPosRow = db
      .prepare(
        "SELECT COALESCE(MAX(position), -1) as maxPos FROM issues WHERE status = 'backlog'"
      )
      .get() as { maxPos: number };
    const nextPos = Number(maxPosRow.maxPos) + 1;

    const labels = ["external"];
    if (body.category && String(body.category).trim()) {
      labels.push(String(body.category).trim().toLowerCase());
    }

    const res = db
      .prepare(
        `INSERT INTO issues (
          issue_key, title, description, status, priority, type, labels,
          assignee_id, reporter_id, external_reporter_name, external_reporter_email,
          source, position, due_date, created_at, updated_at
        ) VALUES (?, ?, ?, 'backlog', ?, ?, ?, NULL, NULL, ?, ?, 'public_form', ?, NULL, ?, ?)`
      )
      .run(
        issueKey,
        title,
        description,
        priority,
        type,
        JSON.stringify(labels),
        reporterName,
        reporterEmail || null,
        nextPos,
        now,
        now
      );

    const created = getIssueById(db, Number(res.lastInsertRowid));
    if (created) {
      triggerNotification({
        event: "public_intake",
        issue_key: created.issue_key,
        title: `External Intake ใหม่ ${created.issue_key} จาก ${reporterName}`,
        message: `${created.title} [${priority.toUpperCase()}]`,
      });
    }
    return NextResponse.json(
      {
        issue_key: created?.issue_key ?? issueKey,
        title: created?.title ?? title,
        status: "backlog",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Public intake error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกคำขอได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
