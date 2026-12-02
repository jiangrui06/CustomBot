import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";

it("all interface catalogs use CustomBot display text while retaining keys and upstream URLs", () => {
  const dir = new URL("./", import.meta.url);
  for (const name of readdirSync(dir).filter(name => /^[a-z]{2}(?:-[a-z]+)?\.json$/.test(name))) {
    const pack = JSON.parse(readFileSync(new URL(name, dir), "utf8")) as Record<string,string>;
    for (const [key, value] of Object.entries(pack)) {
      const prose = value.replace(/https?:\/\/[^\s)<>]+/g, "");
      expect(prose, `${name}: ${key}`).not.toMatch(/\b(?:OpenMausBot|MausBot)\b/);
    }
  }
});
