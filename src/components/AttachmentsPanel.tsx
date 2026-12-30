"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Paperclip, Trash2 } from "@/components/Icon";
import { ConfirmDialog } from "./ConfirmDialog";
import { api, ApiError } from "@/lib/client";
import { tr, apiMessage } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { AttachmentView } from "@/lib/service/attachments";
import type { Locale } from "@/lib/types";

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function AttachmentsPanel({
  proposalId,
  initial,
  locale,
}: {
  proposalId: string;
  initial: AttachmentView[];
  locale: Locale;
}) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [deleting, setDeleting] = useState<AttachmentView | null>(null);

  async function upload(file: File) {
    setBusy(true); setErr("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/proposals/${proposalId}/attachments`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new ApiError(res.status, data.error ?? "internal", data.message);
      setItems((prev) => [data.item, ...prev]);
      router.refresh();
    } catch (e) {
      setErr(apiMessage(locale, e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true); setErr("");
    try {
      await api(`/api/proposals/${proposalId}/attachments/${deleting.id}`, "DELETE");
      setItems((prev) => prev.filter((x) => x.id !== deleting.id));
      setDeleting(null);
      router.refresh();
    } catch (e) {
      setErr(apiMessage(locale, e));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby="att-h" style={{ gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <h2 id="att-h">{u.attachmentsTitle}</h2>
        {items.length < 5 && (
          <label className="btn btn-sm" style={{ cursor: "pointer" }}>
            <Paperclip aria-hidden="true" style={{ width: 15, height: 15 }} />{u.attachmentsAdd}
            <input
              type="file"
              accept="application/pdf"
              hidden
              disabled={busy}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }}
            />
          </label>
        )}
      </div>
      <p className="hint" style={{ margin: 0 }}>{u.attachmentsHint}</p>
      {err && <p className="err" role="alert">{err}</p>}
      {items.length === 0 ? (
        <p className="hint" style={{ margin: 0 }}>{u.attachmentsEmpty}</p>
      ) : (
        <ul className="timeline">
          {items.map((a) => (
            <li key={a.id}>
              <span><b>{a.filename}</b> <span className="hint num">({kb(a.size)})</span></span>
              <span className="row" style={{ gap: 6 }}>
                <a className="btn btn-sm" href={`/api/proposals/${proposalId}/attachments/${a.id}`} aria-label={`${t.downloadPdf} ${a.filename}`}>
                  <Download aria-hidden="true" style={{ width: 14, height: 14 }} />
                </a>
                <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => setDeleting(a)} aria-label={`${t.delete} ${a.filename}`}>
                  <Trash2 aria-hidden="true" style={{ width: 14, height: 14 }} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={!!deleting}
        title={u.confirmTitle}
        message={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        danger
        busy={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}
