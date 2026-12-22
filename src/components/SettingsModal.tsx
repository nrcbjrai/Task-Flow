"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Bell,
  ShieldAlert,
  Send,
  Check,
  Database,
  Download,
  RotateCcw,
  Upload,
  Trash2,
  Plus,
} from "lucide-react";
import type { WorkspaceSettings } from "@/lib/types";

interface BackupItem {
  filename: string;
  size: number;
  created_at: string;
}

interface SettingsModalProps {
  settings: WorkspaceSettings;
  onClose: () => void;
  onSaved: (settings: WorkspaceSettings) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsModal({
  settings,
  onClose,
  onSaved,
}: SettingsModalProps) {
  const [tab, setTab] = useState<"general" | "backup">("general");

  // General & Notifications state
  const [wipLimit, setWipLimit] = useState(
    String(settings.wip_limit_in_progress)
  );
  const [discordUrl, setDiscordUrl] = useState(settings.discord_webhook_url);
  const [tgToken, setTgToken] = useState(settings.telegram_bot_token);
  const [tgChatId, setTgChatId] = useState(settings.telegram_chat_id);
  const [customUrl, setCustomUrl] = useState(settings.custom_webhook_url);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string>("");

  // Backup & Restore state
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (tab === "backup") {
      loadBackups();
    }
  }, [tab]);

  async function loadBackups() {
    setLoadingBackups(true);
    try {
      const res = await fetch(`/api/backup?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setBackups(data.backups ?? []);
      }
    } finally {
      setLoadingBackups(false);
    }
  }

  async function handleCreateBackup() {
    setCreatingBackup(true);
    setBackupMessage(null);
    try {
      const res = await fetch("/api/backup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setBackupMessage({
          type: "err",
          text: data.error || "สร้าง Backup ไม่สำเร็จ",
        });
        return;
      }
      setBackups(data.backups ?? []);
      setBackupMessage({
        type: "ok",
        text: `สร้าง Backup สำเร็จ: ${data.backup.filename}`,
      });
    } finally {
      setCreatingBackup(false);
    }
  }

  async function handleRestoreFromList(filename: string) {
    if (
      !confirm(
        `ต้องการ Restore ข้อมูลกลับไปยังไฟล์ "${filename}" ใช่หรือไม่?\n\n(ระบบจะสร้าง Safety Backup ของข้อมูลปัจจุบันเก็บไว้ให้ก่อนอัตโนมัติ)`
      )
    ) {
      return;
    }
    setRestoring(true);
    setBackupMessage(null);
    try {
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBackupMessage({
          type: "err",
          text: data.error || "Restore ไม่สำเร็จ",
        });
        return;
      }
      setBackups(data.backups ?? []);
      setBackupMessage({
        type: "ok",
        text: `Restore จาก ${filename} สำเร็จแล้ว! กำลังรีโหลดหน้า...`,
      });
      setTimeout(() => window.location.reload(), 900);
    } finally {
      setRestoring(false);
    }
  }

  async function handleUploadRestore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (
      !confirm(
        `ต้องการ Restore ฐานข้อมูลจากไฟล์ที่อัปโหลด "${file.name}" ใช่หรือไม่?\n\n(ระบบจะสร้าง Safety Backup ของข้อมูลปัจจุบันเก็บไว้ให้ก่อนอัตโนมัติ)`
      )
    ) {
      return;
    }

    setRestoring(true);
    setBackupMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setBackupMessage({
          type: "err",
          text: data.error || "Restore จากไฟล์ที่อัปโหลดไม่สำเร็จ",
        });
        return;
      }
      setBackups(data.backups ?? []);
      setBackupMessage({
        type: "ok",
        text: `Restore จาก ${file.name} สำเร็จแล้ว! กำลังรีโหลดหน้า...`,
      });
      setTimeout(() => window.location.reload(), 900);
    } finally {
      setRestoring(false);
    }
  }

  async function handleDeleteBackup(filename: string) {
    if (!confirm(`ต้องการลบไฟล์ Backup "${filename}" ใช่หรือไม่?`)) return;
    const res = await fetch(`/api/backup/${encodeURIComponent(filename)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = await res.json();
      setBackups(data.backups ?? []);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedOk(false);
    setTestResult("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wip_limit_in_progress: Number(wipLimit) || 0,
          discord_webhook_url: discordUrl,
          telegram_bot_token: tgToken,
          telegram_chat_id: tgChatId,
          custom_webhook_url: customUrl,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onSaved(data.settings);
        setSavedOk(true);
        setTimeout(() => setSavedOk(false), 2000);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setTestResult("");
    try {
      const saveRes = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wip_limit_in_progress: Number(wipLimit) || 0,
          discord_webhook_url: discordUrl,
          telegram_bot_token: tgToken,
          telegram_chat_id: tgChatId,
          custom_webhook_url: customUrl,
        }),
      });
      if (saveRes.ok) {
        const saved = await saveRes.json();
        onSaved(saved.settings);
      }

      const res = await fetch("/api/settings/test", { method: "POST" });
      const data = await res.json();
      if (data.sent?.length > 0) {
        setTestResult(`ส่งสำเร็จไปยัง: ${data.sent.join(", ")}`);
      } else if (data.errors?.length > 0) {
        setTestResult(`ส่งไม่สำเร็จ: ${data.errors.join(" | ")}`);
      } else {
        setTestResult("ยังไม่ได้ตั้งค่าช่องทางแจ้งเตือนใดๆ");
      }
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            ตั้งค่า Workspace
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 bg-slate-50 px-6 py-2">
          <button
            type="button"
            onClick={() => setTab("general")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === "general"
                ? "bg-white text-blue-700 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            WIP & แจ้งเตือน
          </button>
          <button
            type="button"
            onClick={() => setTab("backup")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === "backup"
                ? "bg-white text-blue-700 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            Backup & Restore
          </button>
        </div>

        {tab === "general" ? (
          <form
            onSubmit={handleSave}
            className="max-h-[75vh] space-y-5 overflow-y-auto p-6"
          >
            {/* WIP Limit */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                WIP Limit (จำกัดงานคอลัมน์ In Progress)
              </div>
              <p className="mt-1 text-xs text-amber-800/80">
                ช่วยบังคับให้โฟกัสปิดงานทีละอย่าง หากมีงานใน In Progress เกินจำนวนนี้ บอร์ดจะขึ้นแถบเตือน (ตั้งเป็น 0 เพื่อปิด)
              </p>
              <div className="mt-3 flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={wipLimit}
                  onChange={(e) => setWipLimit(e.target.value)}
                  className="w-24 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                <span className="text-xs text-slate-600">
                  งานสูงสุดพร้อมกัน
                </span>
              </div>
            </div>

            {/* Notifications */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Bell className="h-4 w-4 text-blue-600" />
                แจ้งเตือนอัตโนมัติ (งานใหม่ / คอมเมนต์ / Review / Done)
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Discord Webhook URL
                </label>
                <input
                  type="url"
                  value={discordUrl}
                  onChange={(e) => setDiscordUrl(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Telegram Bot Token
                  </label>
                  <input
                    type="text"
                    value={tgToken}
                    onChange={(e) => setTgToken(e.target.value)}
                    placeholder="123456:ABC-DEF..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Telegram Chat ID
                  </label>
                  <input
                    type="text"
                    value={tgChatId}
                    onChange={(e) => setTgChatId(e.target.value)}
                    placeholder="-100123456789"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Custom Webhook URL (HTTPS JSON POST)
                </label>
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://your-webhook.example.com/hook"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              {testResult && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  {testResult}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {testing ? "กำลังทดสอบ..." : "ทดสอบส่งแจ้งเตือน"}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ปิด
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savedOk ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      บันทึกแล้ว
                    </>
                  ) : saving ? (
                    "กำลังบันทึก..."
                  ) : (
                    "บันทึกการตั้งค่า"
                  )}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="max-h-[75vh] space-y-4 overflow-y-auto p-6">
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-xs text-blue-900">
              <p className="font-semibold">ระบบสำรองข้อมูลอัตโนมัติ (Weekly Retention: 12 ไฟล์)</p>
              <p className="mt-0.5 text-blue-800/80">
                สร้างไฟล์ `.db` แบบ Hot Backup อย่างปลอดภัย สามารถกดดาวน์โหลดเก็บไว้ในเครื่อง หรือ Restore ย้อนกลับได้ทุกเมื่อ (ระบบสร้าง Safety Backup ก่อน Restore ทุกครั้ง)
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCreateBackup}
                disabled={creatingBackup || restoring}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {creatingBackup ? "กำลัง Backup..." : "Backup ตอนนี้"}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".db"
                onChange={handleUploadRestore}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={restoring}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {restoring ? "กำลัง Restore..." : "อัปโหลดไฟล์ .db เพื่อ Restore"}
              </button>
            </div>

            {backupMessage && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  backupMessage.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {backupMessage.text}
              </div>
            )}

            {/* Backup List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>รายการ Backup ({backups.length} ไฟล์)</span>
              </div>

              {loadingBackups ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  กำลังโหลดรายการ Backup...
                </p>
              ) : backups.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  ยังไม่มีไฟล์ Backup — กดปุ่ม &ldquo;Backup ตอนนี้&rdquo; เพื่อสร้างไฟล์แรกได้เลย
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {backups.map((b) => (
                    <div
                      key={b.filename}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-xs font-semibold text-slate-800">
                          {b.filename}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(b.created_at).toLocaleString("th-TH")} •{" "}
                          {formatBytes(b.size)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={`/api/backup/${encodeURIComponent(b.filename)}`}
                          download={b.filename}
                          title="ดาวน์โหลดไฟล์ Backup"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </a>
                        <button
                          type="button"
                          onClick={() => handleRestoreFromList(b.filename)}
                          disabled={restoring}
                          title="กู้คืนข้อมูลจากไฟล์นี้"
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-40"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBackup(b.filename)}
                          title="ลบไฟล์ Backup นี้"
                          className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
