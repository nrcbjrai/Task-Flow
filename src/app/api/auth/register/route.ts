import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "ระบบปิดการสมัครสมาชิกใหม่แล้ว" },
    { status: 403 }
  );
}
