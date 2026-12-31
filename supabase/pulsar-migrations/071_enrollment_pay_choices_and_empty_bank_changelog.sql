insert into public.platform_changelog_entries (
  id, published_on, area, title_es, title_en, title_pt, summary_es, summary_en, summary_pt, position
) values (
  'enrollment-pay-choice-accordion', '2026-12-31', 'registrations',
  'Elige una forma de pago de ingreso',
  'Choose one enrollment pay method',
  'Escolhe uma forma de pagamento de ingresso',
  'La página de pago de ingreso muestra una opción a la vez: online, transferencia o efectivo.',
  'The enrollment pay page shows one option at a time: online, transfer, or cash.',
  'A página de pagamento de ingresso mostra uma opção de cada vez: online, transferência ou numerário.',
  0
), (
  'empty-bank-ask-institute', '2026-12-31', 'finance',
  'Aviso cuando faltan los datos bancarios',
  'Notice when bank details are missing',
  'Aviso quando faltam os dados bancários',
  'Si el instituto aún no publicó los datos de transferencia, la familia ve un aviso para pedirlos al instituto.',
  'If the institute has not published transfer details yet, the family sees a notice to ask the institute for them.',
  'Se o instituto ainda não publicou os dados de transferência, a família vê um aviso para os pedir ao instituto.',
  0
), (
  'shared-schema-fleet-bind', '2026-12-31', 'admin',
  'Lectura de institutos en esquema compartido',
  'Shared-schema institute reads',
  'Leitura de institutos em esquema partilhado',
  'El panel de CentroListo lee cada instituto de esquema compartido en su propio esquema.',
  'The CentroListo panel reads each shared-schema institute from that institute schema.',
  'O painel do CentroListo lê cada instituto de esquema partilhado no esquema desse instituto.',
  0
) on conflict (id) do nothing;
