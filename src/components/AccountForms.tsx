"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Upload } from "@/components/Icon";
import { api, ApiError } from "@/lib/client";
import { errMessage, tr, apiMessage } from "@/lib/i18n";
import { tx } from "@/lib/i18n-extra";
import { tu } from "@/lib/i18n-ui";
import { formatPhone } from "@/lib/br";
import { maskTaxInput } from "@/lib/masks";
import { Acc } from "./Acc";
import { Select } from "./Inputs";
import { Flag } from "./Flag";
import { TotpSetup } from "./TotpSetup";
import type { Profile } from "@/lib/service/library";
import type { Locale } from "@/lib/types";

function setThemeCookie(v: string) {
  document.cookie = `edrin_theme=${v}; path=/; max-age=31536000; samesite=lax`;
}

export function AccountForms({ locale, name, issuerEmail, email, theme, profile, mailOk, totp }: { locale: Locale; name: string; issuerEmail: string; email: string; theme: "auto" | "light" | "dark"; profile: Profile; mailOk: boolean; totp: { enabled: boolean; recoveryLeft: number } }) {
  const t = tr(locale);
  const x = tx(locale);
  const u = tu(locale);
  const router = useRouter();
  const [tab, setTab] = useState<"issuer" | "security" | "prefs">("issuer");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [del, setDel] = useState("");
  const [delErr, setDelErr] = useState("");
  const [imp, setImp] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const [logoMsg, setLogoMsg] = useState("");

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const f = new FormData(e.currentTarget);
    setSaving(true); setMsg(""); setErr("");
    try {
      await api("/api/settings", "PUT", { name: f.get("name"), issuerEmail: f.get("issuerEmail"), locale: f.get("locale"), legalName: f.get("legalName"), document: f.get("document"), phone: f.get("phone"), website: f.get("website"), address: f.get("address"), about: f.get("about"), paymentInfo: f.get("paymentInfo"), autoRemindDays: Number(f.get("autoRemindDays") || 0) });
      setMsg(t.settingsSaved);
      router.refresh();
    } catch (x) { setErr(apiMessage(locale, x)); }
    finally { setSaving(false); }
  }
  function setTheme(v: string) {
    setThemeCookie(v);
    router.refresh();
  }
  async function importBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setImp("");
    try {
      const res = await fetch("/api/import", { method: "POST", body: await f.text() });
      const d = await res.json();
      if (!res.ok) throw new ApiError(res.status, d.error, d.message);
      setImp(`${d.proposals} ${t.navProposals.toLowerCase()}, ${d.clients} ${t.navClients.toLowerCase()}, ${d.catalog} ${t.navCatalog.toLowerCase()}`);
      router.refresh();
    } catch (x) { setImp(apiMessage(locale, x)); }
    finally { if (file.current) file.current.value = ""; }
  }
  async function remove(e: React.FormEvent) {
    e.preventDefault();
    setDelErr("");
    try { await api("/api/account/delete", "POST", { email: del }); router.replace("/"); router.refresh(); }
    catch (x) { setDelErr(x instanceof ApiError && x.code === "confirm_mismatch" ? t.confirmMismatch : apiMessage(locale, x)); }
  }

  async function pickLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setLogoMsg(""); setErr("");
    try {
      if (!/^image\/(png|jpeg)$/.test(f.type) || f.size > 1_000_000) throw new ApiError(400, "logo_invalid");
      const img = await createImageBitmap(f);
      const k = Math.min(1, 480 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL(f.type === "image/png" ? "image/png" : "image/jpeg", 0.88);
      await api("/api/settings/logo", "PUT", { dataUrl });
      setLogoMsg(u.logoSaved);
      router.refresh();
    } catch (x) { setErr(errMessage(locale, x instanceof ApiError ? x.code : "logo_invalid")); }
  }
  async function dropLogo() {
    await api("/api/settings/logo", "DELETE");
    setLogoMsg(u.logoRemoved);
    router.refresh();
  }

  return (
    <div className="stack" style={{ gap: 12, maxWidth: 980 }}>
      <div className="page-head" style={{ marginBottom: 4 }}><h1>{t.accountTitle}</h1></div>

      <div className="tabs" role="tablist" aria-label={t.accountTitle}>
        {(["issuer", "security", "prefs"] as const).map((k) => (
          <button key={k} type="button" role="tab" id={`tab-${k}`} aria-controls={`panel-${k}`} aria-selected={tab === k} className="tab" onClick={() => setTab(k)}>{k === "issuer" ? u.tabIssuer : k === "security" ? u.tabSecurity : u.tabPrefs}</button>
        ))}
      </div>

      <div className="stack" role="tabpanel" id="panel-issuer" aria-labelledby="tab-issuer" hidden={tab !== "issuer"}>
      <Acc id="logo" title={u.logoTitle} hint={profile.logo ? "✓" : u.logoNone} open>
        <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
          <div className="logo-prev">{profile.logo ? <img src={profile.logo} alt={u.logoTitle} /> : <span className="hint">{u.logoNone}</span>}</div>
          <div className="stack" style={{ gap: 8, flex: 1, minWidth: 220 }}>
            <p className="hint">{u.logoHelp}</p>
            <div className="row">
              <button type="button" className="btn btn-sm" onClick={() => logoInput.current?.click()}><Upload aria-hidden="true" />{u.logoChoose}</button>
              {profile.logo && <button type="button" className="btn btn-sm btn-ghost" onClick={dropLogo}>{u.logoRemove}</button>}
              <input ref={logoInput} type="file" accept="image/png,image/jpeg" hidden onChange={pickLogo} aria-label={u.logoChoose} />
            </div>
            <div aria-live="polite">{logoMsg && <span className="ok-msg">{logoMsg}</span>}</div>
          </div>
        </div>
      </Acc>

      <form className="stack" style={{ gap: 12 }} onSubmit={save}>
        <Acc id="prof" title={u.secProfile} hint={email} open>
          <div className="grid2">
            <div className="f"><label htmlFor="name">{t.issuerName}</label><input id="name" name="name" className="in" defaultValue={name} required maxLength={120} /></div>
            <div className="f"><label htmlFor="ie">{t.issuerEmail}</label><input id="ie" name="issuerEmail" type="email" className="in" defaultValue={issuerEmail} /></div>
            <div className="f"><label htmlFor="loc">{t.interfaceLanguage}</label>
              <Select id="loc" name="locale" ariaLabel={t.interfaceLanguage} defaultValue={locale} options={[{ value: "pt-BR", label: "Português (Brasil)", icon: <Flag locale="pt-BR" /> }, { value: "en", label: "English (US)", icon: <Flag locale="en" /> }, { value: "es", label: "Español", icon: <Flag locale="es" /> }]} /></div>
            <div className="f"><label htmlFor="arm">{u.autoRemindLabel}</label>
              <Select id="arm" name="autoRemindDays" ariaLabel={u.autoRemindLabel} defaultValue={String(profile.autoRemindDays ?? 0)} options={[{ value: "0", label: u.autoRemindOff }, { value: "3", label: u.autoRemindDays(3) }, { value: "5", label: u.autoRemindDays(5) }, { value: "7", label: u.autoRemindDays(7) }]} />
              <span className="hint">{u.autoRemindHint}</span>
            </div>
          </div>
        </Acc>

        <Acc id="issuer" title={u.secIssuer} hint={profile.legalName && profile.document ? "✓" : ""} open>
          <p className="hint">{x.prof_help}</p>
          <div className="grid2">
            <div className="f"><label htmlFor="pl">{x.prof_legalName}</label><input id="pl" name="legalName" className="in" defaultValue={profile.legalName} maxLength={160} autoComplete="organization" /></div>
            <div className="f"><label htmlFor="pd">{x.prof_document}</label><input id="pd" name="document" className="in num" inputMode="numeric" defaultValue={profile.document} maxLength={20} onBlur={(e) => maskTaxInput(e.target, errMessage(locale, "document_invalid"))} /></div>
            <div className="f"><label htmlFor="pp">{x.prof_phone}</label><input id="pp" name="phone" className="in" defaultValue={profile.phone} maxLength={40} autoComplete="tel" onBlur={(e) => { e.target.value = formatPhone(e.target.value); }} /></div>
            <div className="f"><label htmlFor="pw2">{x.prof_website}</label><input id="pw2" name="website" className="in" defaultValue={profile.website} maxLength={200} autoComplete="url" /></div>
          </div>
          <div className="f"><label htmlFor="pa">{x.prof_address}</label><input id="pa" name="address" className="in" defaultValue={profile.address} maxLength={300} /></div>
          <div className="grid2">
            <div className="f"><label htmlFor="pab">{x.prof_about}</label><textarea id="pab" name="about" className="in" defaultValue={profile.about} maxLength={3000} /></div>
            <div className="f"><label htmlFor="ppay">{x.prof_payment}</label><textarea id="ppay" name="paymentInfo" className="in" defaultValue={profile.paymentInfo} maxLength={2000} /></div>
          </div>
          {!mailOk && <p className="err" role="note">{x.mailWarn}</p>}
        </Acc>
        <div className="row">
          <button className="btn btn-primary" disabled={saving}>{t.save}</button>
          <div aria-live="polite">{msg && <span className="ok-msg">{msg}</span>}{err && <span className="err" role="alert">{err}</span>}</div>
        </div>
      </form>

      </div>

      <div className="stack" role="tabpanel" id="panel-security" aria-labelledby="tab-security" hidden={tab !== "security"}>
      <Acc id="security" title={u.secSecurity} hint={totp.enabled ? "✓" : u.totpOff} open>
        <TotpSetup locale={locale} enabled={totp.enabled} recoveryLeft={totp.recoveryLeft} />
      </Acc>

      </div>

      <div className="stack" role="tabpanel" id="panel-prefs" aria-labelledby="tab-prefs" hidden={tab !== "prefs"}>
      <Acc id="theme" title={t.theme}>
        <div className="seg" role="group" aria-label={t.theme} style={{ justifySelf: "start" }}>
          {(["auto", "light", "dark"] as const).map((v) => <button key={v} aria-pressed={theme === v} onClick={() => setTheme(v)}>{v === "auto" ? t.themeAuto : v === "light" ? t.themeLight : t.themeDark}</button>)}
        </div>
      </Acc>

      <Acc id="data" title={t.dataTitle}>
        <p className="muted">{t.dataHelp}</p>
        <div className="row">
          <a className="btn" href="/api/export" download><Download aria-hidden="true" />{t.exportJson}</a>
          <a className="btn" href="/api/export?format=csv" download><Download aria-hidden="true" />{t.exportCsv}</a>
          <a className="btn" href="/api/backup" download><Download aria-hidden="true" />{t.downloadDb}</a>
          <button className="btn" onClick={() => file.current?.click()}><Upload aria-hidden="true" />{t.importBackup}</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={importBackup} aria-label={t.importBackup} />
        </div>
        <div aria-live="polite">{imp && <span className="hint">{imp}</span>}</div>
      </Acc>

      <Acc id="danger" title={t.dangerTitle}>
        <form className="stack" onSubmit={remove}>
          <p className="muted">{t.dangerBody}</p>
          <div className="f"><label htmlFor="del">{t.typeEmail}</label><input id="del" className="in" value={del} onChange={(e) => setDel(e.target.value)} autoComplete="off" placeholder={email} /></div>
          {delErr && <p className="err" role="alert">{delErr}</p>}
          <div className="row"><button className="btn btn-danger" disabled={del.trim().toLowerCase() !== email}>{t.deleteAccount}</button></div>
        </form>
      </Acc>
      </div>
    </div>
  );
}
