<a id="readme-top"></a>

<div align="center">

<picture><source media="(prefers-color-scheme: dark)" srcset="./design/logo/logo-dark.svg"><img src="./design/logo/logo.svg" alt="Logo de Edrin" width="160"></picture>

# Edrin

<p align="center">
  <b>Propuestas comerciales: escribe, envía por enlace o PDF A4, da seguimiento, cierra.</b><br />
  Para quien cobra por proyecto y quiere saber cuándo abrieron la propuesta, qué vence y qué se cerró.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-14110D.svg" alt="Licencia: MIT"></a>
</p>

<p align="center">
  <a href="#inicio-rápido">Inicio rápido</a> · <a href="#qué-es">Qué es</a> · <a href="#instalación">Instalación</a> · <a href="#cómo-probar">Pruebas</a> · <a href="LICENSE">Licencia</a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <b>Español</b>
</p>

</div>

> [!IMPORTANT]
> Versión 0.3.1, instancia única (un dueño por espacio), lista para usar en producción en tu propio servidor. Las propuestas usan firma electrónica avanzada (Ley brasileña 14.063/2020) con adjunto opcional de PDF firmado en gov.br/ICP-Brasil, y cobro por boleto vinculado a las cuotas (manual o vía Asaas). Define `BRIO_SMTP_URL` para que los correos lleguen a las personas; sin eso van a un archivo de registro. Ver [docs/runbook.md](docs/runbook.md).

<div align="center">
  <img src="./docs/screenshots/hoje.jpg" alt="Pantalla Hoy de Edrin: propuestas esperando respuesta, lo que requiere atención y actividad reciente" width="760">
</div>

## Qué es

Edrin es un sistema de propuestas, no un formulario que imprime un PDF. Escribes la propuesta a partir de una plantilla, eliges al cliente, traes ítems del catálogo, y el total, el descuento, el impuesto y las cuotas se calculan solos. La vista previa junto al formulario es el PDF real (inglés o portugués, dos paletas).

¿Aún no tienes cuenta? Abre `/demo` ("Generar PDF sin cuenta" en la landing): completa emisor, cliente, alcance, ítems, validez, cuotas (la mitad por adelantado si quieres) y condiciones, mira la vista previa A4 real y descarga el PDF en portugués o inglés, paleta papel o tinta, con tu logo en la portada. Nada sale del navegador; las últimas propuestas de la sesión quedan listadas en la página, y el propio PDF avisa que es una demostración, no un contrato firmado.

Envías un enlace. El cliente lee, comenta, acepta o rechaza sin crear cuenta. La versión enviada se bloquea; editarla abre la versión 2 y el enlace anterior lo indica. La pantalla "Hoy" muestra cuánto espera respuesta y qué requiere atención, cada ítem con un mensaje sugerido para copiar.

Tecnología: Next.js 16 (App Router, TypeScript), SQLite mediante `node:sqlite`, `@react-pdf/renderer` en el navegador. La IA es opcional y viene apagada por defecto.

## Capturas

| Editor de propuestas con la vista previa real del PDF A4 | Lista de propuestas con filtro por estado |
| --- | --- |
| ![Editor de Edrin: formulario de ítems a la izquierda y la vista previa del PDF A4 a la derecha](./docs/screenshots/editor.jpg) | ![Lista de propuestas de Edrin filtrada por estado](./docs/screenshots/propostas.jpg) |

| Enlace del cliente, sin necesidad de cuenta | Pantalla Hoy |
| --- | --- |
| ![Enlace de la propuesta que el cliente abre sin cuenta](./docs/screenshots/link.jpg) | ![Pantalla Hoy de Edrin con importes esperando respuesta](./docs/screenshots/hoje.jpg) |

| Demostración pública en /demo: formulario y vista previa A4 real, sin cuenta | De la landing al PDF descargado, en cuatro cuadros |
| --- | --- |
| ![Generador público de demostración con el ejemplo ficticio Ateliê Horizonte y la vista previa A4](./docs/screenshots/demo.jpg) | ![Animación de la landing, del formulario de la demostración, de la vista previa A4 y de la lista de la sesión tras descargar](./docs/preview.gif) |

