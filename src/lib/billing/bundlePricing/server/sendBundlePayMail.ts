import type { SupabaseClient } from "@supabase/supabase-js";
import { isDeliverableAuthEmail } from "@/lib/auth/isSyntheticAuthEmail";
import type { BundleQuoteDraft } from "@/lib/billing/bundlePricing/buildBundleQuote";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { formatBundleDate } from "@/lib/billing/bundlePricing/formatBundleDate";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFail, bundleFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { dropInIsCancelled, findBundleStudentId, loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import { getLegalAgeMajorityFromSystem } from "@/lib/brand/legalAge";
import { collectFamilyMailboxesForStudent } from "@/lib/email/collectFamilyMailboxesForStudent";
import { sendBrandedEmail } from "@/lib/email/templates/sendBrandedEmail";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatProfileNameSurnameFirst } from "@/lib/profile/formatProfileDisplayName";
import { fullYearsFromIsoDate } from "@/lib/register/ageFromBirthDate";
import { buildRegistrationPayBlock } from "@/lib/register/buildRegistrationPayBlock";
import { formatJoinPackageBreakdown } from "@/lib/register/formatJoinPackageCopy";
import { generateRegistrationPayToken } from "@/lib/register/generateRegistrationPayToken";
import { parseJoinPackageSnapshot } from "@/lib/register/parseJoinPackageSnapshot";
import { registrationIsActionable } from "@/lib/register/registrationIsActionable";
import { resolveRegistrationFamilyEmail } from "@/lib/register/resolveRegistrationFamilyEmail";
import { buildMatriculaPayPath } from "@/lib/site/publicSharePaths";
import { absoluteUrlForRequest } from "@/lib/site/requestPublicUrl";
import type { Locale } from "@/types/i18n";

/** True when current enrollments or payments of the student shape the quote. */
export function bundleQuoteIsPrivate(quote: BundleQuoteDraft): boolean {
  return quote.sectionIds.length !== quote.lines.length || quote.amountDue !== quote.monthlyTotal;
}

/** Mailbox on file for an existing student. */
export async function findBundleFamilyMailbox(studentId: string): Promise<string | null> {
  const box = await collectFamilyMailboxesForStudent(studentId);
  const order = box.isMinor ? [...box.tutorEmails, box.studentEmail] : [box.studentEmail, ...box.tutorEmails];
  return order.find((mail) => isDeliverableAuthEmail(mail))?.trim().toLowerCase() ?? null;
}

export function bundleQuoteLabel(quote: Pick<BundleQuoteDraft, "lines" | "classDate">, locale: string): string {
  const names = quote.lines.map((l) => l.sectionName).join(", ");
  return quote.classDate ? `${names} (${formatBundleDate(quote.classDate, locale)})` : names;
}

const str = (v: unknown) => (v == null ? "" : String(v).trim());

/** Emails the payment link of a priced quote to the family. */
export async function sendBundlePayMail(input: {
  admin: SupabaseClient;
  registrationId: string;
  locale: string;
}): Promise<{ ok: true } | BundleFailure> {
  const { admin, registrationId } = input;
  const scope = "bundle.sendPayMail";
  const meta = { registrationId };
  const locale: Locale = input.locale === "en" || input.locale === "pt" ? input.locale : "es";
  try {
    const [quote, [lead], dict] = await Promise.all([
      loadBundleQuote(admin, registrationId),
      bundleRows(
        admin.from("registrations")
          .select("status, first_name, last_name, email, tutor_name, tutor_email, birth_date, pay_token, fee_captured")
          .eq("id", registrationId),
      ),
      getDictionary(locale),
    ]);
    if (!quote || !lead) return bundleFail(scope, "bundle_quote_missing", meta);
    if (!registrationIsActionable(str(lead.status))) return bundleFail(scope, "bundle_registration_closed", meta);
    if (quote.capturedAt || lead.fee_captured === true) return bundleFail(scope, "bundle_already_paid", meta);
    if (quote.kind === "drop_in" && (await dropInIsCancelled(admin, registrationId))) {
      return bundleFail(scope, "bundle_registration_closed", meta);
    }
    if (quote.status !== "priced") return bundleFail(scope, "bundle_review_pending", meta);
    if (quote.amountDue <= 0) return bundleFail(scope, "bundle_amount_invalid", meta);

    const birth = str(lead.birth_date).slice(0, 10);
    const isMinor = birth !== "" && fullYearsFromIsoDate(birth) < getLegalAgeMajorityFromSystem();
    const studentId = bundleQuoteIsPrivate(quote) ? await findBundleStudentId(admin, registrationId) : null;
    const onFile = studentId ? await findBundleFamilyMailbox(studentId) : null;
    const to =
      onFile ??
      resolveRegistrationFamilyEmail({
        isMinor,
        tutorEmail: str(lead.tutor_email) || null,
        studentEmail: str(lead.email),
        studentEmailIsSynthetic: !isDeliverableAuthEmail(str(lead.email)),
      });
    if (!to) return bundleFail(scope, "bundle_no_family_email", meta);

    let token = str(lead.pay_token);
    if (!token) {
      token = generateRegistrationPayToken();
      await bundleRows(admin.from("registrations").update({ pay_token: token }).eq("id", registrationId));
    }
    const url = await absoluteUrlForRequest(buildMatriculaPayPath(locale, quote.lines[0]?.sectionName ?? "", token));
    if (!url) return bundleFail(scope, "bundle_mail_failed", meta);

    const nowIso = new Date().toISOString();
    const breakdown = formatJoinPackageBreakdown(parseJoinPackageSnapshot(buildBundleSnapshot(quote, nowIso)), locale, {
      enrollment: dict.admin.registrations.intake.enrollmentKind,
    });
    const amountLabel = [breakdown, formatMoneyLabel(quote.amountDue, quote.currency, locale)].filter(Boolean).join(" ");
    const studentName = formatProfileNameSurnameFirst(str(lead.first_name), str(lead.last_name));
    const sectionName = bundleQuoteLabel(quote, locale);
    const sent = await sendBrandedEmail({
      to,
      templateKey: "registration.enrollment_fee_due",
      locale,
      vars: {
        greetingName: str(lead.tutor_name) || str(lead.first_name) || studentName,
        studentName,
        sectionName,
        scheduleLabel: sectionName,
        amountLabel,
        payBlock: buildRegistrationPayBlock({
          payUrl: url.toString(),
          amountLabel,
          ctaLabel: dict.bundlePricing.submit.payCta,
          noFeeNote: "",
        }),
      },
    });
    if (!sent.ok || ("skipped" in sent && sent.skipped)) return bundleFail(scope, "bundle_mail_failed", meta);
    await bundleRows(
      admin.from("registrations").update({ enrollment_fee_mail_sent_at: nowIso }).eq("id", registrationId),
    );
    return { ok: true };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_mail_failed", meta);
  }
}
