// Conta de demonstração em inglês e em espanhol (dados fictícios) para as capturas da landing.
import { DatabaseSync } from "node:sqlite";
import { clientSession } from "./client-access.mjs";
import { SPANISH } from "./demo-es.mjs";

export async function seedDemo({ base: BASE, db: DB, outbox: OUTBOX }, lang) {
  const x = (text) => (lang === "es" ? SPANISH[text] ?? text : text);
  let cookie = "";
  async function api(path, method = "GET", body) {
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie?.() ?? [];
    if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${lang} seed ${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
    return data;
  }

  const EMAIL = `demo-${lang}@edrin.test`;
  const PASS = "demo-edrin-2026";
  await api("/api/auth/signup", "POST", { name: x("Northstar Studio"), email: EMAIL, password: PASS, locale: lang });
  await api("/api/settings", "PUT", {
    name: x("Northstar Studio"),
    locale: lang,
    issuerEmail: EMAIL,
    legalName: x("Northstar Studio LLC"),
    document: "11.222.333/0001-81",
    phone: x("+1 (415) 555-0148"),
    website: x("https://northstar.example"),
    address: x("San Francisco, CA"),
    about: x("Independent web design and engineering studio building fast sites and client tools."),
    paymentInfo: x("ACH bank transfer or invoice. 2 equal installments."),
  });

  const c1 = await api("/api/clients", "POST", { name: x("Claire Bennett"), company: x("Harbor Architecture"), email: x("claire@harbor.test"), document: "529.982.247-25" });
  const c2 = await api("/api/clients", "POST", { name: x("Daniel Brooks"), company: x("Maple Roasters"), email: x("daniel@maple.test") });
  const c3 = await api("/api/clients", "POST", { name: x("Hannah Reed"), company: x("Linden Health"), email: x("hannah@linden.test") });

  // 1) Draft proposal for Editor screenshot (EN + USD)
  const pDraft = await api("/api/proposals", "POST", { clientId: c1.id });
  await api(`/api/proposals/${pDraft.id}`, "PUT", {
    clientId: c1.id,
    data: {
      title: x("Website redesign & CMS"),
      context: x("Harbor Architecture needs a faster portfolio site that highlights recent commercial projects and brings in qualified inquiries."),
      objectives: x("Cut mobile load times under 1.5s\nMake case studies easy to publish without a developer\nImprove lead conversion on project pages"),
      approach: x("Weekly checkpoints with live staging links so decisions happen early."),
      scope: x("Information architecture, responsive visual design, and full implementation with CMS."),
      deliverables: x("Interactive prototype\nResponsive 8-page website\nCMS training guide"),
      outOfScope: x("Paid ad campaigns\nCustom photography"),
      assumptions: x("Copy and project photos delivered in week 1."),
      phases: [
        { name: x("Discovery & wireframes"), duration: x("1 week"), description: x("Sitemap and key page layouts.") },
        { name: x("Visual design"), duration: x("2 weeks"), description: x("Design system and desktop/mobile screens.") },
        { name: x("Build & launch"), duration: x("2 weeks"), description: x("Frontend build, CMS setup and QA.") },
      ],
      paymentNote: x("2 installments via invoice or ACH transfer."),
      clauses: [{ title: x("Revisions"), body: x("Includes two focused rounds of revisions per phase.") }],
      nextSteps: x("Accept this proposal online\nKickoff call within 48 hours"),
      showAbout: true,
      items: [
        { name: x("UX & visual design"), description: x("Design system and responsive layouts for 8 pages."), unit: "project", group: "Design", optional: false, qtyH: 100, priceCents: 280000 },
        { name: x("Frontend & CMS build"), description: x("Fast static/SSR build with structured case studies."), unit: "project", group: "Engineering", optional: false, qtyH: 100, priceCents: 360000 },
        { name: x("SEO & analytics setup"), description: x("Technical SEO, metadata and privacy-friendly analytics."), unit: "project", group: "Launch", optional: false, qtyH: 100, priceCents: 80000 },
        { name: x("Monthly care plan"), description: x("Updates, backups and priority support."), unit: "month", group: "Optional", optional: true, qtyH: 100, priceCents: 45000 },
      ],
      discount: { type: "none" },
      tax: { bp: 0, mode: "added" },
      installments: 2,
      entry: { type: "none" },
      validityDays: 15,
      lang,
      currency: "USD",
      palette: "papel",
      terms: x("Valid for 15 days. Timeline starts upon acceptance."),
    },
  });

  // 2) Sent & viewed proposal for Public Link screenshot (EN + USD, ink cover)
  const pView = await api("/api/proposals", "POST", { clientId: c2.id });
  await api(`/api/proposals/${pView.id}`, "PUT", {
    clientId: c2.id,
    data: {
      title: x("Online store & wholesale portal"),
      context: x("Maple Roasters wants a clean storefront and wholesale ordering page."),
      objectives: x("Launch online ordering in 4 weeks\nAutomate wholesale price lists"),
      approach: x("Focused 4-week sprint with weekly reviews."),
      scope: x("Storefront design, product catalog setup, and wholesale request flow."),
      deliverables: x("Storefront + mobile checkout\nWholesale catalog page"),
      outOfScope: x("ERP integration"),
      assumptions: x("Product list ready in CSV."),
      phases: [
        { name: "Design", duration: x("2 weeks"), description: x("Brand-aligned storefront screens.") },
        { name: x("Implementation"), duration: x("2 weeks"), description: x("Catalog, testing and launch.") },
      ],
      paymentNote: x("2 equal installments."),
      clauses: [],
      nextSteps: x("Review and sign below to lock the start date."),
      showAbout: true,
      items: [
        { name: x("Storefront UI design"), description: x("Home, catalog, product and mobile views."), unit: "project", group: "", optional: false, qtyH: 100, priceCents: 240000 },
        { name: x("Web implementation"), description: x("Responsive build and wholesale portal."), unit: "project", group: "", optional: false, qtyH: 100, priceCents: 420000 },
        { name: x("Email templates pack"), description: x("Order and welcome email layouts."), unit: "pack", group: "", optional: true, qtyH: 100, priceCents: 60000 },
      ],
      discount: { type: "none" },
      tax: { bp: 0, mode: "added" },
      installments: 2,
      entry: { type: "none" },
      validityDays: 14,
      lang,
      currency: "USD",
      palette: "tinta",
      terms: x("Valid for 14 days."),
    },
  });
  const sentView = await api(`/api/proposals/${pView.id}/send`, "POST", { password: PASS });

  // 3) Accepted proposal for Today/Proposals richness (EN + USD)
  const pAcc = await api("/api/proposals", "POST", { clientId: c3.id });
  await api(`/api/proposals/${pAcc.id}`, "PUT", {
    clientId: c3.id,
    data: {
      title: x("Patient onboarding web app"),
      context: "",
      objectives: "",
      approach: "",
      scope: x("Digital intake forms and appointment reminders."),
      deliverables: "",
      outOfScope: "",
      assumptions: "",
      phases: [],
      paymentNote: "",
      clauses: [],
      nextSteps: "",
      showAbout: true,
      items: [{ name: x("Web app build"), description: x("Forms, scheduling and notifications."), unit: "project", group: "", optional: false, qtyH: 100, priceCents: 540000 }],
      discount: { type: "none" },
      tax: { bp: 0, mode: "added" },
      installments: 2,
      entry: { type: "none" },
      validityDays: 15,
      lang,
      currency: "USD",
      palette: "papel",
      terms: "",
    },
  });
  const sentAcc = await api(`/api/proposals/${pAcc.id}/send`, "POST", { password: PASS });

  await (await clientSession(BASE, sentView.latest.token, OUTBOX)).open();
  await (await clientSession(BASE, sentAcc.latest.token, OUTBOX)).sign(x("Hannah Reed"), "529.982.247-25");

  const db = new DatabaseSync(DB);
  const fourDaysAgo = new Date(Date.now() - 4 * 86_400_000).toISOString();
  db.prepare("UPDATE versions SET viewed_at=? WHERE id=?").run(fourDaysAgo, sentView.latest.id);
  db.close();

  return { email: EMAIL, pass: PASS, draftId: pDraft.id };
}
