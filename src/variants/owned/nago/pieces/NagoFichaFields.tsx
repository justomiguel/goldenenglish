"use client";

import { useState } from "react";
import { Input } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import { NagoFichaProtocol } from "@/variants/owned/nago/pieces/NagoFichaProtocol";
import type { NagoTenantExtras } from "@/variants/owned/nago/pieces/types";
import type { Dictionary } from "@/types/i18n";

const BLOOD_TYPES = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"] as const;

const CHOICE = "flex min-h-11 items-center gap-2 text-sm md:min-h-9";

export interface NagoFichaFieldsProps {
  dict: Pick<Dictionary["register"], "nagoPack" | "nagoProtocol">;
  isMinor: boolean;
  /** Stored ficha. `null` renders an empty form. */
  initial: NagoTenantExtras | null;
  tutorPrefill: { name: string; relationship: string; phone: string } | null;
  signerPrefill: { name: string; dni: string };
}

function YesNo({
  name,
  legend,
  yes,
  no,
  initial,
}: {
  name: string;
  legend: string;
  yes: string;
  no: string;
  initial: boolean;
}) {
  return (
    <fieldset className="space-y-1">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="flex gap-4">
        <label className={CHOICE}>
          <input type="radio" name={name} value="no" required defaultChecked={!initial} />
          {no}
        </label>
        <label className={CHOICE}>
          <input type="radio" name={name} value="yes" required defaultChecked={initial} />
          {yes}
        </label>
      </div>
    </fieldset>
  );
}

/** Uncontrolled fields of the ficha. The parent form reads them with `readNagoExtrasFromFormData`. */
export function NagoFichaFields({
  dict,
  isMinor,
  initial,
  tutorPrefill,
  signerPrefill,
}: NagoFichaFieldsProps) {
  const pack = dict.nagoPack;
  const [useTutor, setUseTutor] = useState(false);
  const insurance = initial?.healthInsurance ?? "fonasa";
  const emergency = useTutor
    ? tutorPrefill
    : {
        name: initial?.emergencyName,
        relationship: initial?.emergencyRelationship,
        phone: initial?.emergencyPhone,
      };

  return (
    <div className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">{pack.studentExtraTitle}</legend>
        <div>
          <Label htmlFor="nago-nat" required>{pack.nationality}</Label>
          <Input id="nago-nat" name="nago_nationality" required maxLength={80} defaultValue={initial?.nationality} className="mt-1 w-full" />
        </div>
        <div>
          <Label htmlFor="nago-addr" required>{pack.address}</Label>
          <Input id="nago-addr" name="nago_address" required maxLength={200} defaultValue={initial?.address} className="mt-1 w-full" />
        </div>
        <div>
          <Label htmlFor="nago-com" required>{pack.commune}</Label>
          <Input id="nago-com" name="nago_commune" required maxLength={80} defaultValue={initial?.commune} className="mt-1 w-full" />
        </div>
        <div>
          <Label htmlFor="nago-school" required={isMinor}>{pack.school}</Label>
          <Input id="nago-school" name="nago_school" required={isMinor} maxLength={120} defaultValue={initial?.school} className="mt-1 w-full" />
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">{pack.healthTitle}</legend>
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">{pack.healthInsurance}</legend>
          <div className="flex flex-wrap gap-3 text-sm">
            <label className={CHOICE}>
              <input type="radio" name="nago_health_insurance" value="fonasa" required defaultChecked={insurance === "fonasa"} />
              {pack.healthInsuranceFonasa}
            </label>
            <label className={CHOICE}>
              <input type="radio" name="nago_health_insurance" value="isapre" required defaultChecked={insurance === "isapre"} />
              {pack.healthInsuranceIsapre}
            </label>
            <label className={CHOICE}>
              <input type="radio" name="nago_health_insurance" value="other" required defaultChecked={insurance === "other"} />
              {pack.healthInsuranceOther}
            </label>
          </div>
        </fieldset>
        <div>
          <Label htmlFor="nago-ins-other">{pack.healthInsuranceOtherSpecify}</Label>
          <Input id="nago-ins-other" name="nago_health_insurance_other" maxLength={80} defaultValue={initial?.healthInsuranceOther} className="mt-1 w-full" />
        </div>
        <div>
          <Label htmlFor="nago-blood">{pack.bloodType}</Label>
          <select id="nago-blood" name="nago_blood_type" defaultValue={initial?.bloodType ?? "unknown"} className="mt-1 min-h-11 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm">
            <option value="unknown">{pack.bloodTypeUnknown}</option>
            {BLOOD_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </div>
        <YesNo name="nago_has_allergies" legend={pack.hasAllergies} yes={pack.yes} no={pack.no} initial={initial?.hasAllergies ?? false} />
        <div>
          <Label htmlFor="nago-all">{pack.specify}</Label>
          <Input id="nago-all" name="nago_allergies_detail" maxLength={500} defaultValue={initial?.allergiesDetail} className="mt-1 w-full" />
        </div>
        <YesNo name="nago_has_condition" legend={pack.hasMedicalCondition} yes={pack.yes} no={pack.no} initial={initial?.hasMedicalCondition ?? false} />
        <div>
          <Label htmlFor="nago-cond">{pack.specify}</Label>
          <Input id="nago-cond" name="nago_condition_detail" maxLength={500} defaultValue={initial?.medicalConditionDetail} className="mt-1 w-full" />
        </div>
        <div>
          <Label htmlFor="nago-clinic" required>{pack.preferredHealthCenter}</Label>
          <Input id="nago-clinic" name="nago_health_center" required maxLength={160} defaultValue={initial?.preferredHealthCenter} className="mt-1 w-full" />
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">{pack.emergencyTitle}</legend>
        {tutorPrefill ? (
          <label className={CHOICE}>
            <input
              type="checkbox"
              checked={useTutor}
              onChange={(event) => setUseTutor(event.currentTarget.checked)}
            />
            {pack.useTutorData}
          </label>
        ) : null}
        <div key={useTutor ? "tutor" : "manual"} className="space-y-3">
          <div>
            <Label htmlFor="nago-em-name" required>{pack.emergencyName}</Label>
            <Input
              id="nago-em-name"
              name="nago_emergency_name"
              required
              maxLength={120}
              defaultValue={emergency?.name}
              className="mt-1 w-full"
            />
          </div>
          <div>
            <Label htmlFor="nago-em-rel" required>{pack.emergencyRelationship}</Label>
            <Input
              id="nago-em-rel"
              name="nago_emergency_relationship"
              required
              maxLength={80}
              defaultValue={emergency?.relationship}
              className="mt-1 w-full"
            />
          </div>
          <div>
            <Label htmlFor="nago-em-ph" required>{pack.emergencyPhone}</Label>
            <Input
              id="nago-em-ph"
              name="nago_emergency_phone"
              required
              maxLength={40}
              defaultValue={emergency?.phone}
              className="mt-1 w-full"
            />
          </div>
        </div>
      </fieldset>

      <NagoFichaProtocol
        dict={dict}
        accepted={initial !== null}
        signerName={initial?.protocol.signerName ?? signerPrefill.name}
        signerDni={initial?.protocol.signerDni ?? signerPrefill.dni}
      />
    </div>
  );
}
