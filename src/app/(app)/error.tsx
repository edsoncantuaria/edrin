"use client";
import { useSyncExternalStore } from "react";
import { tu } from "@/lib/i18n-ui";
import { isLocale } from "@/lib/types";

const none = () => () => {};

export default function LoadError({ reset }: { reset: () => void }) {
  const lang = useSyncExternalStore(none, () => document.documentElement.lang, () => "en");
  const u = tu(isLocale(lang) ? lang : "en");
  return (
    <div className="empty" role="alert">
      <p>{u.loadFailed}</p>
      <button type="button" className="btn btn-primary" onClick={reset}>{u.retry}</button>
    </div>
  );
}
