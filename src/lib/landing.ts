import type { Locale } from "./types";

type Copy = {
  kicker: string;
  title: string;
  lead: string;
  cta: string;
  ctaSecondary: string;
  ctaDemo: string;
  note: string;
  open: string;
  how: string;
  steps: { h: string; p: string; img: string; alt: string; w: number; h2: number }[];
  forTitle: string;
  forP: string[];
  notTitle: string;
  notItems: string[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  finalTitle: string;
  finalP: string;
  made: string;
  imgNote: string;
};

export const landing: Record<Locale, Copy> = {
  "pt-BR": {
    kicker: "Propostas comerciais em PDF A4",
    title: "Proposta A4, link do cliente e cobrança no mesmo fluxo.",
    lead: "Monte a proposta a partir de modelos e catálogo, acompanhe aberturas, registre o aceite com assinatura eletrônica e transforme parcelas em boletos.",
    cta: "Criar primeira proposta",
    ctaSecondary: "Ver como funciona",
    ctaDemo: "Gerar PDF sem conta",
    note: "Sem cartão. Exportação em JSON, CSV e backup SQLite disponíveis a qualquer hora.",
    open: "Abrir o Edrin",
    how: "Como funciona",
    steps: [
      {
        h: "Escreve.",
        p: "Parta de um modelo, escolha o cliente e puxe itens do catálogo. Desconto, imposto e parcelas se calculam automaticamente, com prévia fiel do PDF A4 em português ou inglês.",
        img: "/landing/editor.jpg",
        alt: "Editor do Edrin com folha de proposta e prévia A4",
        w: 1028,
        h2: 700,
      },
      {
        h: "Envia.",
        p: "Compartilhe o link público por WhatsApp ou e-mail. A versão enviada trava: editar abre a versão 2 e o link anterior avisa o cliente.",
        img: "/landing/link.jpg",
        alt: "Página da proposta no celular com total, itens e botão de aceite",
        w: 780,
        h2: 1560,
      },
      {
        h: "Acompanha.",
        p: "A tela Hoje concentra valores aguardando resposta e pendências acionáveis: proposta vista sem retorno, validade próxima ou parcela vencida.",
        img: "/landing/hoje.jpg",
        alt: "Tela Hoje com valores aguardando resposta e decisões do dia",
        w: 1000,
        h2: 640,
      },
      {
        h: "Fecha.",
        p: "O cliente lê, comenta e aceita no próprio link sem criar conta. O aceite registra nome, documento, data, hora e selo verificável, gerando as cobranças das parcelas.",
        img: "/landing/propostas.jpg",
        alt: "Lista de propostas filtrada por status",
        w: 1000,
        h2: 640,
      },
    ],
    forTitle: "Para quem cobra por projeto",
    forP: [
      "Profissionais de design, desenvolvimento, fotografia, redação e consultoria que fecham projetos recorrentes e precisam sair de documentos soltos sem rastreio.",
      "O histórico de versões, os preços do catálogo, o aceite registrado e as parcelas em boleto ficam reunidos no mesmo espaço.",
    ],
    notTitle: "Fora de escopo de propósito",
    notItems: [
      "Emissão direta de certificado ICP-Brasil (assinatura eletrônica avançada incluída, com anexo opcional de PDF assinado no gov.br).",
      "Pix, cartão de crédito ou emissão de nota fiscal (cobrança por boleto das parcelas está incluída).",
      "Disparo de e-mail em massa.",
      "IA obrigatória: o rascunho por IA é opcional e desligado por padrão.",
    ],
    faqTitle: "Perguntas",
    faq: [
      {
        q: "O cliente precisa criar conta?",
        a: "Não. O link abre direto para leitura, comentários, aceite ou recusa, com validade configurável e opção de revogação.",
      },
      {
        q: "A assinatura tem validade jurídica?",
        a: "O cliente assina com nome, CPF ou CNPJ e código enviado ao e-mail; o sistema registra data, hora, IP e hash SHA-256 do documento com selo Ed25519 verificável. Trata-se de assinatura eletrônica avançada (Lei 14.063/2020) válida entre partes que concordam com o método na cláusula da proposta. Quando a lei exigir certificado ICP-Brasil, é possível anexar o PDF assinado no gov.br.",
      },
      {
        q: "É possível exportar os dados?",
        a: "Sim. Há exportação completa em JSON, propostas em CSV, backup consistente do banco SQLite e exclusão definitiva da conta.",
      },
      {
        q: "Funciona no celular?",
        a: "Sim, com instalação como aplicativo. Conferir pendências, enviar lembretes e acompanhar cobranças funcionam em tela pequena; a edição completa rende melhor em tela larga.",
      },
      {
        q: "Existe cobrança ou plano pago?",
        a: "Esta versão é de uso próprio e demonstração, sem planos pagos nem cobrança recorrente.",
      },
    ],
    finalTitle: "Próxima proposta pronta em minutos.",
    finalP: "Crie a conta, escolha o modelo Projeto de site e envie o primeiro link com prévia A4.",
    made: "Edson Cantuaria",
    imgNote: "Capturas reais do Edrin com dados fictícios de exemplo.",
  },
  en: {
    kicker: "Commercial proposals in A4 PDF",
    title: "A4 proposal, client link and installment billing in one flow.",
    lead: "Build proposals from templates and catalog items, track opens, record advanced electronic acceptance and turn installments into charges.",
    cta: "Create first proposal",
    ctaSecondary: "See how it works",
    ctaDemo: "Generate PDF, no account",
    note: "No card required. JSON, CSV export and SQLite backup available at any time.",
    open: "Open Edrin",
    how: "How it works",
    steps: [
      {
        h: "Write.",
        p: "Start from a template, pick the client and pull items from the catalog. Discount, tax and installments calculate automatically beside the real A4 PDF preview.",
        img: "/landing/en/editor.jpg",
        alt: "Edrin proposal editor with live A4 PDF preview in English",
        w: 1028,
        h2: 700,
      },
      {
        h: "Send.",
        p: "Share the public link via WhatsApp or email. The sent version locks: editing opens version 2 and the old link notifies the client.",
        img: "/landing/en/link.jpg",
        alt: "Client proposal page on mobile with total, items and accept action",
        w: 780,
        h2: 1560,
      },
      {
        h: "Follow.",
        p: "The Today screen highlights pending totals and actionable exceptions: viewed without reply, expiring soon or overdue installment.",
        img: "/landing/en/hoje.jpg",
        alt: "Today screen with pending proposal totals and actionable items",
        w: 1000,
        h2: 640,
      },
      {
        h: "Close.",
        p: "The client reads, comments and accepts directly on the link without creating an account. Acceptance records name, ID, timestamp and a verifiable seal, creating installment charges.",
        img: "/landing/en/propostas.jpg",
        alt: "Proposals list filtered by status in English",
        w: 1000,
        h2: 640,
      },
    ],
    forTitle: "Built for project-based work",
    forP: [
      "Designers, developers, photographers, writers and consultants who close recurring projects and want to replace loose files with tracked proposals.",
      "Version history, catalog pricing, recorded acceptance and installment charges stay together in one workspace.",
    ],
    notTitle: "Out of scope by design",
    notItems: [
      "Direct ICP-Brasil certificate issuance (advanced electronic signature included, plus optional externally signed PDF attachment).",
      "Pix, credit cards or tax invoicing (installment boleto billing is built in).",
      "Bulk email campaigns.",
      "Mandatory AI: AI draft generation is optional and off by default.",
    ],
    faqTitle: "Questions",
    faq: [
      {
        q: "Does the client need an account?",
        a: "No. The link opens directly for reading, commenting, accepting or declining, with configurable expiry and revocation.",
      },
      {
        q: "Is the signature legally valid?",
        a: "The client signs with full name, tax ID and an emailed 6-digit code; the system stores timestamp, IP and the document SHA-256 hash with a verifiable Ed25519 seal. It is an advanced electronic signature (Brazilian Law 14.063/2020) valid between consenting parties. Where a certificate is required, an externally signed PDF can be attached.",
      },
      {
        q: "Can all data be exported?",
        a: "Yes. Full JSON export, CSV proposals export, consistent SQLite backup and permanent account deletion are built in.",
      },
      {
        q: "Does it work on mobile?",
        a: "Yes, and it installs as a PWA. Reviewing exceptions, sending reminders and checking charges work on small screens; full editing is best on a laptop.",
      },
      {
        q: "Are there paid plans?",
        a: "This release is for personal use and demonstration, with no paid tiers or recurring billing.",
      },
    ],
    finalTitle: "Next proposal ready in minutes.",
    finalP: "Create an account, pick the Website project template and send the first link with an A4 preview.",
    made: "Edson Cantuaria",
    imgNote: "Real Edrin screenshots using fictional sample data.",
  },
};
