import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import { loadStudentFichaPanelProps } from "@/lib/students/ficha/loadStudentFichaPanelProps";
import type { Dictionary } from "@/types/i18n";

const load = vi.hoisted(() => vi.fn());
vi.mock("@/lib/students/ficha/loadStudentFicha", () => ({ loadStudentFicha: load }));

const input = {
  viewerId: "v",
  studentId: "s",
  locale: "en",
  dict: en as unknown as Dictionary,
};

describe("loadStudentFichaPanelProps", () => {
  it("returns null when the ficha is hidden", async () => {
    load.mockResolvedValue({ kind: "hidden" });
    expect(await loadStudentFichaPanelProps(input)).toBeNull();
  });

  it("returns the load and only filled labels", async () => {
    load.mockResolvedValue({ kind: "error", code: "ficha_read_failed" });
    const props = await loadStudentFichaPanelProps(input);
    expect(props?.load).toEqual({ kind: "error", code: "ficha_read_failed" });
    expect(props?.labels.title).toBe(en.dashboard.studentFicha.title);
    expect(Object.values(props?.summaryLabels ?? {}).every(Boolean)).toBe(true);
  });
});
