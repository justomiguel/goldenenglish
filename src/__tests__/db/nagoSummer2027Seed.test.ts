// REGRESSION CHECK: The seed holds the flyer prices. These tests price the seed values with the real engine.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { parseBundleTiers } from "@/lib/billing/bundlePricing/bundleRows";
import type { BundlePlan } from "@/types/bundlePricing";

const sql = readFileSync(join(process.cwd(), "supabase/seeds/nago/verano_2027.sql"), "utf8");
const code = sql.replace(/--.*$/gm, "");

const groups = [
  ...code.matchAll(/\((\d), '([^']+)', '[^']+', '(\d\d:\d\d)', '(\d\d:\d\d)',\s*'(\[.*?\])'::jsonb\)/g),
].map((m) => ({ id: `g${m[1]}`, name: m[2], start: m[3], end: m[4], tiers: parseBundleTiers(JSON.parse(m[5])) }));
const weeks = [
  ...code.matchAll(/\('(Semana \d [^']+)', '([\d-]+)'::date, '([\d-]+)'::date\)/g),
].map((m) => ({ label: m[1], startsOn: m[2], endsOn: m[3] }));

const plan: BundlePlan = {
  id: "plan",
  cohortId: "summer",
  currency: "CLP",
  isActive: true,
  dropInAmount: null,
  allowDiscountRequest: true,
  groups: groups.map((g) => ({
    id: g.id,
    name: g.name,
    description: null,
    role: "program",
    unit: "section",
    tiers: g.tiers,
    addonAmount: null,
    reviewWithOtherPrograms: false,
  })),
  sections: groups.flatMap((g) =>
    weeks.map((w, i) => ({
      id: `${g.id}w${i + 1}`,
      name: `${w.label} · ${g.name}`,
      slots: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, startTime: g.start, endTime: g.end })),
      startsOn: w.startsOn,
      endsOn: w.endsOn,
      groupId: g.id,
      includedSectionIds: [],
      ownMonthlyFee: 0,
      dropInEnabled: false,
      archived: false,
    })),
  ),
};

const quote = (sectionIds: string[], over = {}) =>
  buildBundleQuote({ plan, sectionIds, today: "2026-12-30", ...over });

describe("Nagô summer 2027 seed", () => {
  it("defines three day lengths and four weeks, Monday to Friday", () => {
    expect(groups.map((g) => g.name)).toEqual([
      "Media jornada AM",
      "Media jornada PM",
      "Jornada completa",
    ]);
    expect(plan.sections).toHaveLength(12);
    for (const week of weeks) {
      expect(new Date(`${week.startsOn}T00:00:00Z`).getUTCDay()).toBe(1);
      expect(new Date(`${week.endsOn}T00:00:00Z`).getUTCDay()).toBe(5);
    }
  });

  it.each([
    ["g0", 80000],
    ["g1", 80000],
    ["g2", 150000],
  ])("prices 1 to 4 weeks of %s with the flyer discount", (group, week) => {
    [0, 5, 10, 15].forEach((percent, i) => {
      const count = i + 1;
      const ids = Array.from({ length: count }, (_, n) => `${group}w${n + 1}`);
      expect(quote(ids)).toMatchObject({
        ok: true,
        quote: {
          status: "priced",
          year: 2027,
          month: 1,
          amountDue: (week * count * (100 - percent)) / 100,
        },
      });
    });
  });

  it("charges the difference when a family adds a week in January", () => {
    expect(
      quote(["g0w3"], {
        today: "2027-01-08",
        existing: {
          sectionIds: ["g0w1"],
          agreements: [],
          paid: [{ year: 2027, month: 1, amount: 80000 }],
        },
      }),
    ).toMatchObject({ quote: { status: "priced", amountDue: 72000 } });
  });

  it("sends a morning and afternoon mix to staff", () => {
    expect(quote(["g0w1", "g1w2"])).toMatchObject({
      quote: { status: "needs_review", reasons: ["program_mix"] },
    });
  });

  it("rejects a half day and a full day in the same week", () => {
    expect(quote(["g0w1", "g2w1"])).toEqual({ ok: false, code: "bundle_schedule_overlap" });
  });

  it("sends the sibling discount to staff", () => {
    expect(quote(["g0w1"], { discountRequested: true, notes: "Hermana: Ana" })).toMatchObject({
      quote: { status: "needs_review", reasons: ["discount_requested"] },
    });
  });

  it("runs on the Nagô database only, and stops on a second run", () => {
    const firstWrite = code.search(/\bINSERT INTO\b/);
    const guards = code.slice(0, firstWrite);
    expect(guards).toContain("template_kind::text = 'nago'");
    expect(guards).toContain("slug = 'nunoa-2026'");
    expect(guards).toMatch(/Nothing changed[\s\S]+?RETURN;/);
    expect(code).not.toMatch(/\b(DELETE|TRUNCATE|DROP)\b/);
  });

  it("does not archive 2026 or touch payment settings", () => {
    expect(code).not.toMatch(/archived_at|mercado|flow_|transfer/i);
    expect(code).toContain("v_slots, 16,");
  });
});
