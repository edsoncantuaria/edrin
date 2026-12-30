"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logout, User } from "@/components/Icon";
import { useDismiss } from "./useDismiss";
import { api } from "@/lib/client";
import { tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";

/** Único ponto de acesso à conta: nome do espaço, e-mail, dados e saída. */
export function AccountMenu({ locale, workspace, email, logo }: { locale: Locale; workspace: string; email: string; logo?: string }) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const wrap = useDismiss<HTMLDivElement>(open, () => setOpen(false));

  async function logout() {
    // Falha de rede não desloga: só sai da tela quando o servidor confirmou.
    await api("/api/auth/logout", "POST");
    router.replace("/");
    router.refresh();
  }

  return (
    <div ref={wrap} className="acct-wrap">
      <button type="button" className="icon-btn acct-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`${u.accountMenu}: ${workspace}`} onClick={() => setOpen(!open)}>
        {logo ? <img src={logo} alt="" className="topbar-logo" /> : <span className="acct-initial" aria-hidden="true">{workspace.trim().charAt(0).toUpperCase() || "E"}</span>}
      </button>
      {open && (
        <div role="menu" aria-label={u.accountMenu} className="menu-pop acct-pop">
          <div className="acct-who"><b>{workspace}</b><span>{email}</span></div>
          <Link role="menuitem" href="/conta" className="menu-item" onClick={() => setOpen(false)}><User />{t.navAccount}</Link>
          <button role="menuitem" type="button" className="menu-item" onClick={() => { void logout(); }}><Logout />{t.signOut}</button>
        </div>
      )}
    </div>
  );
}
