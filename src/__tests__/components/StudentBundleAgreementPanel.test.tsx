// REGRESSION CHECK: staff save the raw amount for one set and confirm removal in a modal.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dictEn } from "@/test/dictEn";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import type { StudentBundleAgreementPanelData } from "@/lib/billing/bundlePricing/studentBundleAgreementPanel";

const refresh = vi.fn();
const saveStudentBundleAgreementAction = vi.fn();
const removeStudentBundleAgreementAction = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
  usePathname: () => "/en/dashboard/admin/users/stu",
}));
vi.mock("@/lib/logging/clientLog", () => ({ logClientException: vi.fn() }));
vi.mock("@/app/[locale]/dashboard/admin/users/[userId]/billing/studentBundleAgreementActions", () => ({
  saveStudentBundleAgreementAction: (...args: unknown[]) => saveStudentBundleAgreementAction(...args),
  removeStudentBundleAgreementAction: (...args: unknown[]) => removeStudentBundleAgreementAction(...args),
}));

import { StudentBundleAgreementPanel } from "@/components/dashboard/StudentBundleAgreementPanel";

const copy = dictEn.bundlePricing.agreement;
const shared = dictEn.bundlePricing.shared;

const data: StudentBundleAgreementPanelData = {
  currency: "CLP",
  sets: [
    {
      sectionKey: "w1",
      months: [
        { year: 2027, month: 1 },
        { year: 2027, month: 2 },
      ],
      currency: "CLP",
      status: "priced",
      total: 30000,
      storedTotal: 10000,
      reasons: ["tier_missing"],
      agreedTotal: 25000,
      lines: [
        { sectionId: "w1", sectionName: "W1", amount: 10000, state: "priced" },
        { sectionId: "w4", sectionName: "W4", amount: 0, state: "included" },
      ],
    },
  ],
};

describe("StudentBundleAgreementPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    saveStudentBundleAgreementAction.mockResolvedValue({ ok: true });
    removeStudentBundleAgreementAction.mockResolvedValue({ ok: true });
  });

  it("shows months, reasons, lines, and the partial paid note", () => {
    render(
      <StudentBundleAgreementPanel
        locale="en"
        studentId="stu"
        data={data}
        copy={copy}
        shared={shared}
        errors={dictEn.bundlePricing.errors}
      />,
    );
    expect(screen.getByRole("heading", { name: copy.title })).toBeInTheDocument();
    expect(screen.getByText(/Months: January 2027, February 2027/)).toBeInTheDocument();
    expect(screen.getByText(shared.reasons.tier_missing, { exact: false })).toBeInTheDocument();
    expect(screen.getByText("W1")).toBeInTheDocument();
    expect(screen.getByText(shared.included)).toBeInTheDocument();
    expect(screen.getByText(copy.active)).toBeInTheDocument();
    expect(screen.getByText(/already paid/)).toBeInTheDocument();
    const monthly = `${shared.monthlyTotal}: ${formatMoneyLabel(30000, "CLP", "en")}`;
    expect(screen.getByText((_, node) => node?.textContent === monthly)).toBeInTheDocument();
  });

  it("saves the raw amount for the set", async () => {
    const user = userEvent.setup();
    render(
      <StudentBundleAgreementPanel
        locale="en"
        studentId="stu"
        data={data}
        copy={copy}
        shared={shared}
        errors={dictEn.bundlePricing.errors}
      />,
    );
    const field = screen.getByLabelText(copy.amount);
    await user.clear(field);
    await user.type(field, "22000");
    await user.click(screen.getByRole("button", { name: copy.save }));
    expect(saveStudentBundleAgreementAction).toHaveBeenCalledWith({
      locale: "en",
      studentId: "stu",
      sectionKey: "w1",
      total: "22000",
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("asks for confirmation before it removes the agreed total", async () => {
    const user = userEvent.setup();
    render(
      <StudentBundleAgreementPanel
        locale="en"
        studentId="stu"
        data={data}
        copy={copy}
        shared={shared}
        errors={dictEn.bundlePricing.errors}
      />,
    );
    await user.click(screen.getByRole("button", { name: copy.remove }));
    expect(screen.getByText(copy.removeTitle)).toBeInTheDocument();
    expect(removeStudentBundleAgreementAction).not.toHaveBeenCalled();
    await user.click(screen.getAllByRole("button", { name: copy.remove })[1]!);
    expect(removeStudentBundleAgreementAction).toHaveBeenCalledWith({
      locale: "en",
      studentId: "stu",
      sectionKey: "w1",
    });
  });
});
