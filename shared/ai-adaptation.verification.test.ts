import { describe, expect, it } from "vitest";
import { verificationVerdict, type AiVerificationRecord } from "./ai-adaptation";

const record = (overrides: Partial<AiVerificationRecord> = {}): AiVerificationRecord => ({
  checkedAt: 1_000,
  model: "model-a",
  ok: true,
  state: "historical",
  ...overrides,
});

describe("verificationVerdict", () => {
  it("has no verdict without a record: no history is unknown, not success", () => {
    expect(verificationVerdict(undefined)).toBeNull();
    expect(verificationVerdict([])).toBeNull();
  });

  it("lets a newer failure win over an older success", () => {
    const verdict = verificationVerdict([
      record({ checkedAt: 2_000, ok: false, reason: "signed_out" }),
      record({ checkedAt: 1_000, ok: true }),
    ]);
    expect(verdict).toEqual({ status: "failed-auth", reason: "signed_out" });
  });

  it("lets a newer success clear an older failure", () => {
    const verdict = verificationVerdict([
      record({ checkedAt: 2_000, ok: true }),
      record({ checkedAt: 1_000, ok: false, reason: "other" }),
    ]);
    expect(verdict).toEqual({ status: "verified" });
  });

  it("never counts a record from another revision or an incomplete check as verified", () => {
    expect(verificationVerdict([record({ state: "changed" })])).toEqual({ status: "unverified" });
    expect(verificationVerdict([record({ state: "unverified" })])).toEqual({ status: "unverified" });
  });

  it("reports an expired success as stale rather than current", () => {
    expect(verificationVerdict([record({ state: "expired" })])).toEqual({ status: "stale" });
  });

  it("keeps a newer failure visible even on a stale fingerprint", () => {
    const verdict = verificationVerdict([record({ state: "expired", ok: false, reason: "timeout" })]);
    expect(verdict).toEqual({ status: "failed", reason: "timeout" });
  });

  it("reports a failure without a reason as a plain failure", () => {
    expect(verificationVerdict([record({ ok: false })])).toEqual({ status: "failed" });
  });
});
