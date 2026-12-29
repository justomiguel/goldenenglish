insert into public.platform_changelog_entries (
  id, published_on, area, title_es, title_en, title_pt, summary_es, summary_en, summary_pt, position
) values (
  'institute-ga-measurement-id', '2026-12-29', 'admin',
  'Google Analytics por instituto',
  'Google Analytics per institute',
  'Google Analytics por instituto',
  'En CentroListo puedes pegar el ID de medición de cada sitio. La web de ese dominio lo usa en la siguiente visita.',
  'In CentroListo you can paste each site measurement id. That domain uses it on the next visit.',
  'No CentroListo você pode colar o ID de medição de cada site. Esse domínio o usa na próxima visita.',
  0
) on conflict (id) do nothing;
