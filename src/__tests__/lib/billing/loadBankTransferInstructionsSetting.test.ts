/** @vitest-environment node */
// Subject: loadBankTransferInstructionsSetting logs a site_settings read error.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { logSupabaseClientErrorMock } = vi.hoisted(() => ({
  logSupabaseClientErrorMock: vi.fn(),
}));

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: (...args: unknown[]) => logSupabaseClientErrorMock(...args),
}));

import { loadBankTransferInstructionsSetting } from "@/lib/billing/loadBankTransferInstructionsSetting";

function clientWith(result: { data: unknown; error: { code: string; message: string } | null }) {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => result,
        }),
      }),
    }),
  };
}

describe("loadBankTransferInstructionsSetting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns saved instructions when the row has text", async () => {
    const supabase = clientWith({
      data: { value: "Banco Estado 123" },
      error: null,
    });
    await expect(loadBankTransferInstructionsSetting(supabase as never)).resolves.toEqual({
      instructions: "Banco Estado 123",
    });
    expect(logSupabaseClientErrorMock).not.toHaveBeenCalled();
  });

  it("logs a read error and returns empty instructions", async () => {
    const error = { code: "PGRST205", message: "Could not find the table" };
    const supabase = clientWith({ data: null, error });
    await expect(loadBankTransferInstructionsSetting(supabase as never)).resolves.toEqual({
      instructions: null,
    });
    expect(logSupabaseClientErrorMock).toHaveBeenCalledWith(
      "loadBankTransferInstructionsSetting",
      error,
      expect.objectContaining({ scope: "loadBankTransferInstructionsSetting" }),
    );
  });
});
