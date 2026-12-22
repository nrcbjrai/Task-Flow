import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sendNotification } from "@/lib/notify";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await sendNotification({
    event: "test",
    title: "ทดสอบการแจ้งเตือนจาก TaskFlow",
    message: `เชื่อมต่อสำเร็จแล้ว! ทดสอบโดย ${user.name}`,
  });

  return NextResponse.json(result);
}
