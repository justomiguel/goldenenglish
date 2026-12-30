import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { bundleRowFixture as row } from "@/__tests__/helpers/bundleRowFixture";
import { BundleMonthLabelsProvider } from "@/components/billing/BundleMonthLabels";
import { StudentMonthlyPaymentsStrip } from "@/components/student/StudentMonthlyPaymentsStrip";
import { bundleMonthLabelsFromDict } from "@/lib/billing/bundleMonthLabelsFromDict";
import { dictEn } from "@/test/dictEn";

// REGRESSION CHECK: web and PWA explain included months and months without a confirmed price.

vi.mock("next/navigation", () => ({
  usePathname: () => "/en",
  useRouter: () => ({ refresh: vi.fn() }),
}));

const copy = dictEn.bundlePricing;
const pwa = dictEn.dashboard.student.paymentsPwa;
const rows = [row("Combo", [[2, "needs_review"]]), row("Extra", [[2, "included"]])];

function renderStrip(mobile: boolean) {
  const ok = vi.fn().mockResolvedValue({ ok: true });
  render(
    <BundleMonthLabelsProvider labels={bundleMonthLabelsFromDict(dictEn)}>
      <StudentMonthlyPaymentsStrip
        locale="en"
        studentId="s"
        view={{ todayYear: 2027, todayMonth: 1, rows }}
        labels={dictEn.dashboard.student.monthly}
        paymentLabels={dictEn.dashboard.student}
        submitAction={ok}
        submitEnrollmentFeeReceiptAction={ok}
        fileUploadProgress={dictEn.common.fileUpload}
        hideNonBillableMonths
        hideSettledMonths
        {...(mobile ? { pwaSectionAccordion: true, gridLegendLabels: pwa.legend, pwaSectionLabels: pwa } : {})}
      />
    </BundleMonthLabelsProvider>,
  );
}

describe.each([["web", false], ["pwa", true]])("bundle months on %s", (_name, mobile) => {
  it("shows the state of each section and explains the chosen month", () => {
    renderStrip(mobile);
    expect(screen.getByText(copy.billing.includedSection)).toBeInTheDocument();
    expect(screen.queryByText(pwa.legend.sectionSettled)).toBeNull();

    fireEvent.click(within(screen.getByRole("grid", { name: /Extra/ })).getByRole("button"));
    expect(screen.getByText(copy.billing.includedHint)).toBeInTheDocument();
    expect(screen.queryByText(dictEn.dashboard.student.monthly.expectedAmount)).toBeNull();

    fireEvent.click(within(screen.getByRole("grid", { name: /Combo/ })).getByRole("button"));
    expect(screen.getByText(copy.billing.pricePendingHint)).toBeInTheDocument();
    expect(screen.getAllByText(copy.shared.pricePending).length).toBeGreaterThan(1);
  });
});
