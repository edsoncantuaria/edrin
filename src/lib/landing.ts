import type { Locale } from "./types";

type Copy = {
  kicker: string; marks: { k: string; v: string }[];
  title: string; lead: string; cta: string; ctaSecondary: string; ctaDemo: string; note: string; open: string;
  how: string; steps: { h: string; p: string; img: string; alt: string; w: number; h2: number }[];
  forTitle: string; forP: string[];
  notTitle: string; notItems: string[];
  faqTitle: string; faq: { q: string; a: string }[];
  finalTitle: string; finalP: string; made: string; imgNote: string;
};

export const landing: Record<Locale, Copy> = {
  "pt-BR": {
    kicker: "Propostas comerciais em PDF",
    marks: [
      { k: "Versão", v: "A versão enviada trava. Mudar algo abre a versão 2." },
      { k: "Link", v: "O cliente lê, comenta e aceita sem criar conta." },
      { k: "Aceite", v: "Guarda nome, data, hora e a identificação do documento." },
    ],
    title: "Proposta [[bem feita]], do envio ao aceite.",
    lead: "Você escreve. O Edrin calcula, gera o PDF, manda o link, avisa quando abriram e lembra de cobrar resposta.",
    cta: "Criar primeira proposta", ctaSecondary: "Ver como funciona", ctaDemo: "Gerar PDF sem conta", note: "Sem cartão. Seus dados saem quando você quiser.", open: "Abrir o Edrin",
    how: "Como funciona",
    steps: [
      { h: "Escreve.", p: "Parta de um modelo, escolha o cliente, puxe itens do catálogo. Desconto, imposto e parcelas se calculam sozinhos, e o PDF ao lado é o mesmo que o cliente recebe, em português ou inglês.", img: "/landing/editor.jpg", alt: "Editor do Edrin: formulário de itens à esquerda e a prévia do PDF A4 à direita", w: 1028, h2: 700 },
      { h: "Envia.", p: "Copie o link e mande por WhatsApp ou e-mail. A versão enviada trava: mudar algo abre a versão 2, e o link antigo avisa o cliente.", img: "/landing/link.jpg", alt: "Página da proposta no celular, com total, itens e o botão de aceitar", w: 780, h2: 1560 },
      { h: "Acompanha.", p: "A tela Hoje mostra quanto espera resposta e o que pede atenção: vista há dias sem resposta, vence amanhã. Cada item já traz a mensagem sugerida para copiar.", img: "/landing/hoje.jpg", alt: "Tela Hoje com o valor esperando resposta e a lista de propostas que pedem atenção", w: 1000, h2: 640 },
      { h: "Fecha.", p: "O cliente lê, comenta e aceita no próprio link, sem criar conta. O aceite guarda nome, data, hora e a identificação do documento, e o PDF aceito leva essa marca.", img: "/landing/propostas.jpg", alt: "Lista de propostas com status: rascunho, enviada, vista, aceita, recusada e expirada", w: 1000, h2: 640 },
    ],
    forTitle: "Para quem cobra por projeto",
    forP: ["Designer, desenvolvedora, fotógrafo, redator, consultor: quem fecha de 2 a 6 projetos por mês e hoje monta a proposta em um documento solto, exporta o PDF e fica sem saber se abriram.", "O Edrin guarda o histórico de cada proposta, lembra o que vence e deixa o preço de cada item num só lugar."],
    notTitle: "O que o Edrin não faz, de propósito",
    notItems: ["Assinatura com certificado digital (ICP-Brasil). A assinatura é eletrônica avançada (com anexo opcional de PDF assinado no gov.br).", "Pix, cartão de crédito ou emissão de nota fiscal (cobrança por boleto das parcelas está incluída).", "Disparo de e-mail em massa.", "IA obrigatória: o rascunho por IA é opcional e o sistema funciona inteiro sem ela."],
    faqTitle: "Perguntas",
    faq: [
      { q: "O cliente precisa criar conta?", a: "Não. Ele abre o link, lê, comenta, aceita ou recusa. O link tem validade e você pode revogá-lo." },
      { q: "A assinatura tem validade jurídica?", a: "O cliente assina com nome, CPF ou CNPJ e um código enviado ao e-mail dele; o sistema guarda data, hora, IP e a impressão digital (hash) do documento, com selo verificável. É assinatura eletrônica avançada (Lei 14.063/2020) e vale entre as partes que concordam com esse método, como diz a cláusula da proposta. Não usa certificado ICP-Brasil: onde a lei ou o contrato exigir, use um. Revise as cláusulas com um advogado." },
      { q: "Dá para tirar os dados daqui?", a: "Sim. Exporta tudo em JSON, as propostas em CSV, baixa o banco e apaga a conta quando quiser." },
      { q: "Funciona no celular?", a: "Sim, e instala como aplicativo. Conferir status e responder um cliente é pensado para o celular; escrever a proposta rende mais no notebook." },
      { q: "Tem plano pago?", a: "Esta versão é de uso próprio e de demonstração: não há cobrança nem planos." },
    ],
    finalTitle: "Sua próxima proposta, pronta em minutos.", finalP: "Crie a conta, escolha o modelo Projeto de site e envie o primeiro link.", made: "Feito por Edson Cantuaria", imgNote: "Capturas do próprio Edrin, com dados de exemplo.",
  },
  en: {
    kicker: "Commercial proposals in PDF",
    marks: [
      { k: "Version", v: "A sent version locks. Changing anything opens version 2." },
      { k: "Link", v: "The client reads, comments and accepts with no account." },
      { k: "Acceptance", v: "Stores name, date, time and the document fingerprint." },
    ],
    title: "Proposals [[done right]], from send to signed off.",
    lead: "You write. Edrin does the math, builds the PDF, sends the link, tells you when it was opened and nudges you to follow up.",
    cta: "Create first proposal", ctaSecondary: "See how it works", ctaDemo: "Generate a PDF, no account", note: "No card. Your data leaves whenever you want.", open: "Open Edrin",
    how: "How it works",
    steps: [
      { h: "Write.", p: "Start from a template, pick the client, pull items from the catalog. Discount, tax and installments are calculated for you, and the PDF beside the form is the one your client gets, in English or Portuguese.", img: "/landing/en/editor.jpg", alt: "Edrin editor: item form on the left and the A4 PDF preview in English and USD on the right", w: 1028, h2: 700 },
      { h: "Send.", p: "Copy the link and send it by WhatsApp or email. The sent version locks: changing anything opens version 2, and the old link tells the client.", img: "/landing/en/link.jpg", alt: "Proposal page on a phone in English and USD, with total, items and the accept button", w: 780, h2: 1560 },
      { h: "Follow.", p: "The Today screen shows how much is waiting for a reply and what needs attention: viewed days ago with no answer, expires tomorrow. Each item comes with a suggested message to copy.", img: "/landing/en/hoje.jpg", alt: "Today screen in English with the USD amount waiting for a reply and proposals needing attention", w: 1000, h2: 640 },
      { h: "Close.", p: "The client reads, comments and accepts on the link itself, no account. The acceptance stores name, date, time and the document fingerprint, and the accepted PDF carries that mark.", img: "/landing/en/propostas.jpg", alt: "Proposal list in English and USD with statuses: draft, sent, viewed, accepted, declined and expired", w: 1000, h2: 640 },
    ],
    forTitle: "For people who bill by the project",
    forP: ["Designers, developers, photographers, writers, consultants: people who close 2 to 6 projects a month and still build proposals in a loose document, export a PDF and never know if it was opened.", "Edrin keeps each proposal's history, reminds you what expires and keeps every item's price in one place."],
    notTitle: "What Edrin does not do, on purpose",
    notItems: ["Certificate-based (ICP-Brasil) signatures. The signature is an advanced electronic one (with optional gov.br signed PDF attachment).", "Pix, credit cards or tax invoicing (boleto billing for installments is built in).", "Bulk email sending.", "Mandatory AI: the AI draft is optional and the product works fully without it."],
    faqTitle: "Questions",
    faq: [
      { q: "Does the client need an account?", a: "No. They open the link, read, comment, accept or decline. The link expires and you can revoke it." },
      { q: "Is the signature legally valid?", a: "The client signs with name, tax ID (CPF or CNPJ) and a code emailed to them; the system stores date, time, IP and the document fingerprint (hash) with a verifiable seal. It is an advanced electronic signature under Brazilian Law 14.063/2020 and holds between parties who agree to the method, as the proposal clause states. It does not use an ICP-Brasil certificate: use one where the law or contract requires it. Have a lawyer review the clauses." },
      { q: "Is it possible to export the data?", a: "Yes. Export everything as JSON, proposals as CSV, download the database and delete the account whenever you like." },
      { q: "Does it work on a phone?", a: "Yes, and it installs as an app. Checking status and answering a client is built for the phone; writing the proposal is easier on a laptop." },
      { q: "Is there a paid plan?", a: "This version is for personal use and demonstration: no billing and no plans." },
    ],
    finalTitle: "Your next proposal, ready in minutes.", finalP: "Create an account, pick the Website project template and send your first link.", made: "Made by Edson Cantuaria", imgNote: "Screenshots of Edrin itself, with sample data.",
  },
};
