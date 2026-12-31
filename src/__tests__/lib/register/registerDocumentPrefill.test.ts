// REGRESSION CHECK: a document match never overwrites a field the person typed, and changing the document removes only the values that came from the match.
import { describe, expect, it } from "vitest";
import {
  applyRegisterMatch,
  clearRegisterMatch,
  EMPTY_REGISTER_PERSON,
  registrationLookupKey,
  type RegisterPersonField,
} from "@/lib/register/registerDocumentPrefill";

const match = {
  firstName: "Lucía",
  lastName: "Sosa",
  birthDate: "2015-01-01",
  phone: "",
  email: "",
  tutorName: "Marta Sosa",
  tutorDni: "22333444",
  tutorEmail: "marta@example.com",
  tutorPhone: "+56999990000",
  tutorRelationship: "Madre",
};

describe("registrationLookupKey", () => {
  it("returns null below six characters", () => {
    expect(registrationLookupKey("")).toBeNull();
    expect(registrationLookupKey("12.345")).toBeNull();
  });

  it("gives one key to the same document with dots, spaces, or case changes", () => {
    expect(registrationLookupKey("12.345.678-k")).toBe("12345678-k");
    expect(registrationLookupKey(" 12345678-K ")).toBe("12345678-k");
  });
});

describe("applyRegisterMatch", () => {
  it("fills every field the person did not edit", () => {
    const next = applyRegisterMatch(EMPTY_REGISTER_PERSON, new Set(), match);
    expect(next).toEqual(match);
  });

  it("keeps an edited field", () => {
    const edited = new Set<RegisterPersonField>(["firstName"]);
    const next = applyRegisterMatch({ ...EMPTY_REGISTER_PERSON, firstName: "Lu" }, edited, match);
    expect(next.firstName).toBe("Lu");
    expect(next.lastName).toBe("Sosa");
  });
});

describe("clearRegisterMatch", () => {
  it("clears match values and keeps edited ones", () => {
    const edited = new Set<RegisterPersonField>(["tutorPhone"]);
    const next = clearRegisterMatch({ ...match, tutorPhone: "+1" }, edited);
    expect(next).toEqual({ ...EMPTY_REGISTER_PERSON, tutorPhone: "+1" });
  });
});
