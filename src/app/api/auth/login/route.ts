import { NextResponse } from "next/server";
import { getDb, verifyPasswordSync } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/security";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `พยายามเข้าสู่ระบบถี่เกินไป กรุณารออีก ${limit.retryAfterSec} วินาที`,
        },
        { status: 429 }
      );
    }
    const body = await req.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "กรุณากรอก Username และรหัสผ่าน" },
        { status: 400 }
      );
    }

    const db = getDb();
    const user = db
      .prepare("SELECT * FROM users WHERE LOWER(username) = ?")
      .get(username) as
      | {
          id: number;
          name: string;
          username: string;
          password_hash: string;
          avatar_color: string;
          role: string;
          created_at: string;
        }
      | undefined;

    if (!user || !verifyPasswordSync(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Username หรือรหัสผ่านไม่ถูกต้อง" },
        { status: 401 }
      );
    }

    await createSession(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        avatar_color: user.avatar_color,
        role: user.role,
        created_at: user.created_at,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "เกิดข้อผิดพลาดในระบบ" }, { status: 500 });
  }
}