## Qué no es

- Borrador con IA (opcional): describe la propuesta y recibe un borrador editable; primero el modelo gratuito de OpenRouter, DeepSeek como respaldo económico. Tu texto va al proveedor, así que no incluyas secretos del cliente.
- Autenticador (TOTP) opcional para enviar y firmar, con códigos de recuperación.
- gov.br / ICP-Brasil opcional: firma el PDF fuera y adjúntalo; Edrin comprueba el documento y la integridad de la firma y muestra al firmante (el validador del ITI comprueba la cadena del certificado).
- Firma electrónica: el emisor firma al enviar (contraseña de la cuenta), el cliente firma con nombre, CPF/CNPJ y un código de 6 dígitos por correo electrónico; registro con sello Ed25519 y página pública de verificación. Sin ICP-Brasil y sin sello de tiempo de terceros. No es asesoría jurídica: pide a un abogado que revise las plantillas de cláusulas.
- Cobro por boleto vinculado a las cuotas: cada cuota aceptada se convierte en un cargo (`abierto`, `pagado`, `vencido`, `cancelado`) en modo manual (línea digitável de 47/48 dígitos con validación de dígito verificador, extracción de banco/vencimiento, adjunto en PDF y liquidación manual) o en modo automático mediante `BoletoProvider` (controlador inicial de Asaas con sandbox, webhook autenticado y "Comprobar ahora"). Pix, tarjetas de crédito y emisión de factura fiscal quedan fuera de alcance.
- No envía correos masivos: los correos de propuestas, recordatorios y alertas de eventos se envían uno a uno mediante el SMTP configurado (`BRIO_SMTP_URL`).
- No es multiusuario: un dueño por espacio (el esquema ya incluye `workspace_id`).
- No escala horizontalmente: el límite de tasa y el proceso de vencimiento viven en memoria.

## Inicio rápido

Node 22.13 o más nuevo.

```sh
git clone https://github.com/edsoncantuaria/proposta-pdf
cd proposta-pdf
npm ci
npm run dev        # http://localhost:3000
```

Para solo generar un PDF, abre http://localhost:3000/demo — sin cuenta, con ejemplo ficticio incluido. Para enviar propuestas, crea una cuenta en la landing, elige la plantilla "Projeto de site", selecciona un cliente y pulsa "Enviar proposta".

Personalización: tu logo (pantalla Cuenta, o directamente en el formulario de la demostración) aparece en la portada del PDF y en el enlace del cliente; el texto de las condiciones y las plantillas de cláusulas se editan por propuesta en el editor y se guardan en plantillas para reutilizar. Para una demostración con datos, en otra terminal: `npm run seed` (datos de ejemplo opcionales, cuenta `demo@edrin.test`, contraseña en `scripts/seed.mjs`).

## Instalación

Producción ejecuta el servidor standalone.

```sh
npm ci
npm run build
BRIO_SECRET="una-frase-larga-y-aleatoria" BRIO_BASE_URL="https://tu.dominio" npm start
```

O con Docker: `docker build -t edrin .` y `docker run -p 3000:3000 -v edrin-data:/data -e BRIO_SECRET=... -e BRIO_BASE_URL=... edrin`. Las variables están listadas en `.env.example`. `BRIO_SECRET` es obligatorio en producción; usa `https` en `BRIO_BASE_URL` para que la cookie de sesión sea `Secure`.

Nota de compatibilidad: las variables de entorno conservan el prefijo `BRIO_`, el archivo de base de datos predeterminado sigue siendo `brio.db` y la cookie de sesión sigue siendo `brio_session`, así que las instalaciones existentes siguen funcionando tras el cambio de nombre. Los archivos `brio-export` anteriores todavía se pueden importar.

## Cómo probar

```sh
npm run check      # glosario, tokens de diseño, lint, tipos, pruebas unitarias y de integración
npm run build
npx playwright test  # 18 pruebas de extremo a extremo, axe, regresión visual a 1440 y 390 (necesita Google Chrome)
```

