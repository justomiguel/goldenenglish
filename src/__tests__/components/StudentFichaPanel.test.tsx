import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import pt from "@/dictionaries/pt.json";
import { validNagoExtras } from "@/__tests__/lib/register/packs/nagoExtrasFixture";
import {
  StudentFichaPanel,
  type StudentFichaPanelProps,
} from "@/components/dashboard/StudentFichaPanel";
import type { StudentFichaData } from "@/lib/students/ficha/loadStudentFicha";

const m = vi.hoisted(() => ({ save: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/app/[locale]/dashboard/profile/studentFichaActions", () => ({
  saveStudentFichaAction: m.save,
}));

const labels = en.dashboard.studentFicha;
const pack = en.register.nagoPack;

function renderPanel(over: Partial<StudentFichaData> = {}, load?: StudentFichaPanelProps["load"]) {
  const data: StudentFichaData = {
    studentId: "s1",
    access: "edit",
    isMinor: false,
    ficha: validNagoExtras(),
    updatedAt: "2027-01-02T12:00:00Z",
    tutorPrefill: null,
    signerPrefill: { name: "Rojas Ana", dni: "11" },
    ...over,
  };
  render(
    <StudentFichaPanel
      locale="en"
      load={load ?? { kind: "ready", data }}
      labels={labels}
      fieldLabels={en.register as never}
      summaryLabels={en.admin.registrations as never}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.save.mockResolvedValue({ ok: true });
});

describe("StudentFichaPanel", () => {
  it("is optional and closed when nothing is saved", () => {
    renderPanel({ ficha: null, updatedAt: null });
    expect(screen.getByText(labels.lead)).toBeInTheDocument();
    expect(screen.getByText(labels.empty)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: labels.fill })).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("edits the stored values, saves, and refreshes", async () => {
    const user = userEvent.setup();
    renderPanel();
    expect(screen.getByText("Saved on Jan 2, 2027.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: labels.edit }));
    const commune = screen.getByLabelText(new RegExp(pack.commune));
    expect(commune).toHaveValue(validNagoExtras().commune);
    await user.clear(commune);
    await user.type(commune, "Ñuñoa");
    await user.click(screen.getByRole("button", { name: labels.save }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(labels.saved));
    expect(m.save).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: "s1",
        protocolAccepted: true,
        ficha: expect.objectContaining({ commune: "Ñuñoa" }),
      }),
    );
    expect(m.refresh).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["validation", { code: "ficha_field_required", field: "commune" }, [pack.commune, "is missing"]],
    ["business", { code: "ficha_minor_read_only" }, ["Ask your guardian"]],
    ["unknown", { code: "ficha_new_code" }, [labels.errorUnknown]],
  ])("shows the cause and the code: %s", async (_name, failure, texts) => {
    const user = userEvent.setup();
    m.save.mockResolvedValue({ ok: false, ...failure });
    renderPanel();
    await user.click(screen.getByRole("button", { name: labels.edit }));
    await user.click(screen.getByRole("button", { name: labels.save }));
    const alert = await screen.findByRole("alert");
    for (const text of [...texts, failure.code]) expect(alert).toHaveTextContent(text);
    expect(m.refresh).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: labels.save })).toBeEnabled();
  });

  it("explains a lost connection", async () => {
    const user = userEvent.setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.save.mockRejectedValue(new Error("offline"));
    renderPanel();
    await user.click(screen.getByRole("button", { name: labels.edit }));
    await user.click(screen.getByRole("button", { name: labels.save }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ficha_connection_failed");
  });

  it("copies the tutor into the emergency contact", async () => {
    const user = userEvent.setup();
    renderPanel({
      ficha: null,
      tutorPrefill: { name: "Soto Eva", relationship: "Madre", phone: "+56 9 1" },
    });
    await user.click(screen.getByRole("button", { name: labels.fill }));
    await user.click(screen.getByRole("checkbox", { name: pack.useTutorData }));
    expect(screen.getByDisplayValue("Soto Eva")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Madre")).toBeInTheDocument();
  });

  it("lets a linked minor read and not edit", async () => {
    const user = userEvent.setup();
    renderPanel({ access: "read", isMinor: true });
    expect(screen.getByText(labels.readOnlyMinor)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: labels.edit })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: labels.view }));
    expect(screen.getByText(validNagoExtras().commune)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: labels.hide }));
    expect(screen.queryByText(validNagoExtras().commune)).not.toBeInTheDocument();
  });

  it("shows a failed read with its code", () => {
    renderPanel({}, { kind: "error", code: "ficha_read_failed" });
    expect(screen.getByRole("alert")).toHaveTextContent("ficha_read_failed");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("has the same codes in the three locales", () => {
    const codes = Object.keys(labels.errors).sort();
    expect(Object.keys(es.dashboard.studentFicha.errors).sort()).toEqual(codes);
    expect(Object.keys(pt.dashboard.studentFicha.errors).sort()).toEqual(codes);
  });
});
