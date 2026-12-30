/** Replaces `{name}` placeholders in bundle pricing copy. */
export function fillBundleCopy(template: string, vars: Record<string, string>): string {
  let text = template;
  for (const [key, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${key}}`, value);
  }
  return text;
}
