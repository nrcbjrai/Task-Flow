import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TaskFlow — Backlog, Sub-tasks & Kanban Board",
  description:
    "Jira-style project management with Backlog, Sub-tasks, Kanban Board, and Public Intake Form",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
