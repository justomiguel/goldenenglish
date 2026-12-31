import { expect, type Page } from "@playwright/test";

export async function pickRegisterBirthIso(page: Page, isoYmd: string) {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoYmd);
  if (!matched) throw new Error(`invalid iso: ${isoYmd}`);
  const year = matched[1];
  const monthIndex = String(Number(matched[2]) - 1);

  await expect(async () => {
    await page.locator("#rg-birth-year").selectOption(year);
    await page.locator("#rg-birth-month").selectOption(monthIndex);
    await expect(page.locator("#rg-birth-year")).toHaveValue(year);
    await expect(page.locator("#rg-birth-month")).toHaveValue(monthIndex);
  }).toPass({ timeout: 30_000 });

  const dayBtn = page.locator(`#rg-birth-calendar-panel td[data-day="${isoYmd}"] button`);
  await expect(dayBtn).toBeVisible({ timeout: 10_000 });
  await dayBtn.click();
  await expect(page.locator('input[name="birth_date"]')).toHaveValue(isoYmd);
}

/** The form looks up the document while the person types. Wait until that search ends. */
export async function fillRegisterDocument(page: Page, dni: string) {
  const dniInput = page.locator("#rg-dni");
  await expect(dniInput).toBeVisible({ timeout: 20_000 });
  await expect(async () => {
    // A fill before hydration is lost, so repeat it until the form searches.
    const lookup = page.waitForResponse(
      (res) => Boolean(res.request().headers()["next-action"]) && res.ok(),
      { timeout: 5_000 },
    );
    await dniInput.fill("");
    await dniInput.fill(dni);
    await dniInput.blur();
    await lookup;
  }).toPass({ timeout: 40_000 });
  await expect(dniInput).toHaveValue(dni);
}

export async function chooseRegisterSectionByName(page: Page, name: string | RegExp) {
  const comboView = page.getByRole("button", {
    name: /clases en lista|classes in list|aulas em lista|^(lista|list)$/i,
  });
  if (await comboView.isVisible().catch(() => false)) {
    await comboView.click();
  }
  const extra = page.locator("#rg-section-extra");
  const primary = page.locator("#rg-section");
  await expect(primary).toBeVisible({ timeout: 15_000 });
  const target = (await extra.isVisible().catch(() => false)) ? extra : primary;
  const option = target.locator("option").filter({ hasText: name }).first();
  await expect(option).toBeAttached({ timeout: 15_000 });
  const value = await option.getAttribute("value");
  if (!value) {
    throw new Error(`section option not found: ${name}`);
  }
  await target.selectOption(value);
}

const SUBMIT_NAME = /enviar solicitud|send request|enviar|submit|inscrib/i;
const TRIAL_SUBMIT_NAME = /agendar clase de prueba|book trial class/i;

async function acceptRegisterPrivacyIfPresent(page: Page) {
  const box = page.locator('input[name="privacy_accepted"]');
  if (await box.isVisible().catch(() => false)) {
    await box.check();
  }
}

async function submitNamedRegister(page: Page, name: RegExp) {
  await acceptRegisterPrivacyIfPresent(page);
  await page.getByRole("button", { name }).click();
}

export async function submitRegisterAfterDetails(page: Page) {
  await submitNamedRegister(page, SUBMIT_NAME);
}

/** Trial CTA label differs from the reserve submit. */
export async function submitTrialRegisterAfterDetails(page: Page) {
  await submitNamedRegister(page, TRIAL_SUBMIT_NAME);
}
