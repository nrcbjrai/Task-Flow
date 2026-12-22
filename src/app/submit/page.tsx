"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Send,
  Layers,
  ArrowLeft,
  PlusCircle,
} from "lucide-react";

interface SubmittedTicket {
  issue_key: string;
  title: string;
  status: string;
}

export default function PublicIntakePage() {
  const [reporterName, setReporterName] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"request" | "bug" | "task">("request");
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "urgent">(
    "medium"
  );
  const [category, setCategory] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<SubmittedTicket | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reporter_name: reporterName.trim(),
          reporter_email: reporterEmail.trim(),
          title: title.trim(),
          description: description.trim(),
          type,
          priority,
          category: category.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถส่งคำขอได้");
        return;
      }
      setSubmitted(data);
    } catch {
      setError("ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้");
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setSubmitted(null);
    setTitle("");
    setDescription("");
    setCategory("");
    setType("request");
    setPriority("medium");
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/40 to-blue-50/60 px-4 py-10">
      <div className="mx-auto max-w-xl">
        {/* Top Bar */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                TaskFlow Intake Portal
              </h1>
              <p className="text-xs text-slate-500">
                ส่งคำขอ / แจ้งบั๊ก เข้าสู่ทีม Backlog โดยตรง (ไม่ต้องเข้าสู่ระบบ)
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            สำหรับทีมงาน
          </Link>
        </div>

        {/* Main Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
          {submitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  ส่งงานเข้า Backlog เรียบร้อยแล้ว!
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  ทีมงานจะเห็นรายการนี้ในหน้า Backlog ทันที
                </p>
              </div>

              <div className="mx-auto max-w-sm rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>หมายเลขงาน (Issue Key)</span>
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 font-semibold text-slate-700">
                    Backlog
                  </span>
                </div>
                <p className="mt-1 font-mono text-lg font-bold text-indigo-700">
                  {submitted.issue_key}
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {submitted.title}
                </p>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <PlusCircle className="h-4 w-4" />
                  ส่งคำขอเพิ่มเติม
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  แจ้งงานใหม่เข้า Backlog
                </h2>
                <p className="text-xs text-slate-500">
                  กรอกรายละเอียดด้านล่าง รายการจะถูกเพิ่มเข้า Product Backlog อัตโนมัติ
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    ชื่อผู้แจ้ง / แผนก *
                  </label>
                  <input
                    type="text"
                    required
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="เช่น คุณสมหญิง (ฝ่ายขาย)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    อีเมลติดต่อกลับ (ไม่บังคับ)
                  </label>
                  <input
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  หัวข้องาน / ปัญหาที่พบ *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="สรุปสั้นๆ ว่าต้องการให้ทำอะไร หรือพบบั๊กตรงไหน"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    ประเภท
                  </label>
                  <select
                    value={type}
                    onChange={(e) =>
                      setType(e.target.value as "request" | "bug" | "task")
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="request">Feature Request</option>
                    <option value="bug">Bug Report</option>
                    <option value="task">General Task</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    ความเร่งด่วน
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(
                        e.target.value as "low" | "medium" | "high" | "urgent"
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    หมวดหมู่ (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="เช่น billing, app"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  รายละเอียดเพิ่มเติม
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="ระบุขั้นตอนการเกิดปัญหา ผลลัพธ์ที่คาดหวัง หรือแนบลิงก์ที่เกี่ยวข้อง..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? "กำลังส่งข้อมูล..." : "ส่งงานเข้า Backlog"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
