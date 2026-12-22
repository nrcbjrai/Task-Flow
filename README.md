# TaskFlow

Lightweight Jira-style project management web app built for a **Solo Developer + Idea Feeder** workflow, powered by **Next.js (App Router)** and built-in **Node.js SQLite (`node:sqlite`)**.

## Features

- **Dashboard**: KPI overview (Total, Total Backlogs, Done %, In Progress, Overdue), Status & Priority breakdowns, Sub-tasks progress, Team Workload, Upcoming Deadlines, Quick Wins highlight, and Recent External Intake.
- **Backlog Management**: Product Backlog & Active Board sections, inline quick-create, filtering by Project / Priority / Assignee / Source, and sorting by Priority, Quick Win (Value/Effort), or Due Date.
- **Impact vs Effort Scoring**: Rate each issue with Impact (1–5) and Effort (`S` / `M` / `L`) for automatic **Quick Win / Big Bet / Fill-in / Low ROI** badges.
- **Kanban Board**: Drag-and-drop columns (`To Do`, `In Progress`, `In Review`, `Done`, optional `Backlog`), configurable **WIP Limit** warning on `In Progress`, and 1-click **Archive Done**.
- **Issue Details**: Start Date, Due Date, Finish Date (auto-filled when moved to Done), Sub-tasks with assignees & progress bar, Reference Links, Comments & Discussion thread, and Archive/Restore.
- **Public Intake Form (`/submit`)**: Shareable public form (no login required) for external requests and bug reports straight into the Product Backlog.
- **Notifications**: Built-in webhook notifications for **Discord**, **Telegram**, and **Custom JSON Webhooks** (on new issue, public intake, comments, and `In Review` / `Done` transitions).
- **Security**: `scrypt` password hashing, `HttpOnly` session cookies, Change Password modal (revokes other sessions), disabled public registration, URL sanitization, webhook SSRF protection, and rate limiting.

## Quick Start

Requires **Node.js 22+** (uses built-in `node:sqlite`).

1. Copy `.env.example` to `.env.local` and configure initial admin users:

   ```bash
   cp .env.example .env.local
   ```

   ```env
   SEED_ADMIN_USERS=admin:your_strong_password
   COOKIE_SECURE=false
   ```

2. Install dependencies and run:

   ```bash
   npm install
   npm run dev
   ```

3. Open:
   - Workspace: `http://localhost:3000`
   - Public Intake Form: `http://localhost:3000/submit`

## Production Build

```bash
npm run build
npm run start
```
