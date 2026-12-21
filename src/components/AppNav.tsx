"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, FileText, MoreHorizontal, Settings, Users } from "lucide-react";
import { Mark } from "./Logo";
import { NotificationsBell } from "./NotificationsBell";
import { QuickBar } from "./QuickBar";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Tooltip } from "./Inputs";
import { tr } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

function TopLink({ href, label, current }: { href: string; label: string; current: "page" | undefined }) {
  return (
    <Link className="tnav-link" href={href} aria-current={current}>
      {label}
    </Link>
  );
}

export function AppNav({ locale, workspace, logo, unread = 0 }: { locale: Locale; workspace: string; logo?: string; unread?: number }) {
  const t = tr(locale);
  const path = usePathname();
  const cur = (href: string) => (path === href || path.startsWith(href + "/") ? "page" : undefined);
  const moreActive = ["/catalogo", "/modelos", "/resultados", "/conta", "/mais"].some((h) => cur(h)) ? "page" : undefined;

  return (
    <>
      <header className="topbar on-field">
        <div className="topbar-in">
          <div className="topbar-left">
            <Link href="/hoje" className="brand topbar-brand">
              <Mark size={26} tone="paper" />
              <span>{t.appName}</span>
            </Link>
            <nav className="tnav" aria-label={workspace}>
              <TopLink href="/hoje" label={t.navToday} current={cur("/hoje")} />
              <TopLink href="/propostas" label={t.navProposals} current={cur("/propostas")} />
              <TopLink href="/clientes" label={t.navClients} current={cur("/clientes")} />
              <TopLink href="/catalogo" label={t.navCatalog} current={cur("/catalogo")} />
              <TopLink href="/modelos" label={t.navTemplates} current={cur("/modelos")} />
              <TopLink href="/resultados" label={t.navResults} current={cur("/resultados")} />
            </nav>
          </div>

          <div className="topbar-right">
            <QuickBar locale={locale} />
            <NotificationsBell locale={locale} initialUnread={unread} />
            <LanguageSwitcher locale={locale} label={t.interfaceLanguage} />
            <Tooltip label={`${t.navAccount} · ${workspace}`} align="right">
              <Link
                href="/conta"
                className="topbar-acct"
                aria-current={cur("/conta")}
                aria-label={`${t.navAccount} — ${workspace}`}
              >
                {logo ? <img src={logo} alt="" className="topbar-logo" /> : <Settings size={16} aria-hidden="true" />}
                <span className="topbar-ws">{workspace}</span>
              </Link>
            </Tooltip>
          </div>
        </div>
      </header>

      <nav className="dock" aria-label="Principal">
        <Link href="/hoje" aria-current={cur("/hoje")}><CalendarCheck aria-hidden="true" />{t.navToday}</Link>
        <Link href="/propostas" aria-current={cur("/propostas")}><FileText aria-hidden="true" />{t.navProposals}</Link>
        <Link href="/clientes" aria-current={cur("/clientes")}><Users aria-hidden="true" />{t.navClients}</Link>
        <Link href="/mais" aria-current={moreActive} aria-label={t.navMoreLabel}><MoreHorizontal aria-hidden="true" />{t.navMore}</Link>
      </nav>
    </>
  );
}
