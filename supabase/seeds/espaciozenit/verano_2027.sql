-- Manual seed for Espacio Zenit only. This file is not a migration.
--
-- Run it once on the Espacio Zenit database, after these two steps:
--   1. Apply supabase/migrations/283_cohort_bundle_pricing.sql.
--   2. Deploy the code that reads the bundle price plan.
--
-- The seed creates the cohort "Verano 2027", its 24 sections, and the only
-- bundle price plan. Then it makes the cohort current and opens web registration.
-- One DO block runs all steps. If one step fails, the database saves nothing.
--
-- A second run changes nothing. Staff edits stay in place.
--
-- Staff create the five program sections later in the admin panel:
-- Danza Infantil, Danza Juvenil, Compañía HHK Pro, Compañía Mini Kids, and
-- Zenit Technique. Assign each one to its group in the pricing tab.
-- Set Zenit Technique to include "Danza Contemporánea (Adultos)".
--
-- dayOfWeek: 0 = Sunday ... 6 = Saturday.

DO $$
DECLARE
  v_actor uuid := '91e67d91-7c8c-455a-a47e-6c1a55483560';
  v_emilia uuid := '37f6e2ef-19b4-4ae0-90d4-b75fc95ffb98';
  v_sofia uuid := 'ad44f002-8f41-49fb-934c-f78055bfab5d';
  v_daniela uuid := '5b9031f5-3ac4-4a30-ad41-3382e53291cd';
  v_valentina uuid := 'f3f666b6-b5ee-4c04-ab93-7ae5355d32ba';
  v_camila uuid := 'fb0530f9-767c-4164-aae6-6217bf8cde46';
  v_jose uuid := '3d93ba7a-e377-4c20-8f00-331cc7d54544';
  v_constanza uuid := '15c3bce3-9ef4-4bd6-955c-51588e6b9cf9';
  v_start date := '2027-01-04';
  v_end date := '2027-02-26';
  v_source text := 'seeds/espaciozenit/verano_2027.sql';
  v_cohort uuid;
  v_previous uuid;
  v_plan uuid;
  v_workshops uuid;
  v_section uuid;
  v_slots jsonb;
  v_old jsonb;
  r record;
