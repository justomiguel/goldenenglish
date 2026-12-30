import { describe, expect, it } from "vitest";
import {
  BUNDLE_FORM_FIELDS,
  bundleFormSchema,
  readBundleFormData,
} from "@/lib/billing/bundlePricing/bundleFormInput";

// REGRESSION CHECK: the client may send choices only. Amount fields must stay unread.

describe("bundleFormInput", () => {
  it("ignores a form that did not use the picker", () => {
    const fd = new FormData();
    fd.set("amount", "1");
    fd.set(BUNDLE_FORM_FIELDS.notes, "hello");
    expect(readBundleFormData(fd)).toEqual({});
  });

  it("reads notes, discount, and class date from the picker", () => {
    const fd = new FormData();
    fd.set(BUNDLE_FORM_FIELDS.present, "1");
    fd.set(BUNDLE_FORM_FIELDS.notes, "hermanos");
    fd.set(BUNDLE_FORM_FIELDS.discount, "yes");
    fd.set(BUNDLE_FORM_FIELDS.classDate, "2027-01-11");
    fd.set("monthlyTotal", "1");
    fd.set("amountDue", "1");
    expect(readBundleFormData(fd)).toEqual({
      bundle: { notes: "hermanos", discountRequested: true, classDate: "2027-01-11" },
    });
  });

  it("treats a missing discount flag as false and omits an empty class date", () => {
    const fd = new FormData();
    fd.set(BUNDLE_FORM_FIELDS.present, "1");
    expect(readBundleFormData(fd)).toEqual({
      bundle: { notes: "", discountRequested: false },
    });
  });

  it("accepts optional schema fields and rejects a long class date", () => {
    expect(bundleFormSchema.parse({})).toEqual({});
    expect(bundleFormSchema.parse({ notes: "n", discountRequested: true, classDate: "2027-01-11" })).toMatchObject({
      notes: "n",
    });
    expect(bundleFormSchema.safeParse({ classDate: "2027-01-11-extra" }).success).toBe(false);
    expect(bundleFormSchema.safeParse({ notes: "x".repeat(2001) }).success).toBe(false);
  });
});
