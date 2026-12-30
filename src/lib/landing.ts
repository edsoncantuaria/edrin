import type { Locale } from "./types";

type Shot = { alt: string; caption: string };
export type Copy = {
  metaTitle: string;
  metaDescription: string;
  nav: { sections: string; how: string; screens: string; faq: string };
  title: string;
  lead: string;
  cta: string;
  open: string;
  ctaDemo: string;
  note: string;
  demo: {
    label: string;
    tabs: [string, string, string, string];
    states: [string, string, string, string];
    client: string;
    items: string;
    discount: string;
    tax: string;
    installments: string;
    issuer: string;
    sample: string;
    subtotal: string;
    total: string;
    copy: string;
    caption: string;
    proposal: string;
    unit: string;
    catalog: [string, string, string];
    linkNote: string;
    signNote: string;
    installment: (n: number, of: number) => string;
    due: (days: number) => string;
    each: (n: number, value: string) => string;
  };
  how: string;
  steps: [{ h: string; p: string }, { h: string; p: string }, { h: string; p: string }, { h: string; p: string }];
  screens: string;
  shots: { editor: Shot; hoje: Shot; propostas: Shot };
  imgNote: string;
  forTitle: string;
  forP: string[];
  notTitle: string;
  notItems: string[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  finalTitle: string;
  finalP: string;
  made: string;
};

export const landing: Record<Locale, Copy> = {
  "pt-BR": {
    metaTitle: "Edrin — Propostas comerciais e assinatura eletrônica",
    metaDescription: "Crie propostas comerciais, envie links protegidos ao cliente, colete assinaturas e acompanhe parcelas.",
    nav: { sections: "Seções", how: "Como funciona", screens: "Telas", faq: "Perguntas" },
    title: "Propostas comerciais assinadas e prontas para cobrar.",
    lead: "Monte a proposta com modelos e catálogo, envie um link protegido e transforme o aceite em parcelas no boleto.",
    cta: "Criar conta",
    open: "Abrir app",
    ctaDemo: "Ver demonstração",
    note: "Sem cartão. Exportação dos dados a qualquer hora.",
    demo: {
      label: "Exemplo interativo de proposta",
      tabs: ["Montar", "Link do cliente", "Assinatura", "Parcelas"],
      states: ["Rascunho", "Enviada", "Assinada", "Parcelas emitidas"],
      client: "Cliente",
      items: "Itens",
      discount: "Desconto",
      tax: "Imposto",
      installments: "Parcelas",
      issuer: "Emissor de exemplo",
      sample: "Estúdio Horizonte",
      subtotal: "Subtotal",
      total: "Total",
      copy: "Via do cliente",
      caption: "Exemplo ilustrativo · cálculo real",
      proposal: "Redesenho do site institucional",
      unit: "projeto",
      catalog: ["Arquitetura e protótipo", "Desenvolvimento completo", "Otimização para buscas"],
      linkNote: "A versão enviada fica travada. O cliente confirma a identidade por código no e-mail, sem criar conta.",
      signNote: "Nome, CPF ou CNPJ e um código próprio de assinatura, com selo verificável.",
      installment: (n, of) => `Parcela ${n}/${of}`,
      due: (d) => `vence em ${d} dias`,
      each: (n, v) => `${n}× de ${v}`,
    },
    how: "Como funciona",
    steps: [
      { h: "Proposta", p: "Modelo, catálogo, desconto, imposto e parcelas calculados sobre a prévia em A4." },
      { h: "Link protegido", p: "O cliente confirma a identidade por código no e-mail antes de ver o conteúdo." },
      { h: "Assinatura", p: "Aceite eletrônico com documento, data, hora e selo de verificação." },
      { h: "Boleto", p: "Cada parcela vira uma cobrança acompanhada até o pagamento." },
    ],
    screens: "Telas",
    shots: {
      editor: { alt: "Editor de proposta com seções, folha A4 e inspetor de valores", caption: "Editor: seções, folha A4 e valores lado a lado." },
      hoje: { alt: "Tela Hoje com pendências e valores aguardando resposta", caption: "Hoje: o que pede decisão." },
      propostas: { alt: "Lista de propostas com busca e filtro por estado", caption: "Propostas: busca e estado de cada uma." },
    },
    imgNote: "Capturas do próprio produto com dados fictícios de exemplo.",
    forTitle: "Para quem cobra por projeto",
    forP: [
      "Profissionais de design, desenvolvimento, fotografia, redação e consultoria que fecham projetos e precisam sair de documentos soltos sem rastreio.",
      "Histórico de versões, preços do catálogo, aceite registrado e parcelas em boleto ficam no mesmo espaço.",
    ],
    notTitle: "Para quem não é",
    notItems: [
      "Quem precisa de emissão de certificado ICP-Brasil. É possível anexar um PDF assinado no gov.br.",
      "Quem precisa de Pix, cartão de crédito ou nota fiscal. A cobrança é por boleto.",
      "Quem procura disparo de e-mail em massa.",
    ],
    faqTitle: "Perguntas",
    faq: [
      { q: "O cliente precisa criar conta?", a: "Não. O link pede um código enviado ao e-mail do cliente e então abre a proposta para leitura, comentário, aceite ou recusa." },
      { q: "A assinatura tem validade jurídica?", a: "O cliente assina com nome, CPF ou CNPJ e um código enviado ao e-mail; ficam registrados data, hora, IP e o hash SHA-256 do documento, com selo Ed25519 verificável. É uma assinatura eletrônica avançada (Lei 14.063/2020), válida entre partes que concordam com o método. Quando a lei exigir certificado ICP-Brasil, anexe o PDF assinado no gov.br." },
      { q: "É possível exportar os dados?", a: "Sim: exportação completa em JSON, propostas em CSV, backup do banco e exclusão definitiva da conta." },
      { q: "Funciona no celular?", a: "Sim, com instalação como aplicativo. A edição completa rende melhor em tela larga." },
      { q: "Existe plano pago?", a: "Não há planos pagos nem cobrança recorrente nesta versão." },
    ],
    finalTitle: "A próxima proposta começa aqui.",
    finalP: "Crie a conta, escolha um modelo e envie o primeiro link.",
    made: "Edson Cantuaria",
  },
  en: {
    metaTitle: "Edrin — Commercial proposals and e-signatures",
    metaDescription: "Create commercial proposals, send protected client links, collect signatures and track installments.",
    nav: { sections: "Sections", how: "How it works", screens: "Screens", faq: "Questions" },
    title: "Commercial proposals, signed and ready to bill.",
    lead: "Build the proposal from templates and catalog items, send a protected link and turn acceptance into boleto installments.",
    cta: "Create account",
    open: "Open app",
    ctaDemo: "See the demo",
    note: "No card required. Data export at any time.",
    demo: {
      label: "Interactive proposal example",
      tabs: ["Build", "Client link", "Signature", "Installments"],
      states: ["Draft", "Sent", "Signed", "Installments issued"],
      client: "Client",
      items: "Items",
      discount: "Discount",
      tax: "Tax",
      installments: "Installments",
      issuer: "Sample issuer",
      sample: "Harbor Studio",
      subtotal: "Subtotal",
      total: "Total",
      copy: "Client copy",
      caption: "Illustrative example · real calculation",
      proposal: "Website redesign and CMS",
      unit: "project",
      catalog: ["Architecture and prototype", "Full web build", "Search optimization"],
      linkNote: "The sent version is locked. The client confirms identity with an emailed code, no account needed.",
      signNote: "Full name, tax ID and a separate signing code, with a verifiable seal.",
      installment: (n, of) => `Installment ${n}/${of}`,
      due: (d) => `due in ${d} days`,
      each: (n, v) => `${n}× ${v}`,
    },
    how: "How it works",
    steps: [
      { h: "Proposal", p: "Template, catalog, discount, tax and installments calculated beside the A4 preview." },
      { h: "Protected link", p: "The client confirms identity with an emailed code before seeing the content." },
      { h: "Signature", p: "Electronic acceptance with tax ID, date, time and a verification seal." },
      { h: "Boleto", p: "Each installment becomes a charge tracked until payment." },
    ],
    screens: "Screens",
    shots: {
      editor: { alt: "Proposal editor with sections, A4 sheet and values inspector", caption: "Editor: sections, A4 sheet and values side by side." },
      hoje: { alt: "Today screen with pending items and totals awaiting an answer", caption: "Today: what needs a decision." },
      propostas: { alt: "Proposal list with search and status filter", caption: "Proposals: search and the status of each one." },
    },
    imgNote: "Product screenshots with fictional sample data.",
    forTitle: "For project-based work",
    forP: [
      "Designers, developers, photographers, writers and consultants who close projects and want to replace loose files with tracked proposals.",
      "Version history, catalog pricing, recorded acceptance and boleto installments stay in one workspace.",
    ],
    notTitle: "Who it is not for",
    notItems: [
      "Anyone who needs ICP-Brasil certificate issuance. An externally signed PDF can be attached.",
      "Anyone who needs Pix, credit cards or tax invoices. Billing is by boleto.",
      "Anyone looking for bulk email campaigns.",
    ],
    faqTitle: "Questions",
    faq: [
      { q: "Does the client need an account?", a: "No. The link asks for a code sent to the client email and then opens the proposal to read, comment, accept or decline." },
      { q: "Is the signature legally valid?", a: "The client signs with full name, tax ID and an emailed code; date, time, IP and the document SHA-256 hash are stored with a verifiable Ed25519 seal. It is an advanced electronic signature (Brazilian Law 14.063/2020), valid between parties who agree to the method. Where a certificate is required, attach an externally signed PDF." },
      { q: "Can the data be exported?", a: "Yes: full JSON export, proposals in CSV, database backup and permanent account deletion." },
      { q: "Does it work on a phone?", a: "Yes, and it installs as an app. Full editing is easier on a wide screen." },
      { q: "Are there paid plans?", a: "This release has no paid plans and no recurring billing." },
    ],
    finalTitle: "The next proposal starts here.",
    finalP: "Create an account, pick a template and send the first link.",
    made: "Edson Cantuaria",
  },
  es: {
    metaTitle: "Edrin — Propuestas comerciales y firma electrónica",
    metaDescription: "Crea propuestas comerciales, envía enlaces protegidos al cliente, recoge firmas y sigue las cuotas.",
    nav: { sections: "Secciones", how: "Cómo funciona", screens: "Pantallas", faq: "Preguntas" },
    title: "Propuestas comerciales firmadas y listas para cobrar.",
    lead: "Arma la propuesta con plantillas y catálogo, envía un enlace protegido y convierte la aceptación en cuotas por boleto.",
    cta: "Crear cuenta",
    open: "Abrir app",
    ctaDemo: "Ver demostración",
    note: "Sin tarjeta. Exportación de datos en cualquier momento.",
    demo: {
      label: "Ejemplo interactivo de propuesta",
      tabs: ["Armar", "Enlace del cliente", "Firma", "Cuotas"],
      states: ["Borrador", "Enviada", "Firmada", "Cuotas emitidas"],
      client: "Cliente",
      items: "Ítems",
      discount: "Descuento",
      tax: "Impuesto",
      installments: "Cuotas",
      issuer: "Emisor de ejemplo",
      sample: "Estudio Puerto",
      subtotal: "Subtotal",
      total: "Total",
      copy: "Copia del cliente",
      caption: "Ejemplo ilustrativo · cálculo real",
      proposal: "Rediseño del sitio institucional",
      unit: "proyecto",
      catalog: ["Arquitectura y prototipo", "Desarrollo completo", "Optimización para buscadores"],
      linkNote: "La versión enviada queda bloqueada. El cliente confirma su identidad con un código por correo, sin crear cuenta.",
      signNote: "Nombre, CPF o CNPJ y un código propio de firma, con sello verificable.",
      installment: (n, of) => `Cuota ${n}/${of}`,
      due: (d) => `vence en ${d} días`,
      each: (n, v) => `${n}× de ${v}`,
    },
    how: "Cómo funciona",
    steps: [
      { h: "Propuesta", p: "Plantilla, catálogo, descuento, impuesto y cuotas calculados junto a la vista A4." },
      { h: "Enlace protegido", p: "El cliente confirma su identidad con un código por correo antes de ver el contenido." },
      { h: "Firma", p: "Aceptación electrónica con documento, fecha, hora y sello de verificación." },
      { h: "Boleto", p: "Cada cuota se convierte en un cobro seguido hasta el pago." },
    ],
    screens: "Pantallas",
    shots: {
      editor: { alt: "Editor de propuesta con secciones, hoja A4 e inspector de valores", caption: "Editor: secciones, hoja A4 y valores lado a lado." },
      hoje: { alt: "Pantalla Hoy con pendientes e importes a la espera de respuesta", caption: "Hoy: lo que pide una decisión." },
      propostas: { alt: "Lista de propuestas con búsqueda y filtro por estado", caption: "Propuestas: búsqueda y estado de cada una." },
    },
    imgNote: "Capturas del producto con datos ficticios de ejemplo.",
    forTitle: "Para quien cobra por proyecto",
    forP: [
      "Profesionales de diseño, desarrollo, fotografía, redacción y consultoría que cierran proyectos y quieren dejar los documentos sueltos sin seguimiento.",
      "Historial de versiones, precios del catálogo, aceptación registrada y cuotas por boleto quedan en el mismo espacio.",
    ],
    notTitle: "Para quien no es",
    notItems: [
      "Quien necesita emisión de certificados ICP-Brasil. Se puede adjuntar un PDF firmado por fuera.",
      "Quien necesita Pix, tarjeta de crédito o factura fiscal. El cobro es por boleto.",
      "Quien busca envíos masivos de correo.",
    ],
    faqTitle: "Preguntas",
    faq: [
      { q: "¿El cliente necesita crear una cuenta?", a: "No. El enlace pide un código enviado al correo del cliente y luego abre la propuesta para leer, comentar, aceptar o rechazar." },
      { q: "¿La firma tiene validez legal?", a: "El cliente firma con nombre, CPF o CNPJ y un código enviado al correo; quedan registrados fecha, hora, IP y el hash SHA-256 del documento, con sello Ed25519 verificable. Es una firma electrónica avanzada (Ley brasileña 14.063/2020), válida entre partes que aceptan el método. Cuando se exija certificado, adjunta un PDF firmado por fuera." },
      { q: "¿Se pueden exportar los datos?", a: "Sí: exportación completa en JSON, propuestas en CSV, copia de la base de datos y eliminación definitiva de la cuenta." },
      { q: "¿Funciona en el teléfono?", a: "Sí, y se instala como aplicación. La edición completa es más cómoda en pantalla ancha." },
      { q: "¿Hay planes de pago?", a: "Esta versión no tiene planes de pago ni cobros recurrentes." },
    ],
    finalTitle: "La próxima propuesta empieza aquí.",
    finalP: "Crea la cuenta, elige una plantilla y envía el primer enlace.",
    made: "Edson Cantuaria",
  },
};
