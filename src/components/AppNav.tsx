"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookMarked, CalendarCheck, FileText, LayoutGrid, MoreHorizontal, Package, Settings, Users } from "lucide-react";
import { Mark } from "./Logo";
import { NotificationsBell } from "./NotificationsBell";
import { QuickBar } from "./QuickBar";
import { tr } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

const icons = { hoje: CalendarCheck, propostas: FileText, clientes: Users, catalogo: Package, modelos: BookMarked, resultados: BarChart3, conta: Settings, mais: MoreHorizontal } as const;

function Item({ href, k, label, current }: { href: string; k: keyof typeof icons; label: string; current: "page" | undefined }) {
  const I = icons[k];
  return <Link className="nav" href={href} aria-current={current}><I aria-hidden="true" />{label}</Link>;
}

export function AppNav({ locale, workspace, logo, unread = 0 }: { locale: Locale; workspace: string; logo?: string; unread?: number }) {
  const t = tr(locale);
  const path = usePathname();
  const cur = (href: string) => (path === href || path.startsWith(href + "/") ? "page" : undefined);
  const moreActive = ["/catalogo", "/modelos", "/resultados", "/conta", "/mais"].some((h) => cur(h)) ? "page" : undefined;
  return (
    <>
      <aside className="side" aria-label={workspace}>
        <Link href="/hoje" className="brand"><Mark tone="paper" />{t.appName}</Link>
        {(logo || workspace) && (
          <div className="store" title={workspace}>
            {logo ? <img src={logo} alt="" /> : null}
            <span>{workspace}</span>
          </div>
        )}
        <div className="grp">{t.groupDay}</div>
        <QuickBar locale={locale} />
        <Item href="/hoje" k="hoje" label={t.navToday} current={cur("/hoje")} />
        <Item href="/propostas" k="propostas" label={t.navProposals} current={cur("/propostas")} />
        <Item href="/clientes" k="clientes" label={t.navClients} current={cur("/clientes")} />
        <div className="grp">{t.groupReuse}</div>
        <Item href="/catalogo" k="catalogo" label={t.navCatalog} current={cur("/catalogo")} />
        <Item href="/modelos" k="modelos" label={t.navTemplates} current={cur("/modelos")} />
        <Item href="/resultados" k="resultados" label={t.navResults} current={cur("/resultados")} />
        <div className="spacer" />
        <NotificationsBell locale={locale} initialUnread={unread} />
        <Item href="/conta" k="conta" label={t.navAccount} current={cur("/conta")} />
      </aside>
      <nav className="dock" aria-label="Principal">
        <Link href="/hoje" aria-current={cur("/hoje")}><LayoutGrid aria-hidden="true" />{t.navToday}</Link>
        <Link href="/propostas" aria-current={cur("/propostas")}><FileText aria-hidden="true" />{t.navProposals}</Link>
        <Link href="/clientes" aria-current={cur("/clientes")}><Users aria-hidden="true" />{t.navClients}</Link>
        <Link href="/mais" aria-current={moreActive} aria-label={t.navMoreLabel}><MoreHorizontal aria-hidden="true" />{t.navMore}</Link>
      </nav>
    </>
  );
}
