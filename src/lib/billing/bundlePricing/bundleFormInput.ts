import { z } from "zod";

export const BUNDLE_FORM_FIELDS = {
  present: "bundle_form",
  notes: "bundle_notes",
  discount: "bundle_discount",
  classDate: "bundle_class_date",
} as const;

/** The client sends choices only. The server computes every amount. */
export const bundleFormSchema = z.object({
  notes: z.string().max(2000).optional(),
  discountRequested: z.boolean().optional(),
  classDate: z.string().max(10).optional(),
});

export type BundleFormInput = z.infer<typeof bundleFormSchema>;

export function readBundleFormData(fd: FormData): { bundle?: BundleFormInput } {
  if (fd.get(BUNDLE_FORM_FIELDS.present) !== "1") return {};
  const classDate = String(fd.get(BUNDLE_FORM_FIELDS.classDate) ?? "");
  return {
    bundle: {
      notes: String(fd.get(BUNDLE_FORM_FIELDS.notes) ?? ""),
      discountRequested: fd.get(BUNDLE_FORM_FIELDS.discount) === "yes",
      ...(classDate ? { classDate } : {}),
    },
  };
}
