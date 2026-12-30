import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  finishBundleAccept,
  gateBundleAccept,
} from "@/lib/billing/bundlePricing/server/acceptBundleLead";
import { loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import type { BundleSnapshotMarker } from "@/types/bundlePricing";

// REGRESSION CHECK: a drop-in accept returns an empty student id. A waive is refused.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
  logServerException: vi.fn(),
}));
vi.mock("@/lib/audit/domainAudit", () => ({
  auditFinanceAction: vi.fn(async () => undefined),
}));

const mocks = vi.hoisted(() => ({
  recordSystemAudit: vi.fn(),
  notifyAdminsRegistrationPlacement: vi.fn(),
  notifyRegistrationWelcome: vi.fn(),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit: (...args: unknown[]) => mocks.recordSystemAudit(...args),
}));
vi.mock("@/lib/email/notifyAdminsRegistrationPlacement", () => ({
  notifyAdminsRegistrationPlacement: (...args: unknown[]) => mocks.notifyAdminsRegistrationPlacement(...args),
}));
vi.mock("@/lib/email/registrationIntakeEmails", () => ({
  notifyRegistrationWelcome: (...args: unknown[]) => mocks.notifyRegistrationWelcome(...args),
}));

const marker: BundleSnapshotMarker = {
  kind: "bundle",
  status: "priced",
  year: 2027,
  month: 1,
  lines: [],
  classDate: null,
};

