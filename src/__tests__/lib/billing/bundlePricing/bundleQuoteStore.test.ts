import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import {
  dropInHasSeat,
  findBundleStudentId,
  loadBundleQuote,
  quoteBundleRequest,
  requoteBundleRegistration,
  saveBundleQuote,
} from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: a requote keeps the agreed total while the section set stays the same.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

const resolveStudent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: (...args: unknown[]) => resolveStudent(...args),
}));

function draft(sectionIds = ["w1", "w2"]) {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds, today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return result.quote;
}

describe("bundleQuoteStore", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    resolveStudent.mockReset();
    resolveStudent.mockResolvedValue({ kind: "none" });
  });
  afterEach(() => vi.useRealTimers());

  it("loads and saves a quote", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    const loaded = await loadBundleQuote(db.client, "reg");
    expect(loaded?.sectionIds).toEqual(["w1"]);
    await expect(loadBundleQuote(db.client, "missing")).resolves.toBeNull();
    await saveBundleQuote(db.client, "reg", draft(["w1"]), "staff");
    expect((await loadBundleQuote(db.client, "reg"))?.monthlyTotal).toBe(30000);
    db.rpc.bundle_save_quote = () => ({ error: { message: "fail" } });
    await expect(saveBundleQuote(db.client, "reg", draft(["w1"]))).rejects.toThrow();
  });

  it("reports a free drop-in seat from capacity", async () => {
    const db = bundleDbFixture();
    await expect(dropInHasSeat(db.client, "w1", "2027-01-11")).resolves.toBe(true);
    db.tables.academic_sections = db.tables.academic_sections.map((s) =>
      s.id === "w1" ? { ...s, max_students: 1 } : s,
    );
    db.tables.section_enrollments = [{ id: "e", section_id: "w1", status: "active" }];
    await expect(dropInHasSeat(db.client, "w1", "2027-01-11")).resolves.toBe(false);
    const noMax = bundleDbFixture();
    noMax.tables.academic_sections = noMax.tables.academic_sections.map((s) =>
      s.id === "w1" ? { ...s, max_students: null } : s,
    );
    await expect(dropInHasSeat(noMax.client, "w1", "2027-01-11")).resolves.toBe(true);
  });

  it("quotes a bundle or a drop-in request", async () => {
    const db = bundleDbFixture();
    const plan = bundlePlanFixture();
    const bundle = await quoteBundleRequest(db.client, plan, { sectionIds: ["w1"] }, null);
    expect(bundle.ok && bundle.quote.amountDue).toBe(30000);
    const drop = await quoteBundleRequest(
      db.client,
      plan,
      { sectionIds: ["w1"], classDate: "2027-01-11" },
      null,
    );
    expect(drop.ok && drop.quote.kind).toBe("drop_in");
    await expect(
      quoteBundleRequest(db.client, plan, { sectionIds: ["w1", "w2"], classDate: "2027-01-11" }, null),
    ).resolves.toEqual({ ok: false, code: "bundle_request_invalid" });
    await expect(
      quoteBundleRequest(db.client, plan, { sectionIds: ["w1"], classDate: "2027-01-12" }, null),
    ).resolves.toEqual({ ok: false, code: "drop_in_date_invalid" });
    db.tables.academic_sections = db.tables.academic_sections.map((s) =>
      s.id === "w1" ? { ...s, max_students: 1 } : s,
    );
    db.tables.section_enrollments = [{ id: "full", section_id: "w1", status: "active" }];
    await expect(
      quoteBundleRequest(db.client, plan, { sectionIds: ["w1"], classDate: "2027-01-11" }, null),
    ).resolves.toEqual({ ok: false, code: "drop_in_full" });
  });

  it("rejects a request that only repeats current enrollments", async () => {
    const db = bundleDbFixture({
      section_enrollments: [
        { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2026-12-30T12:00:00Z" },
      ],
    });
    await expect(
      quoteBundleRequest(db.client, bundlePlanFixture(), { sectionIds: ["w1"] }, "stu"),
    ).resolves.toEqual({ ok: false, code: "bundle_duplicate_request" });
  });

  it("finds a student from the registration or the document", async () => {
    const db = bundleDbFixture();
    await expect(findBundleStudentId(db.client, "missing")).resolves.toBeNull();
    db.tables.registrations[0].accepted_student_id = "stu";
    await expect(findBundleStudentId(db.client, "reg")).resolves.toBe("stu");
    db.tables.registrations[0].accepted_student_id = null;
    resolveStudent.mockResolvedValue({ kind: "student", studentId: "from-dni", email: "a@b.c" });
    await expect(findBundleStudentId(db.client, "reg")).resolves.toBe("from-dni");
    resolveStudent.mockResolvedValue({ kind: "none" });
    await expect(findBundleStudentId(db.client, "reg")).resolves.toBeNull();
  });

  it("requotes and keeps an agreed total for the same sections", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1", "w2"], { agreed_total: 40000, agreed_by: "staff" })],
    });
    const first = await requoteBundleRegistration(db.client, "reg");
    expect(first.ok && first.quote.agreedTotal).toBe(40000);
    expect(first.ok && first.quote.monthlyTotal).toBe(40000);
    const again = await requoteBundleRegistration(db.client, "reg", { agreedTotal: 35000, agreedBy: "admin" });
    expect(again.ok && again.quote.monthlyTotal).toBe(35000);
  });

  it("refuses a captured quote, a missing plan, and a drop-in section change", async () => {
    const captured = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { captured_at: "t" })],
    });
    await expect(requoteBundleRegistration(captured.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "bundle_already_paid",
    });
    const none = bundleDbFixture();
    none.tables.cohort_bundle_price_plans = [];
    await expect(requoteBundleRegistration(none.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "bundle_not_available",
    });
    const drop = bundleDbFixture({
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
    await expect(requoteBundleRegistration(drop.client, "reg", { sectionIds: ["w2"] })).resolves.toMatchObject({
      ok: false,
      code: "bundle_not_available",
    });
    const priced = await requoteBundleRegistration(drop.client, "reg", { agreedTotal: 7000, agreedBy: "staff" });
    expect(priced.ok && priced.quote.amountDue).toBe(7000);
    await expect(requoteBundleRegistration(drop.client, "reg", { agreedTotal: 0 })).resolves.toMatchObject({
      ok: false,
      code: "bundle_amount_invalid",
    });
  });

  it("returns quote missing when the saved row cannot be read back", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.rpc.bundle_save_quote = () => {
      db.tables.registration_bundle_quotes = [];
      return {};
    };
    await expect(requoteBundleRegistration(db.client, "reg", { sectionIds: ["w2"] })).resolves.toMatchObject({
      ok: false,
      code: "bundle_quote_missing",
    });
  });

  it("fails closed when a requote read throws", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.errors.registration_bundle_quotes = { message: "down" };
    await expect(requoteBundleRegistration(db.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "bundle_quote_unavailable",
    });
  });

  it("requotes an inactive plan when a previous quote exists", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.tables.cohort_bundle_price_plans[0].is_active = false;
    const result = await requoteBundleRegistration(db.client, "reg");
    expect(result.ok).toBe(true);
  });

  it("returns a drop-in quote error and a full drop-in on requote", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], {
          kind: "drop_in",
          class_date: "2027-01-12",
          monthly_total: 9000,
          amount_due: 9000,
        }),
      ],
    });
    await expect(requoteBundleRegistration(db.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "drop_in_date_invalid",
    });
    db.tables.registration_bundle_quotes[0].class_date = "2027-01-11";
    db.tables.academic_sections = db.tables.academic_sections.map((s) =>
      s.id === "w1" ? { ...s, max_students: 1 } : s,
    );
    db.tables.drop_in_bookings = [
      { id: "b1", section_id: "w1", class_date: "2027-01-11", status: "paid" },
    ];
    await expect(requoteBundleRegistration(db.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "drop_in_full",
    });
    db.tables.drop_in_bookings = [{ id: "b2", registration_id: "reg", status: "cancelled" }];
    await expect(requoteBundleRegistration(db.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "bundle_registration_closed",
    });
  });
});
