import { describe, expect, it } from "vitest";
import en from "./en.json";
import zh from "./zh.json";
import tw from "./zh-tw.json";

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe("Chinese catalog completeness", () => {
  it.each([["zh", zh], ["zh-tw", tw]] as const)("%s covers every English key and preserves interpolation", (_language, pack) => {
    expect(Object.keys(pack).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(pack[key].trim(), key).not.toBe("");
      expect(placeholders(pack[key]), key).toEqual(placeholders(en[key]));
      expect(pack[key], key).not.toMatch(/ZXQ\d+XQZ|\[9\d{4}\]/);
    }
  });
  it.each([["zh", zh], ["zh-tw", tw]] as const)("%s translates explanatory sentences instead of copying English", (_language, pack) => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      // Product names, model IDs, commands and protocol identifiers intentionally stay unchanged.
      if (/^[A-Za-z].* [a-z].*[.!?]$/.test(en[key]) && !en[key].includes("`")) {
        expect(pack[key], key).not.toBe(en[key]);
      }
    }
  });
});