describe("acceptBundleLead", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    mocks.recordSystemAudit.mockReset().mockResolvedValue(undefined);
    mocks.notifyAdminsRegistrationPlacement.mockReset().mockResolvedValue(undefined);
    mocks.notifyRegistrationWelcome.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.useRealTimers());

  async function input(db: ReturnType<typeof bundleDbFixture>, over: Record<string, unknown> = {}) {
    return {
      admin: db.client,
      dict: await getDictionary("en"),
      locale: "en",
      registrationId: "reg",
      actorId: "admin",
      ...over,
    };
  }

  it("refuses a waive and a missing payment", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    const waived = await gateBundleAccept(await input(db, { waiveReason: "staff" }), marker, ["w1"]);
    expect(waived).toMatchObject({ ok: false, code: "bundle_not_available" });
    const unpaid = await gateBundleAccept(await input(db), marker, ["w1"]);
    expect(unpaid).toMatchObject({ ok: false, code: "bundle_payment_required" });
  });

  it("requotes an unquoted marker and refuses a changed paid capture", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    const changed = await gateBundleAccept(
      await input(db, {
        paidCapture: true,
        feePayment: { method: "cash", amount: 30000, paidOn: "2026-12-30" },
      }),
      { ...marker, status: "unquoted" },
      ["w1", "w2"],
    );
    expect(changed).toMatchObject({ ok: false, code: "bundle_quote_changed" });
  });

  it("returns a requote failure and an amount mismatch", async () => {
    const none = bundleDbFixture();
    none.tables.cohort_bundle_price_plans = [];
    const failed = await gateBundleAccept(await input(none), marker, ["w1"]);
    expect(failed.ok).toBe(false);
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    const mismatch = await gateBundleAccept(
      await input(db, {
        paidCapture: true,
        feePayment: { method: "cash", amount: 1, paidOn: "2026-12-30" },
      }),
      marker,
      ["w1"],
    );
    expect(mismatch).toMatchObject({ ok: false, code: "bundle_amount_invalid" });
  });

  it("opens a gate when payment is marked or offered", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.tables.registrations[0].fee_captured = true;
    db.tables.registrations[0].enrollment_fee_paid_method = "transfer";
    db.tables.registrations[0].enrollment_fee_paid_on = "2026-12-30";
    const marked = await gateBundleAccept(await input(db), marker, ["w1"]);
    expect(marked).toMatchObject({ ok: true, gate: { payment: { method: "transfer" } } });

    const offeredDb = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    const offered = await gateBundleAccept(
      await input(offeredDb, {
        paidCapture: true,
        feePayment: { method: "cash", amount: 30000, paidOn: "2026-12-30" },
      }),
      marker,
      ["w1"],
    );
    expect(offered).toMatchObject({ ok: true, gate: { payment: { method: "cash" } } });
  });

  it("captures a drop-in without creating a student", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], {
          kind: "drop_in",
          class_date: "2027-01-11",
          monthly_total: 9000,
          amount_due: 9000,
          lines: [{ sectionId: "w1", sectionName: "W1", amount: 9000, state: "priced" }],
        }),
      ],
    });
    db.tables.registrations[0].fee_captured = true;
    db.tables.registrations[0].enrollment_fee_paid_method = "cash";
    const done = await gateBundleAccept(
      await input(db),
      { ...marker, kind: "drop_in", classDate: "2027-01-11" },
      ["w1"],
    );
    expect(done).toEqual({ ok: true, studentId: "", pendingSectionIds: [] });
  });

  it("returns a drop-in capture failure", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], {
          kind: "drop_in",
          class_date: "2027-01-11",
          monthly_total: 9000,
          amount_due: 9000,
        }),
      ],
    });
    db.tables.registrations[0].fee_captured = true;
    db.rpc.bundle_capture = () => ({ error: { message: "bundle_capture_failed" } });
    const done = await gateBundleAccept(await input(db), { ...marker, kind: "drop_in" }, ["w1"]);
    expect(done).toMatchObject({ ok: false, code: "bundle_capture_failed" });
  });

  it("treats a marked-payment read throw as unmarked", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    const original = db.client.from.bind(db.client);
    let reads = 0;
    db.client.from = ((table: string) => {
      if (table === "registrations") {
        reads += 1;
        if (reads === 1) throw new Error("read");
      }
      return original(table);
    }) as typeof db.client.from;
    const result = await gateBundleAccept(await input(db), marker, ["w1"]);
    expect(result).toMatchObject({ ok: false, code: "bundle_payment_required" });
  });

  it("finishes a capture, skips welcome, and returns already", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    const dict = await getDictionary("en");
    const loaded = await loadBundleQuote(db.client, "reg");
    const finishGate = { quote: loaded!, payment: { method: "cash" as const, paidOn: "2026-12-30" }, actorId: "admin" };
    const first = await finishBundleAccept({
      admin: db.client,
      dict,
      locale: "en",
      gate: finishGate,
      registration: {
        id: "reg",
        first_name: "Ana",
        last_name: "Soto",
        email: "ana@example.com",
        tutor_name: "Tutor",
        tutor_email: "tutor@example.com",
      },
      studentId: "stu",
      isMinor: false,
    });
    expect(first).toEqual({ ok: true, studentId: "stu", pendingSectionIds: [] });
    expect(mocks.notifyRegistrationWelcome).toHaveBeenCalled();
    const again = await finishBundleAccept({
      admin: db.client,
      dict,
      locale: "en",
      gate: finishGate,
      registration: { id: "reg", first_name: "Ana", last_name: "Soto", email: "", tutor_name: "", tutor_email: "" },
      studentId: "stu",
      isMinor: true,
      skipFamilyWelcome: true,
    });
    expect(again.ok).toBe(true);
  });

  it("notifies placement when capture fails after payment and logs mail errors", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.rpc.bundle_capture = () => ({ error: { message: "bundle_section_full" } });
    mocks.notifyAdminsRegistrationPlacement.mockRejectedValue(new Error("mail"));
    const dict = await getDictionary("en");
    const loaded = await loadBundleQuote(db.client, "reg");
    const failed = await finishBundleAccept({
      admin: db.client,
      dict,
      locale: "en",
      gate: { quote: loaded!, payment: { method: "cash", paidOn: "2026-12-30" }, actorId: null },
      registration: { id: "reg", first_name: null, last_name: null, email: null, tutor_name: null, tutor_email: null },
      studentId: "stu",
      isMinor: true,
    });
    expect(failed).toMatchObject({ ok: false, code: "bundle_section_full" });
    expect(mocks.notifyAdminsRegistrationPlacement).toHaveBeenCalled();

    db.rpc.bundle_capture = () => ({ error: { message: "other" } });
    const generic = await finishBundleAccept({
      admin: db.client,
      dict,
      locale: "en",
      gate: { quote: loaded!, payment: { method: "cash", paidOn: "2026-12-30" }, actorId: null },
      registration: { id: "reg", first_name: "A", last_name: "B", email: "a@b.c", tutor_name: "", tutor_email: "" },
      studentId: "stu",
      isMinor: false,
    });
    expect(generic).toMatchObject({ code: "bundle_capture_failed" });
  });

  it("logs a welcome mail failure and still succeeds", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    mocks.notifyRegistrationWelcome.mockRejectedValue(new Error("welcome"));
    const dict = await getDictionary("en");
    const loaded = await loadBundleQuote(db.client, "reg");
    const result = await finishBundleAccept({
      admin: db.client,
      dict,
      locale: "en",
      gate: { quote: loaded!, payment: { method: "cash", paidOn: "2026-12-30" }, actorId: "admin" },
      registration: {
        id: "reg",
        first_name: "Ana",
        last_name: "Soto",
        email: "ana@example.com",
        tutor_name: "Tutor",
        tutor_email: "tutor@example.com",
      },
      studentId: "stu",
      isMinor: true,
    });
    expect(result.ok).toBe(true);
  });

  it("fails capture without placement mail when there is no payment", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { amount_due: 0, monthly_total: 0 })],
    });
    db.rpc.bundle_capture = () => ({ error: { message: "bundle_capture_failed" } });
    const dict = await getDictionary("en");
    const loaded = await loadBundleQuote(db.client, "reg");
    const failed = await finishBundleAccept({
      admin: db.client,
      dict,
      locale: "en",
      gate: { quote: loaded!, payment: null, actorId: null },
      registration: { id: "reg", first_name: "A", last_name: "B", email: "", tutor_name: "", tutor_email: "" },
      studentId: "stu",
      isMinor: false,
    });
    expect(failed.ok).toBe(false);
    expect(mocks.notifyAdminsRegistrationPlacement).not.toHaveBeenCalled();
  });
});
