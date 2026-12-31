// REGRESSION CHECK: Transfer must show saved bank text. Empty instructions show the ask-institute legend.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RegistrationEnrollmentPayChoices } from "@/components/register/RegistrationEnrollmentPayChoices";
import type { RegistrationMatriculaPayActionLabels } from "@/components/register/RegistrationMatriculaPayActions";

const labels: RegistrationMatriculaPayActionLabels = {
  flow: "Pagar con Flow",
  mercadoPago: "Pagar con Mercado Pago",
  transfer: "Transferencia bancaria",
  transferHint: "Sube el comprobante (imagen o PDF).",
  transferWhere: "Dónde transferir",
  uploadButton: "Enviar comprobante",
  chooseFile: "Elegir archivo",
  pickSection: "Elige otro horario",
  error: "Error",
  receiptOk: "Listo. Recibimos el comprobante.",
  cash: "Ya pagué con efectivo, avisar",
  cashTitle: "Efectivo",
  cashHint: "Usa esto solo si ya pagaste en efectivo.",
  online: "Pagar online",
  onlineHint: "Paga ahora con el medio online del instituto.",
  uploadChoice: "Subir comprobante de transferencia o pago",
  transferAskInstitute:
    "El instituto aún no publicó los datos bancarios. Solicita los datos de transferencia al instituto.",
  chooseLead: "Elige una forma de pago.",
  onlineEmpty: "El pago online no está disponible.",
  cashOk: "Avisamos al instituto.",
};

function renderChoices(
  overrides: Partial<Parameters<typeof RegistrationEnrollmentPayChoices>[0]> = {},
) {
  const onFlow = vi.fn();
  const onMercadoPago = vi.fn();
  const onCash = vi.fn();
  const onReceipt = vi.fn();
  render(
    <RegistrationEnrollmentPayChoices
      methods={["mercadopago", "transfer"]}
      transferInstructions={"Banco Estado\nCuenta 123"}
      labels={labels}
      pending={false}
      receiptBusy={false}
      receiptOk={false}
      onFlow={onFlow}
      onMercadoPago={onMercadoPago}
      onCash={onCash}
      onReceipt={onReceipt}
      {...overrides}
    />,
  );
  return { onFlow, onMercadoPago, onCash, onReceipt };
}

describe("RegistrationEnrollmentPayChoices", () => {
  it("asks the family to pick one radio and keeps every panel closed", () => {
    renderChoices();
    expect(screen.getByText("Elige una forma de pago.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Pagar online/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Transferencia bancaria/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Efectivo/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pagar con Mercado Pago" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar comprobante" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ya pagué con efectivo, avisar" })).not.toBeInTheDocument();
  });

  it("opens online pay under that radio and hides the other actions", async () => {
    const user = userEvent.setup();
    renderChoices();
    await user.click(screen.getByRole("radio", { name: /Pagar online/ }));
    expect(screen.getByRole("button", { name: "Pagar con Mercado Pago" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pagar con Flow" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar comprobante" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ya pagué con efectivo, avisar" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Transferencia bancaria/ })).toBeEnabled();
    expect(screen.getByRole("radio", { name: /Efectivo/ })).toBeEnabled();
  });

  it("shows saved bank text when transfer opens and keeps send off until a file is chosen", async () => {
    const user = userEvent.setup();
    renderChoices();
    await user.click(screen.getByRole("radio", { name: /Transferencia bancaria/ }));
    expect(screen.getByText("Dónde transferir")).toBeInTheDocument();
    expect(screen.getByText(/Banco Estado/)).toBeInTheDocument();
    expect(screen.getByText(/Cuenta 123/)).toBeInTheDocument();
    const send = screen.getByRole("button", { name: "Enviar comprobante" });
    expect(send).toBeDisabled();
    await user.upload(
      screen.getByLabelText("Elegir archivo"),
      new File(["pdf"], "pago.pdf", { type: "application/pdf" }),
    );
    expect(send).toBeEnabled();
  });

  it("shows the ask-institute legend when transfer opens with empty bank text", async () => {
    const user = userEvent.setup();
    renderChoices({ methods: ["mercadopago", "transfer"], transferInstructions: null });
    expect(screen.getByRole("radio", { name: /Transferencia bancaria/ })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Transferencia bancaria/ }));
    expect(
      screen.getByText(
        "El instituto aún no publicó los datos bancarios. Solicita los datos de transferencia al instituto.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar comprobante" })).toBeInTheDocument();
  });

  it("opens the cash report under that radio", async () => {
    const user = userEvent.setup();
    const { onCash } = renderChoices();
    await user.click(screen.getByRole("radio", { name: /Efectivo/ }));
    await user.click(screen.getByRole("button", { name: "Ya pagué con efectivo, avisar" }));
    expect(onCash).toHaveBeenCalledOnce();
  });

  it("opens the only path without radios", () => {
    renderChoices({
      methods: ["transfer"],
      transferInstructions: null,
      labels: { ...labels, cash: undefined, cashTitle: undefined },
    });
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "El instituto aún no publicó los datos bancarios. Solicita los datos de transferencia al instituto.",
      ),
    ).toBeInTheDocument();
  });

  it("keeps the chosen file after the family switches away and back", async () => {
    const user = userEvent.setup();
    renderChoices();
    await user.click(screen.getByRole("radio", { name: /Transferencia bancaria/ }));
    await user.upload(
      screen.getByLabelText("Elegir archivo"),
      new File(["pdf"], "pago.pdf", { type: "application/pdf" }),
    );
    await user.click(screen.getByRole("radio", { name: /Efectivo/ }));
    await user.click(screen.getByRole("radio", { name: /Transferencia bancaria/ }));
    expect(screen.getByText("pago.pdf")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar comprobante" })).toBeEnabled();
  });
});
