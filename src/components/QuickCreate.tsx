"use client";
import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { ClientForm, type ClientRecord } from "./ClientsManager";
import { ItemForm, type CatalogRecord } from "./CatalogManager";
import { api } from "@/lib/client";
import { apiMessage, tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";

type Common = { locale: Locale; open: boolean; onClose: () => void };

/** Cadastro de cliente sem sair do formulário: salva, devolve o registro e fecha. Com `editId`, edita. */
export function ClientDialog({ locale, open, onClose, onSaved, editId }: Common & { onSaved: (c: ClientRecord) => void; editId?: string }) {
  const t = tr(locale);
  const u = tu(locale);
  const [current, setCurrent] = useState<ClientRecord>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !editId) return;
    const ctl = new AbortController();
    api<ClientRecord[]>("/api/clients")
      .then((list) => { if (!ctl.signal.aborted) setCurrent(list.find((c) => c.id === editId)); })
      .catch((e) => { if (!ctl.signal.aborted) setError(apiMessage(locale, e)); });
    return () => ctl.abort();
  }, [open, editId, locale]);

  const ready = !editId || current?.id === editId;
  return (
    <Modal open={open} title={editId ? u.editClient : u.addClient} closeLabel={t.close} onClose={onClose} wide>
      {error && <p className="err" role="alert">{error}</p>}
      {ready ? <ClientForm c={editId ? current : undefined} locale={locale} onDone={onClose} onSaved={onSaved} /> : !error && <div className="skel" style={{ height: 160 }} />}
    </Modal>
  );
}

export function CatalogDialog({ locale, open, onClose, onSaved }: Common & { onSaved: (i: CatalogRecord) => void }) {
  const t = tr(locale);
  return (
    <Modal open={open} title={tu(locale).newCatalogItem} closeLabel={t.close} onClose={onClose} wide>
      <ItemForm locale={locale} onDone={onClose} onSaved={onSaved} />
    </Modal>
  );
}

export function TemplateDialog({ locale, open, onClose, onSaved }: Common & { onSaved: (t: { id: string; name: string }) => void }) {
  const t = tr(locale);
  const u = tu(locale);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true); setError("");
    try {
      onSaved(await api<{ id: string; name: string }>("/api/templates", "POST", { name, from: "starter" }));
      setName("");
      onClose();
    } catch (x) {
      setError(apiMessage(locale, x));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} title={u.createTemplate} closeLabel={t.close} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="hint">{u.templateHint}</p>
        <div className="f"><label htmlFor="qt">{u.templateName}</label><input id="qt" className="in" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} /></div>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="row"><button className="btn btn-primary" disabled={busy || !name.trim()}>{u.templateCreate}</button><button type="button" className="btn" onClick={onClose}>{t.cancel}</button></div>
      </form>
    </Modal>
  );
}
