insert into public.platform_changelog_entries (
  id, published_on, area, title_es, title_en, title_pt, summary_es, summary_en, summary_pt, position
) values (
  'registration-live-document-lookup', '2026-12-30', 'registrations',
  'Inscripción sin el paso Continuar',
  'Registration without the Continue step',
  'Inscrição sem a etapa Continuar',
  'El formulario busca los datos mientras la persona escribe el documento y muestra todos los campos desde el inicio.',
  'The form looks up the details while the person types the document, and it shows all fields from the start.',
  'O formulário busca os dados enquanto a pessoa digita o documento e mostra todos os campos desde o início.',
  0
), (
  'student-ficha-after-registration', '2026-12-30', 'academic',
  'Ficha del alumno después de la inscripción',
  'Student form after registration',
  'Ficha do aluno depois da inscrição',
  'En los institutos que usan ficha, la inscripción pide solo los datos básicos. El alumno, su tutor o un administrador completa la ficha después, si quiere.',
  'In institutes that use the student form, registration asks only for basic details. The student, the tutor, or an admin can complete the form later.',
  'Nos institutos que usam a ficha, a inscrição pede só os dados básicos. O aluno, o responsável ou um administrador pode preencher a ficha depois.',
  0
) on conflict (id) do nothing;
