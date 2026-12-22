import { getDb, getWorkspaceSettings } from "./db";
import { isSafeWebhookUrl } from "./security";

export interface NotificationPayload {
  event: string;
  title: string;
  message: string;
  issue_key?: string;
}

const FETCH_TIMEOUT_MS = 5000;

export async function sendNotification(
  payload: NotificationPayload
): Promise<{ sent: string[]; errors: string[] }> {
  const db = getDb();
  const settings = getWorkspaceSettings(db);
  const sent: string[] = [];
  const errors: string[] = [];

  const text = `🔔 **TaskFlow** — ${payload.title}\n${payload.message}`;

  // Discord Webhook (must be HTTPS)
  if (settings.discord_webhook_url) {
    if (!isSafeWebhookUrl(settings.discord_webhook_url)) {
      errors.push("discord: URL ต้องเป็น HTTPS สาธารณะเท่านั้น");
    } else {
      try {
        const res = await fetch(settings.discord_webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: text }),
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (res.ok) sent.push("discord");
        else errors.push(`discord: HTTP ${res.status}`);
      } catch (e) {
        errors.push(`discord: ${String(e)}`);
      }
    }
  }

  // Telegram Bot API
  if (settings.telegram_bot_token && settings.telegram_chat_id) {
    try {
      const tgUrl = `https://api.telegram.org/bot${encodeURIComponent(settings.telegram_bot_token)}/sendMessage`;
      const res = await fetch(tgUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: settings.telegram_chat_id,
          text: `🔔 TaskFlow — ${payload.title}\n${payload.message}`,
        }),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (res.ok) sent.push("telegram");
      else errors.push(`telegram: HTTP ${res.status}`);
    } catch (e) {
      errors.push(`telegram: ${String(e)}`);
    }
  }

  // Custom Webhook (must be HTTPS & non-private host)
  if (settings.custom_webhook_url) {
    if (!isSafeWebhookUrl(settings.custom_webhook_url)) {
      errors.push("webhook: URL ต้องเป็น HTTPS สาธารณะเท่านั้น");
    } else {
      try {
        const res = await fetch(settings.custom_webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: "taskflow",
            timestamp: new Date().toISOString(),
            ...payload,
          }),
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (res.ok) sent.push("webhook");
        else errors.push(`webhook: HTTP ${res.status}`);
      } catch (e) {
        errors.push(`webhook: ${String(e)}`);
      }
    }
  }

  return { sent, errors };
}

export function triggerNotification(payload: NotificationPayload): void {
  sendNotification(payload).catch((err) => {
    console.error("Notification dispatch error:", err);
  });
}
