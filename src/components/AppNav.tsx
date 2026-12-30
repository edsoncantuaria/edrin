"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, BookMarked, CalendarDays, Copy, FileText, Menu, Users, X, type IconType } from "@/components/Icon";
import { AccountMenu } from "./AccountMenu";
import { Mark } from "./Logo";
import { NotificationsBell } from "./NotificationsBell";
import { QuickBar, ThemeToggle } from "./QuickBar";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useDialog } from "./useDialog";
import { tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";

type Group = { title: string; links: { href: string; label: string; short: string; Icon: IconType }[] };

function groups(locale: Locale): Group[] {
  const t = tr(locale);
  const u = tu(locale);
  const link = (href: string, label: string, Icon: IconType, short = label) => ({ href, label, short, Icon });
  return [
    { title: u.groupNegotiation, links: [link("/hoje", t.navToday, CalendarDays), link("/propostas", t.navProposals, FileText), link("/clientes", t.navClients, Users)] },
    { title: u.groupLibrary, links: [link("/catalogo", t.navCatalog, BookMarked), link("/modelos", t.navTemplates, Copy)] },
    { title: u.groupTracking, links: [link("/resultados", t.navResults, BarChart3, u.shortResults)] },
  ];
}

function NavGroups({ locale, path, onNavigate }: { locale: Locale; path: string; onNavigate?: () => void }) {
  return groups(locale).map((g) => (
    <div key={g.title} className="side-group">
      <p className="side-title">{g.title}</p>
      {g.links.map(({ href, label, short, Icon }) => (
        <Link key={href} href={href} className="side-link" aria-label={label} onClick={onNavigate}
          aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined}>
          <Icon size={20} />
          <span className="side-full">{label}</span>
          <span className="side-short" aria-hidden="true">{short}</span>
          <span className="side-tip" aria-hidden="true">{label}</span>
        </Link>
      ))}
    </div>
  ));
}

type Props = { locale: Locale; workspace: string; email: string; logo?: string; unread?: number };

export function AppNav({ locale, workspace, email, logo, unread = 0 }: Props) {
  const t = tr(locale);
  const u = tu(locale);
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const panel = useDialog<HTMLDivElement>(drawer, () => setDrawer(false));
  // Editores de proposta e de modelo usam o trilho estreito em telas largas.
  const editor = /^\/(propostas|modelos)\/(?!nova$)[^/]+$/.test(path);
  const brand = (
    <Link href="/hoje" className="side-brand" aria-label={t.appName}><Mark size={28} /><span>{t.appName}</span></Link>
  );

  return (
    <>
      <aside className={`side on-via-brand${editor ? " rail" : ""}`}>
        {brand}
        <nav aria-label={u.mainNav}><NavGroups locale={locale} path={path} /></nav>
      </aside>

      <header className="app-head">
        <button type="button" className="menu-btn" aria-haspopup="dialog" aria-expanded={drawer} onClick={() => setDrawer(true)}>
          <Menu size={20} /><span>{u.menu}</span>
        </button>
        <span className="head-brand">{brand}</span>
        <span className="head-ws">{workspace}</span>
        <div className="head-tools">
          <QuickBar locale={locale} />
          <span className="head-wide"><ThemeToggle locale={locale} /></span>
          <NotificationsBell locale={locale} initialUnread={unread} />
          <span className="head-wide"><LanguageSwitcher locale={locale} label={t.interfaceLanguage} /></span>
          <AccountMenu locale={locale} workspace={workspace} email={email} logo={logo} />
        </div>
      </header>

      {drawer && (
        <div className="drawer-backdrop" onClick={() => setDrawer(false)}>
          <div ref={panel} className="drawer drawer-left nav-drawer" role="dialog" aria-modal="true" aria-label={u.menu} onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <b>{u.menu}</b>
              <button type="button" className="icon-btn" aria-label={t.close} onClick={() => setDrawer(false)}><X size={20} /></button>
            </div>
            <div className="drawer-body">
              <nav aria-label={u.mainNav}><NavGroups locale={locale} path={path} onNavigate={() => setDrawer(false)} /></nav>
              <div className="drawer-tools">
                <LanguageSwitcher locale={locale} label={t.interfaceLanguage} />
                <ThemeToggle locale={locale} />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
