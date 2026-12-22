"use client";

import { useState } from "react";
import { X, Bell, ShieldAlert, Send, Check } from "lucide-react";
import type { WorkspaceSettings } from "@/lib/types";

interface SettingsModalProps {
  settings: WorkspaceSettings;
  onClose: () => void;
  onSaved: (settings: WorkspaceSettings) => void;
}

export function SettingsModal({
  settings,
  onClose,
  onSaved,
}: SettingsModalProps) {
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
      // Save first so test uses latest inputs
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
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            ตั้งค่า Workspace & Notifications
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="max-h-[80vh] space-y-5 overflow-y-auto p-6">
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
              <span className="text-xs text-slate-600">งานสูงสุดพร้อมกัน</span>
            </div>
          </div>

          {/* Notifications */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Bell className="h-4 w-4 text-blue-600" />
              แจ้งเตือนอัตโนมัติ (เมื่อมีงานใหม่ / คอมเมนต์ / เปลี่ยนเป็น Review หรือ Done)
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
                Custom Webhook URL (JSON POST เช่น n8n / LINE proxy)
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
      </div>
    </div>
  );
}
