import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getLocale, getTheme } from "@/lib/locale";
import { tr } from "@/lib/i18n";
import { RegisterSW } from "@/components/RegisterSW";

export async function generateMetadata(): Promise<Metadata> {
  const t = tr(await getLocale());
  return {
    metadataBase: new URL(process.env.BRIO_BASE_URL || "http://localhost:3000"),
    title: { default: `${t.appName}: ${t.tagline}`, template: `%s · ${t.appName}` },
    description: t.tagline,
    applicationName: "Edrin",
    manifest: "/manifest.webmanifest",
    icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon-32.png", sizes: "32x32", type: "image/png" }], apple: "/apple-touch-icon.png" },
    openGraph: { title: `${t.appName}: ${t.tagline}`, description: t.tagline, images: ["/og.png"], type: "website" },
    twitter: { card: "summary_large_image", images: ["/og.png"] },
  };
}

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#14110D" }, { media: "(prefers-color-scheme: dark)", color: "#0C0A07" }],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const theme = await getTheme();
  const t = tr(locale);
  return (
    <html lang={locale} data-theme={theme === "auto" ? undefined : theme}>
      <head>
        <link rel="preload" href="/fonts/hanken-grotesk-latin-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/hanken-grotesk-latin-800-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <a className="skip" href="#main">{t.skip}</a>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
