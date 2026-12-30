"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "@/components/Icon";
import { api, ApiError } from "@/lib/client";
import { tr, apiMessage } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

export function CsvImport({ kind, locale, help }: { kind: "clients" | "catalog"; locale: Locale; help: string }) {
  const t = tr(locale);
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(""); setErr("");
    try {
      const res = await fetch(`/api/import?kind=${kind}`, { method: "POST", body: await file.text() });
      const data = await res.json();
      if (!res.ok) throw new ApiError(res.status, data.error, data.message);
      setMsg(t.imported(data.imported));
      router.refresh();
    } catch (x) {
      setErr(apiMessage(locale, x));
    } finally { if (ref.current) ref.current.value = ""; }
  }
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row">
        <button type="button" className="btn btn-sm" onClick={() => ref.current?.click()}><Upload aria-hidden="true" />{t.importCsv}</button>
        <input ref={ref} type="file" accept=".csv,text/csv" hidden onChange={onFile} aria-label={t.importCsv} />
        <span className="hint">{help}</span>
      </div>
      <div aria-live="polite">{msg && <span className="ok-msg">{msg}</span>}{err && <span className="err" role="alert">{err}</span>}</div>
    </div>
  );
}
