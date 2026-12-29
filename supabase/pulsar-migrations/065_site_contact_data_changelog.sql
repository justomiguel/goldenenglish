insert into public.platform_changelog_entries (
  id, published_on, area, title_es, title_en, title_pt, summary_es, summary_en, summary_pt, position
) values (
  'site-contact-data', '2026-12-29', 'site',
  'Datos del sitio en un solo lugar',
  'Site data in one place',
  'Dados do site num só lugar',
  'Instituto abre Datos del sitio para cambiar nombre, logo, contacto y redes. La landing muestra el icono de cada red con URL.',
  'Institute opens Site data to change the name, logo, contact, and networks. The landing shows each network icon that has a URL.',
  'O instituto abre Dados do site para mudar o nome, o logótipo, o contacto e as redes. A landing mostra o ícone de cada rede com URL.',
  0
) on conflict (id) do nothing;
