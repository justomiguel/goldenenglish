import pg from "pg";
import { resolveE2eIsolation } from "../env";

const SLUG = "e2e-bundle-cohort";
const EMAIL_PREFIX = "e2e-bundle-";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const BUNDLE_SECTIONS = ["Bundle Alpha", "Bundle Beta"] as const;
export const BUNDLE_TIERS = [
  { units: 1, amount: 300 },
  { units: 2, amount: 480 },
];

export type BundleFixture = { cohortId: string; sectionIds: string[]; year: number; month: number };

export function bundleLeadEmail(suffix: string): string {
  return `${EMAIL_PREFIX}${suffix}@example.test`;
}

/** Only the database owner can insert a plan, so this fixture uses `pg`. */
async function withDb<T>(work: (db: pg.Client) => Promise<T>): Promise<T> {
  const isolation = resolveE2eIsolation();
  if (!isolation.ok) throw new Error(isolation.reason);
  const connectionString = process.env.DATABASE_URL?.trim() ?? "";
  if (!connectionString || !LOCAL_HOSTS.has(new URL(connectionString).hostname)) {
    throw new Error("DATABASE_URL must point at the isolated local stack");
  }
  const db = new pg.Client({ connectionString });
  await db.connect();
  try {
    await db.query("BEGIN");
    const out = await work(db);
    await db.query("COMMIT");
    return out;
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  } finally {
    await db.end();
  }
}

async function one<T>(db: pg.Client, sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<T>(sql, params);
  if (!rows[0]) throw new Error(`No row for: ${sql}`);
  return rows[0];
}

async function removeFixture(db: pg.Client) {
  const { rows } = await db.query<{ id: string }>(
    "SELECT id FROM public.academic_cohorts WHERE slug = $1",
    [SLUG],
  );
  const cohortId = rows[0]?.id;
  if (cohortId) {
    const sections = "SELECT id FROM public.academic_sections WHERE cohort_id = $1";
    await db.query(
      "DELETE FROM public.site_settings WHERE key = 'registration_cohort_id' AND value = to_jsonb($1::text)",
      [cohortId],
    );
    await db.query("DELETE FROM public.cohort_bundle_price_plans WHERE cohort_id = $1", [cohortId]);
    await db.query(
      `DELETE FROM public.registrations WHERE preferred_section_id IN (${sections})
       OR id IN (SELECT registration_id FROM public.registration_bundle_quotes WHERE cohort_id = $1)`,
      [cohortId],
    );
    await db.query(`DELETE FROM public.payments WHERE section_id IN (${sections})`, [cohortId]);
    await db.query(`DELETE FROM public.section_enrollments WHERE section_id IN (${sections})`, [cohortId]);
    await db.query("DELETE FROM public.academic_sections WHERE cohort_id = $1", [cohortId]);
    await db.query("DELETE FROM public.academic_cohorts WHERE id = $1", [cohortId]);
  }
  await db.query("DELETE FROM public.registrations WHERE email LIKE $1", [`${EMAIL_PREFIX}%`]);
  await db.query("DELETE FROM auth.users WHERE email LIKE $1", [`${EMAIL_PREFIX}%`]);
}

export async function removeBundleFixture(): Promise<void> {
  await withDb(removeFixture);
}

