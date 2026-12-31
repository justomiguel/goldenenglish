/** @vitest-environment node */
// REGRESSION CHECK: Empty bank text still lists transfer. The open panel shows the ask-institute legend.
import { describe, expect, it } from "vitest";
import { enrollmentPayChoicePaths } from "@/lib/register/enrollmentPayChoicePaths";

describe("enrollmentPayChoicePaths", () => {
  it("lists online, transfer, and cash when each path is available", () => {
    expect(
      enrollmentPayChoicePaths({
        methods: ["flow", "mercadopago", "transfer"],
        transferInstructions: "Banco Estado 123",
        cash: true,
      }),
    ).toEqual(["online", "transfer", "cash"]);
  });

  it("lists transfer when bank instructions are empty", () => {
    expect(
      enrollmentPayChoicePaths({
        methods: ["mercadopago", "transfer"],
        transferInstructions: "   ",
        cash: true,
      }),
    ).toEqual(["online", "transfer", "cash"]);
  });

  it("hides online when no gateway is present", () => {
    expect(
      enrollmentPayChoicePaths({
        methods: ["transfer"],
        transferInstructions: "CBU 000",
        cash: true,
      }),
    ).toEqual(["transfer", "cash"]);
  });
});
