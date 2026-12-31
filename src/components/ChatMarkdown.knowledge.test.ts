import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ChatMarkdown, localFilePath } from "./ChatMarkdown";

const base = "/api/custombot/knowledge/documents/";
const render = (url: string) => renderToStaticMarkup(createElement(ChatMarkdown, { text: "[说明书](" + url + ")" }));

it.each(["doc-1", "doc-1#p=12-30-1234567890abcdef"])("opens a source only inside the reader: %s", path => {
  expect(localFilePath(base + path)).toBeNull();
  const html = render(base + path);
  expect(html).toContain('data-knowledge-citation="doc-1"');
  expect(html).toContain("说明书");
  expect(html).not.toContain('href="/api/');
});

it("displays a bracketed filename without treating it as a math block or consuming the following link", () => {
  const link = "[设计&#91;定稿&#93;.md](" + base + "doc-1#p=12-30-1234567890abcdef)";
  const html = renderToStaticMarkup(createElement(ChatMarkdown, { text: link + "\n\n[旧版](" + base + "doc-1)" }));
  expect(html.match(/data-knowledge-citation=/g)).toHaveLength(2);
  expect(html).toContain("设计[定稿].md");
});

it("keeps invalid source links inert and ordinary files and websites unchanged", () => {
  for (const path of ["../secret.txt", "doc-1%2Fother", "doc-1?url=bad", "doc-1#bad", "doc-1/history"]) {
    expect(localFilePath(base + path)).toBeNull();
    expect(render(base + path)).not.toMatch(/data-knowledge-citation|href=|<button/);
  }
  expect(localFilePath("/project/README.md")).toBe("/project/README.md");
  expect(localFilePath("file:///D:/tests/source.txt")).toBe("D:/tests/source.txt");
  expect(render("https://docs.test" + base + "doc-1")).toContain('href="https://docs.test/');
});
