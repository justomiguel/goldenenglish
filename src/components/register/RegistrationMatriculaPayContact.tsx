import type { RegistrationMatriculaPayLabels } from "@/components/register/RegistrationMatriculaPayScreen";

export function RegistrationMatriculaPayContact({
  labels,
  whatsappUrl,
  contactEmail,
}: {
  labels: RegistrationMatriculaPayLabels;
  whatsappUrl: string;
  contactEmail: string;
}) {
  return (
    <p className="mt-4 text-sm">
      {labels.contact}
      {whatsappUrl ? (
        <>
          {" "}
          <a className="underline" href={whatsappUrl}>
            {labels.whatsapp}
          </a>
        </>
      ) : null}
      {contactEmail ? (
        <>
          {" "}
          <a className="underline" href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
        </>
      ) : null}
    </p>
  );
}
