// REGRESSION CHECK: Enrollment pay choices start as radios. Transfer stays listed when bank text is empty.
import { describe, expect, it, vi } from "vitest";
import { mockPush } from "@/test/navigationMock";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RegistrationMatriculaPayScreen } from "@/components/register/RegistrationMatriculaPayScreen";
import type { RegistrationPayContext } from "@/lib/register/parseRegistrationPayContext";

vi.mock("@/app/[locale]/matricula/matriculaPayActions", () => ({
  claimRegistrationEnrollmentCashAction: vi.fn(),
  startRegistrationEnrollmentFlowAction: vi.fn(),
  startRegistrationEnrollmentMercadoPagoAction: vi.fn(),
  uploadRegistrationEnrollmentReceiptAction: vi.fn(),
  switchRegistrationPaySectionAction: vi.fn(),
}));

const labels = {
  title: "Recibimos tu preinscripción",
  lead: "los cupos se pueden acabar",
  full: "Ese horario se llenó",
  alreadyIn: "Ya estás inscrito",
  amount: "Matrícula",
  enrollmentKind: "Matrícula",
  noFee: "te va a confirmar",
  needsSection: "asignamos horario",
  receiptPending: "estamos revisando el comprobante",
  captured: "ya recibimos el pago",
  capturedFull: "pago recibido, horario lleno",
  noMethods: "escríbenos",
  contact: "Contacto",
  whatsapp: "WhatsApp",
  noAlternatives: "no hay otro horario",
};

const base: RegistrationPayContext = {
  firstName: "Ana",
  lastName: "Pérez",
  status: "new",
  intakeState: "awaiting_fee",
  feeCaptured: false,
  snapshotTotal: 80,
  snapshotCurrency: "CLP",
  preferredSectionId: "sec-1",
  proposedSectionId: null,
  additionalSectionIds: [],
};

