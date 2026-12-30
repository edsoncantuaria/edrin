import { describe, expect, it } from "vitest";
import { messages } from "@/lib/i18n";
import { messagesMail } from "@/lib/i18n-mail";
import { messagesU } from "@/lib/i18n-ui";
import { messagesX } from "@/lib/i18n-extra";
import { LOCALES } from "@/lib/types";

const shape = (value: unknown, path = ""): string[] =>
  value && typeof value === "object"
    ? Object.entries(value).flatMap(([k, v]) => shape(v, `${path}.${k}`)).sort()
    : [`${path}:${typeof value}`];

describe("paridade de dicionários", () => {
  for (const [name, dict] of Object.entries({ messages, messagesMail, messagesU, messagesX })) {
    it(`${name} tem as mesmas chaves nos três idiomas, sem texto vazio`, () => {
      const base = shape(dict.en);
      for (const locale of LOCALES) {
        expect(shape(dict[locale])).toEqual(base);
        expect(Object.values(dict[locale]).filter((v) => v === "")).toEqual([]);
      }
    });
  }
});