/** Creates a two-month cohort that starts next month, so the billed month is known. */
export async function createBundleFixture(): Promise<BundleFixture> {
  return withDb(async (db) => {
    await removeFixture(db);
    const { teacher_id } = await one<{ teacher_id: string }>(
      db,
      "SELECT teacher_id FROM public.academic_sections WHERE name = 'E2E Section A' LIMIT 1",
    );
    const cohort = await one<{ id: string; starts: string; ends: string; year: number; month: number }>(
      db,
      `INSERT INTO public.academic_cohorts (name, slug, starts_on, ends_on, is_current, offers_trial, trial_fee_amount)
       VALUES ('E2E Bundle Cohort', $1,
         (date_trunc('month', current_date) + interval '1 month')::date,
         (date_trunc('month', current_date) + interval '3 months' - interval '1 day')::date,
         false, false, 0)
       RETURNING id, starts_on::text AS starts, ends_on::text AS ends,
         extract(year FROM starts_on)::int AS year, extract(month FROM starts_on)::int AS month`,
      [SLUG],
    );
    const plan = await one<{ id: string }>(
      db,
      "INSERT INTO public.cohort_bundle_price_plans (cohort_id, currency) VALUES ($1, 'USD') RETURNING id",
      [cohort.id],
    );
    const group = await one<{ id: string }>(
      db,
      `INSERT INTO public.cohort_bundle_price_groups (plan_id, name, role, count_unit, tiers)
       VALUES ($1, 'Workshops', 'addon', 'weekly_slot', $2::jsonb) RETURNING id`,
      [plan.id, JSON.stringify(BUNDLE_TIERS)],
    );
    const sectionIds: string[] = [];
    for (const [i, name] of BUNDLE_SECTIONS.entries()) {
      const slots = JSON.stringify([{ dayOfWeek: i + 1, startTime: "10:00", endTime: "11:00" }]);
      const section = await one<{ id: string }>(
        db,
        `INSERT INTO public.academic_sections
           (cohort_id, name, teacher_id, starts_on, ends_on, schedule_slots, max_students,
            allow_advance_monthly_payment, monthly_fee_charge_mode)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, 20, true, 'full_month_fee') RETURNING id`,
        [cohort.id, name, teacher_id, cohort.starts, cohort.ends, slots],
      );
      await db.query(
        "INSERT INTO public.cohort_bundle_price_sections (section_id, plan_id, group_id) VALUES ($1, $2, $3)",
        [section.id, plan.id, group.id],
      );
      sectionIds.push(section.id);
    }
    await db.query(
      `INSERT INTO public.site_settings (key, value, updated_at)
       VALUES ('registration_cohort_id', to_jsonb($1::text), now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [cohort.id],
    );
    return { cohortId: cohort.id, sectionIds, year: cohort.year, month: cohort.month };
  });
}

export type BundleLeadState = {
  status: string;
  amountDue: number;
  enrolled: number;
  paid: number;
  paidLines: number;
  nextMonth: number;
};

export async function readBundleLeadState(fixture: BundleFixture, email: string): Promise<BundleLeadState> {
  return withDb((db) =>
    one<BundleLeadState>(
      db,
      `SELECT r.status::text AS status,
         q.amount_due::float AS "amountDue",
         (SELECT count(*)::int FROM public.section_enrollments e
            WHERE e.student_id = r.accepted_student_id AND e.section_id = ANY($2::uuid[]) AND e.status = 'active') AS enrolled,
         (SELECT COALESCE(sum(p.amount), 0)::float FROM public.payments p
            WHERE p.student_id = r.accepted_student_id AND p.section_id = ANY($2::uuid[])
              AND p.status = 'approved' AND p.year = $3 AND p.month = $4) AS paid,
         (SELECT count(*)::int FROM public.payments p
            WHERE p.student_id = r.accepted_student_id AND p.section_id = ANY($2::uuid[])
              AND p.status = 'approved' AND p.year = $3 AND p.month = $4) AS "paidLines",
         (SELECT COALESCE(sum(c.amount), 0)::float FROM public.student_bundle_month_charges c
            WHERE c.student_id = r.accepted_student_id AND c.cohort_id = $5
              AND c.year * 12 + c.month = $3 * 12 + $4 + 1) AS "nextMonth"
       FROM public.registrations r
       JOIN public.registration_bundle_quotes q ON q.registration_id = r.id
       WHERE r.email = $1`,
      [email, fixture.sectionIds, fixture.year, fixture.month, fixture.cohortId],
    ),
  );
}
