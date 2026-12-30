import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { normalizeDni } from "../src/lib/import/studentImportUtils";
import { e2eAuthPaths, e2eRequireFailureMessage, resolveE2eIsolation } from "./env";
import {
  BUNDLE_SECTIONS,
  bundleLeadEmail,
  createBundleFixture,
  readBundleLeadState,
  removeBundleFixture,
  type BundleFixture,
} from "./helpers/bundlePricingFixture";
import { gotoIsolated } from "./helpers/gotoIsolated";
import {
  completeRegisterDniStep,
  continueRegisterAfterStudent,
  pickRegisterBirthIso,
  submitRegisterAfterDetails,
} from "./helpers/registerForm";

const paths = e2eAuthPaths();
const isolation = resolveE2eIsolation();
const authReady = existsSync(paths.readyMarker);

test.describe("@critical-registration", () => {
  let fixture: BundleFixture;

  test.beforeEach(async () => {
    const requireFailure = e2eRequireFailureMessage();
    if (requireFailure) throw new Error(requireFailure);
    test.skip(!isolation.ok, isolation.ok ? "" : isolation.reason);
    test.skip(!authReady, "Auth storage not ready");
    fixture = await createBundleFixture();
  });

  test.afterEach(async () => {
    if (isolation.ok && authReady) await removeBundleFixture();
  });

  test("two classes get the combined price and one payment enrolls both", async ({ browser }) => {
    test.setTimeout(180_000);
    const locale = isolation.ok ? isolation.locale : "es";
    const suffix = Date.now().toString(36);
    const email = bundleLeadEmail(suffix);
    const dni = `E2EB${suffix}`.replace(/[^A-Za-z0-9]/g, "").slice(0, 12);

    const anon = await browser.newContext();
    const page = await anon.newPage();
    await gotoIsolated(page, `/${locale}/register`);
    await completeRegisterDniStep(page, dni);
    await page.locator("#rg-fn").fill("E2E");
    await page.locator("#rg-ln").fill(`Bundle${suffix}`);
    await pickRegisterBirthIso(page, "1990-06-15");
    await page.locator("#rg-dni").fill(dni);
    await continueRegisterAfterStudent(page);
    await expect(page.locator("#rg-em")).toBeVisible({ timeout: 20_000 });
    await page.locator("#rg-em").fill(email);
    await page.locator("#rg-ph").fill("+5491112345678");

    const due = page.locator("p").filter({ hasText: /(Monto a pagar ahora|Amount due now|Valor a pagar agora)/i }).first();
    await page.getByRole("checkbox", { name: BUNDLE_SECTIONS[0] }).check();
    await expect(due).toContainText("300");
    await page.getByRole("checkbox", { name: BUNDLE_SECTIONS[1] }).check();
    await expect(due).toContainText("480");
    await submitRegisterAfterDetails(page);

    await page.waitForURL(/\/matricula\//, { timeout: 60_000 });
    for (const name of BUNDLE_SECTIONS) {
      await expect(page.getByText(name).first()).toBeVisible({ timeout: 30_000 });
    }
    await expect(page.getByText(/480/).first()).toBeVisible();
    await anon.close();
    expect((await readBundleLeadState(fixture, email)).amountDue).toBe(480);

    const admin = await browser.newContext({ storageState: paths.storageState });
    const adminPage = await admin.newPage();
    await gotoIsolated(adminPage, `/${locale}/dashboard/admin/registrations?q=${dni}&inbox=awaiting_payment`);
    const row = adminPage.locator("tr, li, article").filter({ hasText: dni }).first();
    await expect(row).toBeVisible({ timeout: 30_000 });
    await row.getByRole("button", { name: /^Acciones$|^Actions$|^Ações$/ }).click();
    const dialog = adminPage.getByRole("dialog");
    await dialog.locator("#bundle-pay-method").selectOption("cash", { timeout: 30_000 });
    await dialog.getByRole("button", { name: /Registrar pago|Record payment|Registrar pagamento/i }).click();
    await expect
      .poll(() => readBundleLeadState(fixture, email), { timeout: 60_000 })
      .toEqual({ status: "enrolled", amountDue: 480, enrolled: 2, paid: 480, paidLines: 2, nextMonth: 480 });
    await admin.close();

    const student = await browser.newContext();
    const portal = await student.newPage();
    await gotoIsolated(portal, `/${locale}/login`);
    await portal.getByLabel(/email|correo/i).fill(email);
    await portal.locator('input[type="password"]').fill(normalizeDni(dni).password);
    await portal.getByRole("button", { name: /sign in|iniciar|entrar|login/i }).click();
    await portal.waitForURL(new RegExp(`/${locale}/dashboard`), { timeout: 60_000 });
    await gotoIsolated(portal, `/${locale}/dashboard/student/payments`);
    await expect(portal.getByText(BUNDLE_SECTIONS[0]).first()).toBeVisible({ timeout: 30_000 });
    await expect(portal.getByText(/240/).first()).toBeVisible();
    await student.close();
  });
});
