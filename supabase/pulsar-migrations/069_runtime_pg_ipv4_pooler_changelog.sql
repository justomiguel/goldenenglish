insert into public.platform_changelog_entries (
  id, published_on, area, title_es, title_en, title_pt, summary_es, summary_en, summary_pt, position
) values (
  'runtime-pg-ipv4-pooler', '2026-12-29', 'admin',
  'Guardado de institutos en CentroListo',
  'Institute save on CentroListo',
  'Salvamento de institutos no CentroListo',
  'Al guardar un instituto, CentroListo vuelve a abrir la base de control y completa el guardado.',
  'When you save an institute, CentroListo opens the control database again and finishes the save.',
  'Ao salvar um instituto, o CentroListo volta a abrir o banco de controle e conclui o salvamento.',
  0
) on conflict (id) do nothing;
