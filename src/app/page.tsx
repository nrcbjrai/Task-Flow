import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  getDb,
  getWorkspaceSettings,
  listIssuesWithSubtasks,
  listUsers,
} from "@/lib/db";
import { WorkspaceApp } from "@/components/WorkspaceApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const db = getDb();
  const issues = listIssuesWithSubtasks(db);
  const users = listUsers(db);
  const settings = getWorkspaceSettings(db);

  return (
    <WorkspaceApp
      currentUser={user}
      initialIssues={issues}
      initialUsers={users}
      initialSettings={settings}
    />
  );
}