BEGIN
  -- The 2026 cohort id exists only in the Espacio Zenit database.
  IF NOT EXISTS (
    SELECT 1 FROM public.academic_cohorts WHERE id = 'c4609314-e6ef-405a-ab45-2819bf3a2d40'
  ) THEN
    RAISE EXCEPTION 'verano_2027.sql is only for the Espacio Zenit database.';
  END IF;

  LOCK TABLE public.cohort_bundle_price_plans IN EXCLUSIVE MODE;
  SELECT c.id INTO v_cohort
  FROM public.academic_cohorts c
  WHERE c.slug = 'verano-2027' OR lower(btrim(c.name)) = 'verano 2027'
  LIMIT 1;

  IF EXISTS (SELECT 1 FROM public.cohort_bundle_price_plans) THEN
    IF EXISTS (SELECT 1 FROM public.cohort_bundle_price_plans WHERE cohort_id = v_cohort) THEN
      RAISE NOTICE 'Verano 2027 already has its plan. Nothing changed.';
      RETURN;
    END IF;
    RAISE EXCEPTION 'Another cohort already owns the bundle price plan.';
  END IF;
  IF v_cohort IS NOT NULL THEN
    RAISE EXCEPTION 'A cohort named Verano 2027 already exists without a plan. Check it first.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_actor AND role = 'admin') THEN
    RAISE EXCEPTION 'The audit actor % is not an admin.', v_actor;
  END IF;
  IF (
    SELECT count(*) FROM public.profiles
    WHERE id IN (v_emilia, v_sofia, v_daniela, v_valentina, v_camila, v_jose, v_constanza)
      AND role IN ('teacher', 'admin')
  ) <> 7 THEN
    RAISE EXCEPTION 'A teacher in this seed is missing or cannot lead a section.';
  END IF;

  INSERT INTO public.academic_cohorts (
    name, slug, starts_on, ends_on, is_current,
    default_enrollment_fee_amount, default_monthly_fee, offers_trial, trial_fee_amount
  ) VALUES (
    'Verano 2027', 'verano-2027', v_start, v_end, false,
    NULL, NULL, false, 0
  ) RETURNING id INTO v_cohort;

  INSERT INTO public.system_config_audit (actor_id, action, resource_type, resource_id, payload)
  VALUES (v_actor, 'academic_cohort_created', 'academic_cohort', v_cohort::text, jsonb_build_object(
    'name', 'Verano 2027', 'charges_enrollment_fee', false, 'charges_monthly_fee', false,
    'copied_from', NULL, 'copy_students', false, 'source', v_source
  ));

  INSERT INTO public.cohort_bundle_price_plans (cohort_id, currency, is_active, drop_in_amount, allow_discount_request)
  VALUES (v_cohort, 'CLP', true, 9000, true)
  RETURNING id INTO v_plan;

  INSERT INTO public.cohort_bundle_price_groups
    (plan_id, name, description, role, count_unit, tiers, addon_amount, review_with_other_programs, position)
  VALUES
    (v_plan, 'Talleres', 'Cada horario semanal equivale a 4 clases.', 'addon', 'weekly_slot',
      '[{"units":1,"amount":30000},{"units":2,"amount":48000},{"units":3,"amount":67000},{"units":4,"amount":80000}]',
      15000, false, 0),
    (v_plan, 'Formativos 16 horas', 'Danza Infantil, Danza Juvenil y Compañía HHK Pro.', 'program', 'section',
      '[{"units":1,"amount":65000},{"units":2,"amount":97500}]', NULL, false, 1),
    (v_plan, 'Compañía Mini Kids', 'Martes y jueves, 8 horas.', 'program', 'section',
      '[{"units":1,"amount":48000}]', NULL, true, 2),
    (v_plan, 'Zenit Technique', 'Martes y jueves, 14 horas mensuales. Incluye Danza Contemporánea del jueves.',
      'program', 'section', '[{"units":1,"amount":55000}]', NULL, true, 3);

  SELECT id INTO v_workshops FROM public.cohort_bundle_price_groups
  WHERE plan_id = v_plan AND name = 'Talleres';

  FOR r IN
    SELECT * FROM (VALUES
      ('HHK Inicial (4–7) - Lunes', 1, '10:00', '11:00', v_emilia),
      ('HHK Inicial (4–7) - Miércoles', 3, '10:00', '11:00', v_daniela),
      ('Pre Ballet (4–7) - Lunes', 1, '11:00', '12:00', v_emilia),
      ('Pre Ballet (4–7) - Miércoles', 3, '11:00', '12:00', v_emilia),
      ('Pre Ballet (4–7) - Martes', 2, '17:00', '18:00', v_sofia),
      ('K-Pop Kids (8–11) - Lunes', 1, '17:30', '18:30', v_emilia),
      ('K-Pop Kids (8–11) - Miércoles', 3, '17:30', '18:30', v_emilia),
      ('Hip Hop Teens (12–17) - Miércoles', 3, '16:00', '17:30', v_emilia),
      ('Hip Hop Teens (12–17) - Viernes', 5, '16:00', '17:30', v_emilia),
      ('Laboratorio de Arte (8–11) - Martes', 2, '13:00', '14:30', v_emilia),
      ('Laboratorio de Arte (8–11) - Jueves', 4, '13:00', '14:30', v_emilia),
      ('Taller de Rap (8+)', 5, '11:00', '13:00', v_emilia),
      ('Urbano (Todas edades)', 1, '19:30', '21:00', v_jose),
      ('Hip Hop (Adultos)', 3, '18:30', '20:00', v_emilia),
      ('Salsa (Adultos)', 3, '20:00', '21:30', v_emilia),
      ('Baile Entretenido (Adultos)', 5, '10:00', '11:00', v_valentina),
      ('Ballet desde la Base (Adultos)', 5, '17:30', '19:00', v_constanza),
      ('Reggaetón (Adultos)', 5, '19:00', '20:30', v_emilia),
      ('Urbano Kids (8–11)', 1, '16:30', '17:30', v_emilia),
      ('Teatro Infantil (8–11)', 5, '14:00', '16:00', v_emilia),
      ('K-Pop Teens (12–17)', 1, '18:30', '19:30', v_emilia),
      ('Danza Contemporánea (Adultos)', 4, '18:30', '20:00', v_camila),
      ('Hip Hop Kids Abierto (5 años en adelante)', 4, '17:00', '18:15', v_emilia),
      ('Flexibilidad (12+)', 4, '11:00', '12:00', v_emilia)
    ) AS t(name, day, starts, ends, teacher)
  LOOP
    v_slots := jsonb_build_array(jsonb_build_object(
      'dayOfWeek', r.day, 'startTime', r.starts, 'endTime', r.ends
    ));

    INSERT INTO public.academic_sections (
      cohort_id, name, teacher_id, starts_on, ends_on, schedule_slots, max_students,
      allow_advance_monthly_payment, monthly_fee_charge_mode, enrollment_fee_amount
    ) VALUES (
      v_cohort, r.name, r.teacher, v_start, v_end, v_slots, 30,
      true, 'full_month_fee', NULL
    ) RETURNING id INTO v_section;

    INSERT INTO public.cohort_bundle_price_sections (section_id, plan_id, group_id, drop_in_enabled)
    VALUES (v_section, v_plan, v_workshops, true);

    INSERT INTO public.system_config_audit (actor_id, action, resource_type, resource_id, payload)
    VALUES (v_actor, 'academic_section_created', 'academic_section', v_section::text, jsonb_build_object(
      'cohort_id', v_cohort, 'name', r.name, 'teacher_id', r.teacher,
      'starts_on', v_start, 'ends_on', v_end, 'max_students', 30,
      'schedule_slots', v_slots, 'source', v_source
    ));
  END LOOP;

  INSERT INTO public.system_config_audit (actor_id, action, resource_type, resource_id, payload)
  VALUES (v_actor, 'bundle_price_plan_created', 'cohort_bundle_price_plan', v_plan::text, jsonb_build_object(
    'cohort_id', v_cohort, 'currency', 'CLP', 'drop_in_amount', 9000,
    'groups', 4, 'sections', 24, 'source', v_source
  ));

  SELECT id INTO v_previous FROM public.academic_cohorts WHERE is_current LIMIT 1;
  UPDATE public.academic_cohorts SET is_current = false WHERE is_current;
  UPDATE public.academic_cohorts SET is_current = true WHERE id = v_cohort;
  INSERT INTO public.system_config_audit (actor_id, action, resource_type, resource_id, payload)
  VALUES (v_actor, 'academic_cohort_set_current', 'academic_cohort', v_cohort::text, jsonb_build_object(
    'previous_cohort_id', v_previous, 'source', v_source
  ));

  -- This cohort has no trial class. The public site shows only the reserve button.
  FOR r IN
    SELECT * FROM (VALUES
      ('registration_cohort_id', to_jsonb(v_cohort::text), jsonb_build_object('cohortId', v_cohort)),
      ('inscriptions_enabled', 'true'::jsonb, jsonb_build_object('value', true)),
      ('public_cta_mode', '"reserve"'::jsonb, jsonb_build_object('value', 'reserve'))
    ) AS t(key, value, payload)
  LOOP
    v_old := NULL;
    SELECT value INTO v_old FROM public.site_settings WHERE key = r.key;
    CONTINUE WHEN v_old = r.value;
    INSERT INTO public.site_settings (key, value, updated_at) VALUES (r.key, r.value, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
    INSERT INTO public.system_config_audit (actor_id, action, resource_type, resource_id, payload)
    VALUES (v_actor, 'site_settings_upsert', 'site_settings', r.key,
      r.payload || jsonb_build_object('previous', v_old, 'source', v_source));
  END LOOP;
END $$;
