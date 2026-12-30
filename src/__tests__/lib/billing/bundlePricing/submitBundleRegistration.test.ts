import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  bundleSectionLabel,
  bundleSubmitFailure,
  bundleSubmitSuccess,
  insertBundleRegistration,
  prepareBundleSubmit,
  startBundleSubmit,
} from "@/lib/billing/bundlePricing/server/submitBundleRegistration";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

// REGRESSION CHECK: a picker submit fails closed when the plan cannot be read. Client amounts are ignored.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

const mailbox = vi.hoisted(() => vi.fn());
vi.mock("@/lib/email/collectFamilyMailboxesForStudent", () => ({
  collectFamilyMailboxesForStudent: (...args: unknown[]) => mailbox(...args),
}));

describe("submitBundleRegistration", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    mailbox.mockReset();
    mailbox.mockResolvedValue({ isMinor: false, studentEmail: "family@example.com", tutorEmails: [] });
  });
  afterEach(() => vi.useRealTimers());

  it("leaves cohorts without a plan on the legacy path", async () => {
    const none = fakeBundleDb();
    await expect(prepareBundleSubmit(none.client, ["other"], { locale: "es" })).resolves.toBeNull();
    const db = bundleDbFixture();
    await expect(prepareBundleSubmit(db.client, ["other"], { locale: "es" })).resolves.toBeNull();
    await expect(startBundleSubmit(none.client, ["other"], { locale: "es" })).resolves.toBeNull();
  });

  it("fails closed when the picker was used and the plan read fails", async () => {
    const db = fakeBundleDb();
    db.errors.cohort_bundle_price_plans = { message: "down", code: "XX000" };
    await expect(prepareBundleSubmit(db.client, ["w1"], { locale: "es" })).resolves.toBeNull();
    await expect(
      prepareBundleSubmit(db.client, ["w1"], { locale: "es", form: { notes: "" } }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_quote_unavailable" });
  });

  it("rejects a picker submit when the plan is inactive or missing", async () => {
    const none = fakeBundleDb();
    await expect(
      prepareBundleSubmit(none.client, ["w1"], { locale: "es", form: {} }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_not_available" });
    const db = bundleDbFixture();
    db.tables.cohort_bundle_price_plans[0].is_active = false;
    await expect(prepareBundleSubmit(db.client, ["w1"], { locale: "es" })).resolves.toBeNull();
  });

  it("quotes from the plan and ignores any client amount", async () => {
    const db = bundleDbFixture();
    const prepared = await prepareBundleSubmit(db.client, ["w1", "w2"], {
      locale: "es",
      form: { notes: "hola" },
    });
    expect(prepared?.ok && prepared.quote.monthlyTotal).toBe(48000);
    expect(prepared?.ok && prepared.quote.amountDue).toBe(48000);
    expect(prepared?.ok && prepared.revealPayLink).toBe(true);
  });

  it("hides the pay link for an existing student whose quote is private", async () => {
    const db = bundleDbFixture({
      section_enrollments: [
        { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2026-12-30T12:00:00Z" },
      ],
      payments: [
        {
          id: "p1",
          student_id: "stu",
          section_id: "w1",
          year: 2027,
          month: 1,
          amount: 30000,
          status: "approved",
          superseded_at: null,
        },
      ],
    });
    const prepared = await prepareBundleSubmit(db.client, ["w2"], {
      locale: "es",
      form: {},
      studentId: "stu",
    });
    expect(prepared).toMatchObject({ ok: true, revealPayLink: false, familyEmail: "family@example.com" });
    expect(prepared?.ok && prepared.quote.amountDue).toBeLessThan(prepared?.ok ? prepared.quote.monthlyTotal : 0);
  });

  it("covers trial, mixed ids, empty picker, and quote errors", async () => {
    const db = bundleDbFixture();
    await expect(
      prepareBundleSubmit(db.client, [], { locale: "es", form: {} }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_no_sections" });
    await expect(
      prepareBundleSubmit(db.client, ["other"], { locale: "es", form: {} }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_section_unavailable" });
    await expect(
      prepareBundleSubmit(db.client, ["w1"], { locale: "es", form: {}, trial: true }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_not_available" });
    await expect(
      prepareBundleSubmit(db.client, ["w1"], { locale: "es", form: {}, requestedIds: ["w1", "gone"] }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_section_unavailable" });
    await expect(
      prepareBundleSubmit(db.client, ["w1"], { locale: "es", form: { discountRequested: true, notes: "" } }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_notes_required" });
    db.tables.cohort_bundle_price_plans = [];
    const gone = bundleDbFixture();
    const original = gone.client.from.bind(gone.client);
    let planReads = 0;
    gone.client.from = ((table: string) => {
      if (table === "cohort_bundle_price_plans") {
        planReads += 1;
        if (planReads > 1) gone.tables.cohort_bundle_price_plans = [];
      }
      return original(table);
    }) as typeof gone.client.from;
    await expect(
      prepareBundleSubmit(gone.client, ["w1"], { locale: "es", form: {} }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_not_available" });
  });

  it("fails closed when a later read throws", async () => {
    const db = bundleDbFixture();
    db.errors.academic_sections = { message: "down" };
    await expect(
      prepareBundleSubmit(db.client, ["w1"], { locale: "es", form: {} }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_quote_unavailable" });
  });

  it("starts a submit, inserts, and builds the public result", async () => {
    const db = bundleDbFixture();
    const dict = await getDictionary("en");
    const started = await startBundleSubmit(db.client, ["w1"], { locale: "en", dict, form: {} });
    expect(started?.ok).toBe(true);
    if (!started?.ok) return;
    expect(started.fields.intake_state).toBe("awaiting_fee");
    expect(started.fields.fee_snapshot.bundle.kind).toBe("bundle");
    const inserted = await insertBundleRegistration(started.bundle, { first_name: "A" });
    expect(inserted.error).toBeNull();
    const success = bundleSubmitSuccess(started.bundle, "tok");
    expect(success.payPath).toContain("/matricula/");
    expect(bundleSectionLabel(started.bundle.quote, "en")).toContain("W1");

    const reviewQuote = { ...started.bundle.quote, status: "needs_review" as const, amountDue: 0 };
    expect(bundleSubmitSuccess({ ...started.bundle, quote: reviewQuote }, "tok").message).toBe(
      dict.bundlePricing.submit.review,
    );
    expect(
      bundleSubmitSuccess({ ...started.bundle, quote: { ...started.bundle.quote, amountDue: 0 } }, "tok").message,
    ).toBe(dict.bundlePricing.submit.nothingDue);
    expect(bundleSubmitSuccess({ ...started.bundle, revealPayLink: false }, "tok").message).toBe(
      dict.bundlePricing.submit.payByEmail,
    );
    const fail = await bundleSubmitFailure(dict, "bundle_no_sections");
    expect(fail.code).toBe("bundle_no_sections");
    expect(fail.message).toContain("bundle_no_sections");
  });

  it("loads the dictionary when the caller omits it and maps insert errors", async () => {
    const db = bundleDbFixture();
    const started = await startBundleSubmit(db.client, ["w1"], { locale: "es", form: {} });
    expect(started?.ok).toBe(true);
    if (!started?.ok) return;
    db.rpc.bundle_create_registration = () => ({ error: { message: "dup", code: "23505" } });
    await expect(insertBundleRegistration(started.bundle, {})).resolves.toMatchObject({
      error: { code: "23505" },
    });
    db.rpc.bundle_create_registration = () => ({ error: { message: "bundle_save_failed" } });
    const failed = await insertBundleRegistration(started.bundle, {});
    expect(failed.failure?.ok).toBe(false);

    const rejected = await startBundleSubmit(db.client, ["w1"], {
      locale: "en",
      form: { discountRequested: true },
    });
    expect(rejected).toMatchObject({ ok: false, code: "bundle_notes_required" });
  });

  it("sets intake none when nothing is due", async () => {
    const db = bundleDbFixture({
      section_enrollments: [
        { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2026-12-30T12:00:00Z" },
      ],
      payments: [
        {
          id: "p1",
          student_id: "stu",
          section_id: "w1",
          year: 2027,
          month: 1,
          amount: 48000,
          status: "approved",
          superseded_at: null,
        },
      ],
    });
    const started = await startBundleSubmit(db.client, ["w2"], {
      locale: "en",
      form: {},
      studentId: "stu",
    });
    expect(started?.ok && started.fields.intake_state).toBe("none");
  });
});