Los mismos comandos se ejecutan en `.github/workflows/ci.yml`. Las imágenes de referencia de la regresión visual en `tests/e2e/__screenshots__` se generaron en una máquina Linux; otro sistema operativo puede renderizar las fuentes de otra manera y necesitar `--update-snapshots`.

## Decisiones

Las contrapartidas (SQLite, PDF en el navegador, aceptación simple, límites en memoria) están en [docs/decisoes.md](docs/decisoes.md), la estructura en [docs/arquitetura.md](docs/arquitetura.md), el alcance del producto en [docs/produto.md](docs/produto.md) y los resultados en [docs/relatorio.md](docs/relatorio.md).

| Ruta | Responsable de |
| --- | --- |
| `src/app/` | páginas, rutas de API, manifest |
| `src/lib/service/` | reglas de negocio (propuestas, cuentas, biblioteca, datos) |
| `src/lib/pdf/` | el documento PDF, compartido por la vista previa, la descarga y las pruebas |
| `design/` | tokens y logo, la fuente del CSS generado |
| `tests/` | pruebas unitarias, de integración y de extremo a extremo |
| `docs/screenshots/` | capturas reales usadas en este README |

## i18n

Interfaz y PDF en portugués (predeterminado) e inglés. El idioma viene de la cuenta, luego de la cookie `edrin_lang`, luego del navegador. La landing tiene un selector.

## Preguntas frecuentes

**¿El cliente necesita una cuenta?** No. El enlace tiene un token de 128 bits, una fecha de vencimiento y se puede revocar.

**¿La firma tiene validez jurídica?** Es una firma electrónica avanzada (Ley 14.063/2020; MP 2.200-2/2001, art. 10, § 2): las partes aceptan el método en una cláusula impresa en el PDF. Guarda nombre, identificación fiscal, correo electrónico, IP, hora del servidor, SHA-256 del documento y un sello Ed25519, comprobable en `/verificar`. No es ICP-Brasil y la hora es la del reloj del servidor. Usa un certificado donde sea exigido y pide revisión a un abogado.

**¿Es posible exportar los datos?** Sí: exportación en JSON, CSV, copia de seguridad de la base de datos y eliminación de la cuenta en la pantalla Cuenta.

## Solución de problemas

- **Nadie recibe el correo de recuperación.** Es lo esperado: los mensajes van a `data/outbox.log` (`BRIO_OUTBOX`).
- **Las fechas aparecen con horas de diferencia.** La zona horaria de visualización es `America/Sao_Paulo`; define `NEXT_PUBLIC_BRIO_TZ` al compilar para cambiarla.
- **`ExperimentalWarning: SQLite`.** `node:sqlite` sigue marcado como experimental en Node 22 y 24.

## Hoja de ruta

- [x] Cuentas, clientes, catálogo, plantillas, versiones, historial, estados
- [x] Vista previa A4 en vivo, PDF en PT y EN, dos paletas
- [x] Enlace del cliente: ver, comentar, aceptar, rechazar, vencimiento
- [x] Exportar, importar, copia de seguridad, eliminar cuenta, PWA
- [ ] Controlador SMTP y resumen semanal por correo electrónico
- [ ] Ítems opcionales que el cliente activa y desactiva, con el total recalculándose
- [ ] Equipos y roles
- [ ] Medición de memoria en un contenedor de 192 MB

## Contribuir

Las issues y las correcciones pequeñas son bienvenidas. Para un cambio grande, abre una issue primero.

## Licencia

MIT. Ver [LICENSE](LICENSE). Lexend y Albert Sans están bajo la SIL OFL (vía @fontsource-variable). Icons: IBM Carbon, Apache-2.0 ([license](public/licenses/carbon-Apache-2.0.txt)).

## Privacidad

Todo queda en tu archivo SQLite. El producto no hace solicitudes externas. La IP del cliente se guarda solo como HMAC; la huella digital del documento y el nombre aceptado se guardan junto con la aceptación.

---

<div align="center">

Creado por <a href="https://github.com/edsoncantuaria">@edsoncantuaria</a> · <a href="https://edsondev.com.br">edsondev.com.br</a>

</div>
