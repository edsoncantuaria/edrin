import { cookies } from "next/headers";
import { getSession } from "./http";
import { isLocale, type Locale } from "./types";

export const LANG_COOKIE = "edrin_lang";
export const THEME_COOKIE = "edrin_theme";
/** Cookies do tempo do Brio: lidos só enquanto o novo não existe, para não perder a preferência. */
const LEGACY_LANG_COOKIE = "brio_lang";
const LEGACY_THEME_COOKIE = "brio_theme";

async function preference(name: string, legacy: string): Promise<string | undefined> {
  const jar = await cookies();
  return (jar.get(name) ?? jar.get(legacy))?.value;
}

/** Idioma da interface: escolha salva na conta > cookie > inglês. */
export async function getLocale(): Promise<Locale> {
  const s = await getSession();
  if (s) return s.locale;
  const c = await preference(LANG_COOKIE, LEGACY_LANG_COOKIE);
  return isLocale(c) ? c : "en";
}

export async function getTheme(): Promise<"auto" | "light" | "dark"> {
  const v = await preference(THEME_COOKIE, LEGACY_THEME_COOKIE);
  return v === "light" || v === "dark" ? v : "auto";
}
