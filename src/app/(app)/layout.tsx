import { AppNav } from "@/components/AppNav";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/http";
import { getLogo } from "@/lib/service/library";
import { unreadNotificationsCount } from "@/lib/service/notifications";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const db = getDb();
  return (
    <div className="shell">
      <AppNav locale={s.locale} workspace={s.workspaceName} email={s.email} logo={getLogo(db, s.workspaceId)} unread={unreadNotificationsCount(db, s.workspaceId)} />
      <main id="main" className="main"><div className="main-in">{children}</div></main>
    </div>
  );
}
