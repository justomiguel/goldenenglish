insert into public.platform_changelog_entries (
  id, published_on, area, title_es, title_en, title_pt, summary_es, summary_en, summary_pt, position
) values (
  'nago-gallery-capoeira-me-chama-2026', '2026-12-29', 'site',
  'Galería Capoeira Me Chama 2026',
  'Capoeira Me Chama 2026 gallery',
  'Galeria Capoeira Me Chama 2026',
  'La landing de Nagô muestra primero las fotos y los videos de Capoeira Me Chama 2026.',
  'The Nagô landing shows the Capoeira Me Chama 2026 photos and videos first.',
  'A landing da Nagô mostra primeiro as fotos e os vídeos de Capoeira Me Chama 2026.',
  0
) on conflict (id) do nothing;
