// REGRESSION CHECK: the bundle picker submits choices only, shows a desktop summary, and uses a PWA bottom bar.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import en from "@/dictionaries/en.json";

const surface = vi.hoisted(() => ({ current: "web-desktop" }));
vi.mock("@/hooks/useAppSurface", () => ({ useAppSurface: () => surface.current }));

import { BundleSectionPickerEntry } from "@/components/register/BundleSectionPickerEntry";

const { picker, shared } = en.bundlePricing;
const context = {
  plan: bundlePlanFixture(),
  today: "2026-12-30",
  copy: en.bundlePricing,
  contact: { email: "hola@example.com", phone: "" },
  offeredPlanSectionIds: ["w1", "w2", "t1", "f1"],
};
const field = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`);

function renderPicker(over: { locked?: string; existing?: boolean; today?: string } = {}) {
  return render(
    <form>
      <BundleSectionPickerEntry
        locale="en"
        context={{ ...context, today: over.today ?? context.today }}
        options={context.offeredPlanSectionIds.map((id) => ({ id, label: id }))}
        selectedIds={[]}
        onSelectedIdsChange={() => {}}
        lockedSectionId={over.locked ?? null}
        existingStudent={over.existing ?? false}
      />
    </form>,
  );
}

describe("BundleSectionPicker", () => {
  beforeEach(() => {
    surface.current = "web-desktop";
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  });

  it("updates the desktop summary and the hidden fields", async () => {
    const user = userEvent.setup();
    renderPicker();
    await user.click(await screen.findByRole("checkbox", { name: "W1" }));
    expect(screen.queryByText(picker.existingStudentNote)).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "F1" }));
    expect(screen.getByText("Talleres × 1 (with a program)")).toBeInTheDocument();
    expect(screen.getByText("Formativos × 1")).toBeInTheDocument();
    expect(screen.getByText(shared.amountDue).parentElement).toHaveTextContent("80");
    expect(field("preferred_section_id")).toHaveValue("w1");
    expect(field("additional_section_ids")).toHaveValue("f1");
    expect(field("bundle_form")).toHaveValue("1");
  });

  it("marks included sections and sends only explicit choices", async () => {
    const user = userEvent.setup();
    renderPicker({ existing: true });
    expect(await screen.findByText(picker.existingStudentNote)).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "T1" }));
    expect(screen.getByRole("checkbox", { name: "W4" })).toBeDisabled();
    expect(screen.getByText(shared.included)).toBeInTheDocument();
    expect(field("additional_section_ids")).toBeNull();
  });

  it("requires notes for a discount and hides the total", async () => {
    const user = userEvent.setup();
    renderPicker({ locked: "w1" });
    expect(await screen.findByRole("checkbox", { name: "W1" })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: picker.discountLabel }));
    const notes = screen.getByRole("textbox");
    expect(notes).toBeRequired();
    await user.type(notes, "why");
    expect(screen.getByText(shared.reasons.discount_requested)).toBeInTheDocument();
    expect(screen.getByText("Questions: hola@example.com")).toBeInTheDocument();
    expect(screen.queryByText(shared.amountDue)).not.toBeInTheDocument();
    expect(field("bundle_discount")).toHaveValue("yes");
    expect(field("bundle_notes")).toHaveValue("why");
  });

  it("books a single class", async () => {
    const user = userEvent.setup();
    renderPicker({ locked: "w1" });
    await user.click(await screen.findByRole("button", { name: picker.modeDropIn }));
    expect(screen.getByText(picker.dropInPickSection)).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox"), "Monday, January 4");
    expect(field("bundle_class_date")).toHaveValue("2027-01-04");
    expect(screen.queryByText(shared.monthlyTotal)).not.toBeInTheDocument();
  });

  it("shows the failure code", async () => {
    renderPicker({ locked: "w1", today: "2027-06-01" });
    expect(await screen.findByRole("alert")).toHaveTextContent("bundle_no_month_left");
  });

  it("renders the PWA bar and opens the details sheet", async () => {
    surface.current = "pwa-mobile";
    const user = userEvent.setup();
    renderPicker();
    await user.click(await screen.findByRole("checkbox", { name: "W1" }));
    expect(screen.getByText(picker.selectedOne)).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "W2" }));
    expect(screen.getByText("2 classes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: picker.detailsCta }));
    expect(screen.getByText(shared.monthlyTotal)).toBeInTheDocument();
  });
});
