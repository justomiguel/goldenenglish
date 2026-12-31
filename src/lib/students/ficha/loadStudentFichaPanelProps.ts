import type { StudentFichaPanelProps } from "@/components/dashboard/StudentFichaPanel";
import { loadStudentFicha } from "@/lib/students/ficha/loadStudentFicha";
import type { Dictionary } from "@/types/i18n";

/** Panel props for one screen, with only the labels that the panel reads. `null` hides the panel. */
export async function loadStudentFichaPanelProps(input: {
  viewerId: string;
  studentId: string;
  locale: string;
  dict: Dictionary;
}): Promise<StudentFichaPanelProps | null> {
  const load = await loadStudentFicha(input.viewerId, input.studentId);
  if (load.kind === "hidden") return null;

  const { register, dashboard } = input.dict;
  const reg = input.dict.admin.registrations;
  return {
    locale: input.locale,
    load,
    labels: dashboard.studentFicha,
    fieldLabels: { nagoPack: register.nagoPack, nagoProtocol: register.nagoProtocol },
    summaryLabels: {
      emptyValue: reg.emptyValue,
      nagoExtrasTitle: reg.nagoExtrasTitle,
      nagoNationality: reg.nagoNationality,
      nagoAddress: reg.nagoAddress,
      nagoCommune: reg.nagoCommune,
      nagoSchool: reg.nagoSchool,
      nagoInsurance: reg.nagoInsurance,
      nagoBloodType: reg.nagoBloodType,
      nagoAllergies: reg.nagoAllergies,
      nagoCondition: reg.nagoCondition,
      nagoHealthCenter: reg.nagoHealthCenter,
      nagoEmergencyName: reg.nagoEmergencyName,
      nagoEmergencyRelationship: reg.nagoEmergencyRelationship,
      nagoEmergencyPhone: reg.nagoEmergencyPhone,
      nagoProtocolVersion: reg.nagoProtocolVersion,
      nagoSignerName: reg.nagoSignerName,
      nagoSignerDni: reg.nagoSignerDni,
      nagoAcceptedAt: reg.nagoAcceptedAt,
    },
  };
}
