import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { inspectReport } from "./custombot-quality.mjs";

const workflow = parse(readFileSync(new URL("../.github/workflows/custombot-quality.yml", import.meta.url), "utf8"));

describe("Windows regression check", () => {
  it("runs on every PR and queued merge without write permissions or persisted credentials", () => {
    expect(workflow.on).toMatchObject({ pull_request: null, merge_group: null, push: { branches: ["main"] } });
    expect(workflow.permissions).toEqual({ contents: "read" });
    const job = workflow.jobs.regressions;
    expect(job["runs-on"]).toMatch(/^windows-/);
    expect(job.steps[0].with["persist-credentials"]).toBe(false);
    for (const step of job.steps) {
      if (step.uses) expect(step.uses).toMatch(/@[a-f0-9]{40}$/);
      expect(step["continue-on-error"]).toBeUndefined();
    }
    expect(job.steps.map(step => step.run)).toContain("node scripts/custombot-quality.mjs");
    expect(job.steps.map(step => step.run)).toContain("node --test scripts/windows-release.node-test.mjs");
    const upload = job.steps.find(step => step.uses?.startsWith("actions/upload-artifact@"));
    expect(upload.if).toContain("!cancelled()");
    expect(upload.with.path).toBe("${{ runner.temp }}/custombot-quality-*/");
  });

  it("rejects missing, skipped and renamed checks even if another case passes", () => {
    const required = { "sample.ts": ["mandatory"] };
    const evaluate = (tests, filtered = false) => inspectReport({
      testResults: [{ name: "sample.ts", status: "passed", assertionResults: tests }],
    }, required, filtered)[0].ok;
    const passed = { title: "mandatory", status: "passed" };
    const other = { title: "other", status: "passed" };
    const skipped = { title: "mandatory", status: "pending" };
    expect(inspectReport({ testResults: [] }, required, false)[0].ok).toBe(false);
    expect(evaluate([other, skipped], true)).toBe(false);
    expect(evaluate([other])).toBe(false);
    expect(evaluate([passed, { ...other, status: "pending" }])).toBe(false);
    expect(evaluate([passed, { ...other, status: "pending" }], true)).toBe(true);
    expect(evaluate([passed, { ...other, status: "failed" }], true)).toBe(false);
    expect(evaluate([passed])).toBe(true);
    expect(evaluate([skipped, { ...passed, title: "other mandatory path" }], true)).toBe(false);
    expect(evaluate([passed, skipped], true)).toBe(false);
    expect(evaluate([{ ...passed, fullName: "another suite mandatory" }], true)).toBe(false);
    expect(evaluate([passed, passed], true)).toBe(false);
  });
});