describe("RegistrationMatriculaPayScreen", () => {
  it("shows the received copy and snapshot amount", () => {
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        context={base}
        sectionIsFull={false}
        labels={labels}
      />,
    );
    expect(screen.getByRole("heading", { name: labels.title })).toBeInTheDocument();
    expect(screen.queryByText(/cupos se pueden acabar/)).not.toBeInTheDocument();
    expect(screen.getByText(/Matrícula/)).toBeInTheDocument();
    expect(screen.getByText("CLP")).toBeInTheDocument();
  });

  it("keeps the fee on screen when the gateway rejects the payment", () => {
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        context={base}
        sectionIsFull={false}
        result="rejected"
        labels={{
          ...labels,
          gatewayRejected: "El pago no se confirmó. Puedes intentar de nuevo.",
        }}
      />,
    );
    expect(screen.getByText(/no se confirmó/)).toBeInTheDocument();
    expect(screen.getByText("CLP")).toBeInTheDocument();
  });

  it("goes home after a confirmed gateway payment", () => {
    vi.useFakeTimers();
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        context={{ ...base, feeCaptured: true, intakeState: "needs_section" }}
        sectionIsFull={false}
        result="paid"
        homeHref="/es"
        labels={{ ...labels, leaving: "Te llevamos al inicio." }}
      />,
    );
    expect(screen.getByText("Te llevamos al inicio.")).toBeInTheDocument();
    vi.advanceTimersByTime(1600);
    expect(mockPush).toHaveBeenCalledWith("/es");
    vi.useRealTimers();
  });

  it("shows the full-section error when the seat is gone", () => {
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        context={base}
        sectionIsFull={true}
        labels={labels}
      />,
    );
    expect(screen.getByText(labels.full)).toBeInTheDocument();
  });

  it("shows the receipt-pending copy instead of the pay lead", () => {
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        context={{ ...base, intakeState: "receipt_pending" }}
        sectionIsFull={false}
        labels={labels}
      />,
    );
    expect(screen.getByText(labels.receiptPending)).toBeInTheDocument();
    expect(screen.queryByText(/cupos se pueden acabar/)).not.toBeInTheDocument();
  });

  it("shows cash, online pay, and the receipt upload on the fee page", async () => {
    const user = userEvent.setup();
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        context={base}
        sectionIsFull={false}
        labels={labels}
        payUi={{
          token: "tok",
          methods: ["mercadopago", "transfer"],
          transferInstructions: null,
          alternatives: [],
          whatsappUrl: "",
          contactEmail: "",
          actionLabels: {
            flow: "Pagar con Flow",
            mercadoPago: "Pagar con Mercado Pago",
            transfer: "Transferencia",
            transferAskInstitute:
              "El instituto aún no publicó los datos bancarios. Solicita los datos de transferencia al instituto.",
            transferHint: "Sube el comprobante",
            uploadButton: "Enviar comprobante",
            pickSection: "Elegí",
            error: "Error",
            receiptOk: "Ok",
            cash: "Ya pagué con efectivo, avisar",
            cashTitle: "Efectivo",
            online: "Pagar online",
            uploadChoice: "Subir comprobante de transferencia o pago",
            chooseFile: "Elegir archivo",
            onlineEmpty: "El pago online no está disponible.",
            cashOk: "Avisamos al instituto.",
            chooseLead: "Elige una forma de pago.",
          },
        }}
      />,
    );
    expect(screen.queryByText(/cupos se pueden acabar/)).not.toBeInTheDocument();
    expect(screen.getByText("Elige una forma de pago.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Pagar online/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Efectivo/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Transferencia/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ya pagué con efectivo, avisar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pagar con Mercado Pago" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Pagar online/ }));
    expect(screen.getByRole("button", { name: "Pagar con Mercado Pago" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pagar con Flow" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Efectivo/ }));
    expect(screen.getByRole("button", { name: "Ya pagué con efectivo, avisar" })).toBeInTheDocument();
  });

  it("shows the cash notice and leaves the pay choices hidden", () => {
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        context={{ ...base, familyClaim: "cash" }}
        sectionIsFull={false}
        homeHref="/es"
        labels={{ ...labels, cashOk: "Avisamos al instituto.", leaving: "Te llevamos al inicio." }}
        payUi={{
          token: "tok",
          methods: ["mercadopago"],
          transferInstructions: null,
          alternatives: [],
          whatsappUrl: "",
          contactEmail: "",
          actionLabels: {
            flow: "Flow",
            mercadoPago: "MP",
            transfer: "T",
            transferHint: "",
            uploadButton: "Enviar",
            pickSection: "Elegí",
            error: "Error",
            receiptOk: "Ok",
            cash: "Ya pagué con efectivo, avisar",
            online: "Pagar online",
            uploadChoice: "Subir",
          },
        }}
      />,
    );
    expect(screen.getByText("Avisamos al instituto.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ya pagué con efectivo, avisar" })).not.toBeInTheDocument();
  });

  it("shows transfer instructions when transfer is the only method", async () => {
    const user = userEvent.setup();
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        context={base}
        sectionIsFull={false}
        labels={labels}
        payUi={{
          token: "tok",
          methods: ["transfer"],
          transferInstructions: "Banco Estado 123",
          alternatives: [],
          whatsappUrl: "",
          contactEmail: "",
          actionLabels: {
            flow: "Flow",
            mercadoPago: "MP",
            transfer: "Transferencia bancaria",
            transferHint: "Sube el comprobante",
            transferWhere: "Dónde transferir",
            uploadButton: "Enviar comprobante",
            chooseFile: "Elegir archivo",
            pickSection: "Elegí",
            error: "Error",
            receiptOk: "Ok",
            cash: "Ya pagué con efectivo, avisar",
            cashTitle: "Efectivo",
            online: "Pagar online",
            uploadChoice: "Subir comprobante",
            onlineEmpty: "Sin pago online",
            chooseLead: "Elige una forma de pago.",
          },
        }}
      />,
    );
    expect(screen.queryByText("Banco Estado 123")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Transferencia bancaria/ }));
    expect(screen.getByText("Dónde transferir")).toBeInTheDocument();
    expect(screen.getByText("Banco Estado 123")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar comprobante" })).toBeInTheDocument();
  });

  it("shows the offer and hides pay methods until they accept", () => {
    render(
      <RegistrationMatriculaPayScreen
        locale="es"
        studentName="Ana Pérez"
        sectionLabel="A2 Mañana"
        proposedSectionLabel="B1 Tarde"
        context={{
          ...base,
          intakeState: "offer_pending",
          preferredSectionId: "sec-1",
          proposedSectionId: "sec-2",
        }}
        sectionIsFull={true}
        labels={{
          ...labels,
          offerLead: "El horario de {{original}} se llenó. Te proponemos {{proposed}}.",
          offerAccept: "Aceptar este horario",
          offerGone: "esa propuesta también se llenó",
        }}
        payUi={{
          token: "tok",
          methods: ["flow"],
          transferInstructions: null,
          alternatives: [{ id: "sec-3", label: "C1 Noche" }],
          whatsappUrl: "",
          contactEmail: "",
          actionLabels: {
            flow: "Flow",
            mercadoPago: "MP",
            transfer: "T",
            transferHint: "",
            uploadButton: "Enviar",
            pickSection: "Elegí",
            error: "Error",
            receiptOk: "Ok",
            acceptOffer: "Aceptar este horario",
          },
        }}
      />,
    );
    expect(screen.getByText(/Te proponemos B1 Tarde/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aceptar este horario" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Flow" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "C1 Noche" })).toBeInTheDocument();
  });

  it("lists bundle lines and hides pay when the quote needs review", () => {
    render(
      <RegistrationMatriculaPayScreen
        locale="en"
        studentName="Ana Pérez"
        sectionLabel="W1, W2"
        context={base}
        sectionIsFull={false}
        labels={labels}
        bundlePay={{
          kind: "bundle",
          status: "needs_review",
          amountDue: 0,
          currency: "CLP",
          classDate: null,
          lines: [
            { sectionId: "w1", sectionName: "W1", amount: 0, state: "needs_review" },
            { sectionId: "w4", sectionName: "W4", amount: 0, state: "included" },
          ],
        }}
        bundleLabels={{
          linesTitle: "Classes",
          included: "Included",
          pricePending: "Pending price",
          amountDue: "Amount due now",
          review: "Wait for our email.",
          nothingDue: "Nothing to pay now.",
          dropInDate: "Class date: {date}",
        }}
        payUi={{
          token: "tok",
          methods: ["flow"],
          transferInstructions: null,
          alternatives: [{ id: "sec-3", label: "C1 Noche" }],
          whatsappUrl: "",
          contactEmail: "",
          actionLabels: {
            flow: "Flow",
            mercadoPago: "MP",
            transfer: "T",
            transferHint: "",
            uploadButton: "Enviar",
            pickSection: "Elegí",
            error: "Error",
            receiptOk: "Ok",
          },
        }}
      />,
    );
    expect(screen.getByText("W1")).toBeInTheDocument();
    expect(screen.getByText("Included")).toBeInTheDocument();
    expect(screen.getByText("Wait for our email.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Flow" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "C1 Noche" })).not.toBeInTheDocument();
  });

  it("keeps a rejected gateway message on a priced bundle quote", () => {
    render(
      <RegistrationMatriculaPayScreen
        locale="en"
        studentName="Ana Pérez"
        sectionLabel="W1"
        context={base}
        sectionIsFull={false}
        result="rejected"
        labels={{
          ...labels,
          gatewayRejected: "The payment was not confirmed.",
        }}
        bundlePay={{
          kind: "bundle",
          status: "priced",
          amountDue: 30000,
          currency: "CLP",
          classDate: null,
          lines: [{ sectionId: "w1", sectionName: "W1", amount: 30000, state: "priced" }],
        }}
        bundleLabels={{
          linesTitle: "Classes",
          included: "Included",
          pricePending: "Pending price",
          amountDue: "Amount due",
          review: "Wait for our email.",
          nothingDue: "Nothing to pay now.",
          dropInDate: "Class date: {date}",
        }}
      />,
    );
    expect(screen.getByText("The payment was not confirmed.")).toBeInTheDocument();
  });
});
