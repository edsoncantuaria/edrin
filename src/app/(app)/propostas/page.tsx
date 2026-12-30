import Link from "next/link";
import { Plus } from "@/components/Icon";
import { pageParam } from "@/components/Pager";
import { ProposalsList } from "@/components/ProposalsList";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/http";
import { tr } from "@/lib/i18n";
import { STATUSES } from "@/lib/status";
import { listProposalsPage } from "@/lib/service/proposals";

export async function generateMetadata() {
  return { title: tr((await requireSession()).locale).proposalsTitle };
}

export default async function Proposals({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const s = await requireSession();
  const t = tr(s.locale);
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as string) : "";
  const q = (sp.q ?? "").slice(0, 80);
  const page = pageParam(sp.page);
  const r = listProposalsPage(getDb(), s.workspaceId, { q, status, page });
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="page-head">
        <h1>{t.proposalsTitle}</h1>
        <Link href="/propostas/nova" className="btn btn-primary"><Plus aria-hidden="true" />{t.newProposal}</Link>
      </div>
      <ProposalsList items={r.items} counts={r.counts} total={r.total} page={page} q={q} status={status} locale={s.locale} />
    </div>
  );
}
