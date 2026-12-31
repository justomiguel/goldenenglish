-- Manual seed for Capoeira Nagô only. This file is not a migration.
--
-- Run it once on the Nagô database, after these two steps:
--   1. Apply supabase/migrations/284_profiles_student_ficha.sql.
--   2. Deploy the short registration form.
--
-- The seed creates the cohort "Escuela de Verano 2027", its 12 sections, and the
-- only bundle price plan. Then it makes the cohort current and opens web registration.
-- One DO block runs all steps. If one step fails, the database saves nothing.
--
-- A second run changes nothing. Staff edits stay in place.
--
-- One section is one week with one day length. Each week has its own dates.
-- The tiers are the flyer totals: 2 weeks 5% off, 3 weeks 10% off, 4 weeks 15% off.
-- The 5% for a sibling is not automatic. The family asks for it and staff set the total.
-- This seed does not change payment keys, transfer text, or the 2026 cohort data.
--
-- dayOfWeek: 0 = Sunday ... 6 = Saturday.

DO $$
DECLARE
  v_source text := 'seeds/nago/verano_2027.sql';
  v_base uuid;
  v_teacher uuid;
  v_actor uuid;
  v_cohort uuid;
  v_previous uuid;
  v_plan uuid;
  v_group uuid;
  v_section uuid;
  v_name text;
  v_slots jsonb;
  v_old jsonb;
  g record;
  w record;
  r record;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.site_themes WHERE template_kind::text = 'nago'
  ) THEN
    RAISE EXCEPTION 'verano_2027.sql is only for the Nagô database.';
  END IF;
  SELECT id INTO v_base FROM public.academic_cohorts WHERE slug = 'nunoa-2026';
  IF v_base IS NULL THEN
    RAISE EXCEPTION 'The cohort nunoa-2026 is missing. This is not the Nagô database.';
  END IF;

  LOCK TABLE public.cohort_bundle_price_plans IN EXCLUSIVE MODE;
  SELECT c.id INTO v_cohort
  FROM public.academic_cohorts c
  WHERE c.slug = 'verano-2027' OR lower(btrim(c.name)) = 'escuela de verano 2027'
  LIMIT 1;

  IF EXISTS (SELECT 1 FROM public.cohort_bundle_price_plans) THEN
    IF EXISTS (SELECT 1 FROM public.cohort_bundle_price_plans WHERE cohort_id = v_cohort) THEN
      RAISE NOTICE 'Escuela de Verano 2027 already has its plan. Nothing changed.';
      RETURN;
    END IF;
    RAISE EXCEPTION 'Another cohort already owns the bundle price plan.';
  END IF;
  IF v_cohort IS NOT NULL THEN
    RAISE EXCEPTION 'A cohort named Escuela de Verano 2027 already exists without a plan. Check it first.';
  END IF;

  -- The person who leads most 2026 sections also leads the summer sections.
  SELECT s.teacher_id INTO v_teacher
  FROM public.academic_sections s
  JOIN public.profiles p ON p.id = s.teacher_id AND p.role IN ('teacher', 'admin')
  WHERE s.cohort_id = v_base
  GROUP BY s.teacher_id
  ORDER BY count(*) DESC, s.teacher_id
  LIMIT 1;
  IF v_teacher IS NULL THEN
    RAISE EXCEPTION 'The 2026 sections have no teacher or admin to lead the summer sections.';
  END IF;

  SELECT p.id INTO v_actor
  FROM public.profiles p
  WHERE p.role = 'admin'
  ORDER BY (p.id = v_teacher) DESC, p.created_at
  LIMIT 1;
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'There is no admin profile for the audit rows.';
  END IF;

  INSERT INTO public.academic_cohorts (
    name, slug, starts_on, ends_on, is_current,
    default_enrollment_fee_amount, default_monthly_fee, offers_trial, trial_fee_amount
  ) VALUES (
    'Escuela de Verano 2027', 'verano-2027', '2027-01-04', '2027-01-29', false,
    NULL, NULL, false, 0
  ) RETURNING id INTO v_cohort;

  INSERT INTO public.system_config_audit (actor_id, action, resource_type, resource_id, payload)
  VALUES (v_actor, 'academic_cohort_created', 'academic_cohort', v_cohort::text, jsonb_build_object(
    'name', 'Escuela de Verano 2027', 'charges_enrollment_fee', false, 'charges_monthly_fee', false,
    'copied_from', NULL, 'copy_students', false, 'source', v_source
  ));

  INSERT INTO public.cohort_bundle_price_plans (cohort_id, currency, is_active, drop_in_amount, allow_discount_request)
  VALUES (v_cohort, 'CLP', true, NULL, true)
  RETURNING id INTO v_plan;

  FOR g IN
    SELECT * FROM (VALUES
      (0, 'Media jornada AM', 'Lunes a viernes, 09:00 a 13:00. Precio por semanas.', '09:00', '13:00',
        '[{"units":1,"amount":80000},{"units":2,"amount":152000},{"units":3,"amount":216000},{"units":4,"amount":272000}]'::jsonb),
      (1, 'Media jornada PM', 'Lunes a viernes, 14:00 a 18:00. Precio por semanas.', '14:00', '18:00',
        '[{"units":1,"amount":80000},{"units":2,"amount":152000},{"units":3,"amount":216000},{"units":4,"amount":272000}]'::jsonb),
      (2, 'Jornada completa', 'Lunes a viernes, 09:00 a 18:00. Precio por semanas.', '09:00', '18:00',
        '[{"units":1,"amount":150000},{"units":2,"amount":285000},{"units":3,"amount":405000},{"units":4,"amount":510000}]'::jsonb)
    ) AS t(pos, name, description, starts, ends, tiers)
    ORDER BY pos
  LOOP
    INSERT INTO public.cohort_bundle_price_groups
      (plan_id, name, description, role, count_unit, tiers, addon_amount, review_with_other_programs, position)
    VALUES (v_plan, g.name, g.description, 'program', 'section', g.tiers, NULL, false, g.pos)
    RETURNING id INTO v_group;

    SELECT jsonb_agg(jsonb_build_object(
      'dayOfWeek', d, 'startTime', g.starts, 'endTime', g.ends
    ) ORDER BY d) INTO v_slots
    FROM generate_series(1, 5) AS d;

    FOR w IN
      SELECT * FROM (VALUES
        ('Semana 1 (4 al 8 de enero)', '2027-01-04'::date, '2027-01-08'::date),
        ('Semana 2 (11 al 15 de enero)', '2027-01-11'::date, '2027-01-15'::date),
        ('Semana 3 (18 al 22 de enero)', '2027-01-18'::date, '2027-01-22'::date),
        ('Semana 4 (25 al 29 de enero)', '2027-01-25'::date, '2027-01-29'::date)
      ) AS t(label, starts_on, ends_on)
      ORDER BY starts_on
    LOOP
      v_name := w.label || ' · ' || g.name;

      INSERT INTO public.academic_sections (
        cohort_id, name, teacher_id, starts_on, ends_on, schedule_slots, max_students, room_label,
        allow_advance_monthly_payment, monthly_fee_charge_mode, enrollment_fee_amount
      ) VALUES (
        v_cohort, v_name, v_teacher, w.starts_on, w.ends_on, v_slots, 16, 'Tegualda 1571, Ñuñoa',
        true, 'full_month_fee', NULL
      ) RETURNING id INTO v_section;

      INSERT INTO public.cohort_bundle_price_sections (section_id, plan_id, group_id, drop_in_enabled)
      VALUES (v_section, v_plan, v_group, false);

      INSERT INTO public.system_config_audit (actor_id, action, resource_type, resource_id, payload)
      VALUES (v_actor, 'academic_section_created', 'academic_section', v_section::text, jsonb_build_object(
        'cohort_id', v_cohort, 'name', v_name, 'teacher_id', v_teacher,
        'starts_on', w.starts_on, 'ends_on', w.ends_on, 'max_students', 16,
        'schedule_slots', v_slots, 'source', v_source
      ));
    END LOOP;
  END LOOP;

  INSERT INTO public.system_config_audit (actor_id, action, resource_type, resource_id, payload)
  VALUES (v_actor, 'bundle_price_plan_created', 'cohort_bundle_price_plan', v_plan::text, jsonb_build_object(
    'cohort_id', v_cohort, 'currency', 'CLP', 'drop_in_amount', NULL,
    'groups', 3, 'sections', 12, 'source', v_source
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
