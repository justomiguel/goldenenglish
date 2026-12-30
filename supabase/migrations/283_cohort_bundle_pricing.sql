-- Bundle pricing for one cohort. Additive. These tables stay empty.
-- Only an institute seed inserts the single plan row. No app path inserts it.

CREATE TABLE IF NOT EXISTS public.cohort_bundle_price_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid NOT NULL UNIQUE REFERENCES public.academic_cohorts (id) ON DELETE RESTRICT,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  is_active boolean NOT NULL DEFAULT true,
  drop_in_amount numeric(12,2) CHECK (drop_in_amount IS NULL OR drop_in_amount > 0),
  allow_discount_request boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- At most one plan in this schema.
CREATE UNIQUE INDEX IF NOT EXISTS cohort_bundle_price_plans_single
  ON public.cohort_bundle_price_plans ((true));

CREATE TABLE IF NOT EXISTS public.cohort_bundle_price_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.cohort_bundle_price_plans (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  description text CHECK (description IS NULL OR length(description) <= 200),
  role text NOT NULL CHECK (role IN ('program', 'addon')),
  count_unit text NOT NULL CHECK (count_unit IN ('weekly_slot', 'section')),
  tiers jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tiers) = 'array'),
  addon_amount numeric(12,2) CHECK (addon_amount IS NULL OR (addon_amount >= 0 AND role = 'addon')),
  review_with_other_programs boolean NOT NULL DEFAULT false,
  position int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cohort_bundle_price_groups_plan_idx
  ON public.cohort_bundle_price_groups (plan_id);

CREATE TABLE IF NOT EXISTS public.cohort_bundle_price_sections (
  section_id uuid PRIMARY KEY REFERENCES public.academic_sections (id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.cohort_bundle_price_plans (id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.cohort_bundle_price_groups (id) ON DELETE SET NULL,
  drop_in_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cohort_bundle_price_sections_group_idx
  ON public.cohort_bundle_price_sections (group_id);
CREATE INDEX IF NOT EXISTS cohort_bundle_price_sections_plan_idx
  ON public.cohort_bundle_price_sections (plan_id);

CREATE TABLE IF NOT EXISTS public.cohort_bundle_included_sections (
  plan_id uuid NOT NULL REFERENCES public.cohort_bundle_price_plans (id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.academic_sections (id) ON DELETE CASCADE,
  included_section_id uuid NOT NULL REFERENCES public.academic_sections (id) ON DELETE CASCADE,
  PRIMARY KEY (section_id, included_section_id),
  CHECK (section_id <> included_section_id)
);
CREATE INDEX IF NOT EXISTS cohort_bundle_included_target_idx
  ON public.cohort_bundle_included_sections (included_section_id);
CREATE INDEX IF NOT EXISTS cohort_bundle_included_plan_idx
  ON public.cohort_bundle_included_sections (plan_id);

CREATE TABLE IF NOT EXISTS public.registration_bundle_quotes (
  registration_id uuid PRIMARY KEY REFERENCES public.registrations (id) ON DELETE CASCADE,
  cohort_id uuid NOT NULL REFERENCES public.academic_cohorts (id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'bundle' CHECK (kind IN ('bundle', 'drop_in')),
  status text NOT NULL CHECK (status IN ('priced', 'needs_review')),
  section_ids uuid[] NOT NULL CHECK (cardinality(section_ids) > 0),
  year int NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  month int NOT NULL CHECK (month BETWEEN 1 AND 12),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  monthly_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (monthly_total >= 0),
  amount_due numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount_due >= 0),
  lines jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(lines) = 'array'),
  reasons text[] NOT NULL DEFAULT '{}',
  notes text CHECK (notes IS NULL OR length(notes) <= 500),
  discount_requested boolean NOT NULL DEFAULT false,
  agreed_total numeric(12,2) CHECK (agreed_total IS NULL OR agreed_total >= 0),
  agreed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  class_date date,
  student_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  captured_at timestamptz,
  created_enrollment_ids uuid[] NOT NULL DEFAULT '{}',
  created_payment_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS registration_bundle_quotes_student_idx
  ON public.registration_bundle_quotes (student_id);
CREATE INDEX IF NOT EXISTS registration_bundle_quotes_cohort_idx
  ON public.registration_bundle_quotes (cohort_id);

CREATE TABLE IF NOT EXISTS public.student_bundle_agreements (
  student_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  cohort_id uuid NOT NULL REFERENCES public.academic_cohorts (id) ON DELETE CASCADE,
  section_key text NOT NULL,
  total numeric(12,2) NOT NULL CHECK (total >= 0),
  agreed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, cohort_id, section_key)
);
CREATE INDEX IF NOT EXISTS student_bundle_agreements_cohort_idx
  ON public.student_bundle_agreements (cohort_id);

CREATE TABLE IF NOT EXISTS public.student_bundle_month_charges (
  student_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.academic_sections (id) ON DELETE CASCADE,
  cohort_id uuid NOT NULL REFERENCES public.academic_cohorts (id) ON DELETE CASCADE,
  year int NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  month int NOT NULL CHECK (month BETWEEN 1 AND 12),
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  state text NOT NULL CHECK (state IN ('priced', 'included', 'needs_review')),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, section_id, year, month)
);
CREATE INDEX IF NOT EXISTS student_bundle_month_charges_section_idx
  ON public.student_bundle_month_charges (section_id, year, month);
CREATE INDEX IF NOT EXISTS student_bundle_month_charges_cohort_idx
  ON public.student_bundle_month_charges (cohort_id);

CREATE TABLE IF NOT EXISTS public.student_bundle_sync_state (
  student_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  cohort_id uuid NOT NULL REFERENCES public.academic_cohorts (id) ON DELETE CASCADE,
  version bigint NOT NULL DEFAULT 1,
  synced_version bigint NOT NULL DEFAULT 0,
  stale boolean GENERATED ALWAYS AS (synced_version < version) STORED,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, cohort_id)
);
CREATE INDEX IF NOT EXISTS student_bundle_sync_state_stale_idx
  ON public.student_bundle_sync_state (cohort_id) WHERE synced_version < version;

CREATE TABLE IF NOT EXISTS public.drop_in_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL UNIQUE REFERENCES public.registrations (id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.academic_sections (id) ON DELETE CASCADE,
  class_date date NOT NULL,
  person_key text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  status text NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'paid', 'attended', 'absent', 'cancelled')),
  payment_method text CHECK (payment_method IS NULL OR payment_method IN ('cash', 'transfer', 'card', 'gateway', 'other')),
  paid_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS drop_in_bookings_section_date_idx
  ON public.drop_in_bookings (section_id, class_date);
CREATE UNIQUE INDEX IF NOT EXISTS drop_in_bookings_person_once
  ON public.drop_in_bookings (section_id, class_date, person_key) WHERE status <> 'cancelled';

ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_intent_chk;
ALTER TABLE public.registrations
  ADD CONSTRAINT registrations_intent_chk CHECK (intent IN ('reserve', 'trial', 'drop_in'));

-- RLS. Shared schemas regrant table privileges, so policies carry the access rules.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'cohort_bundle_price_plans', 'cohort_bundle_price_groups', 'cohort_bundle_price_sections',
    'cohort_bundle_included_sections', 'registration_bundle_quotes', 'student_bundle_agreements',
    'student_bundle_month_charges', 'student_bundle_sync_state', 'drop_in_bookings'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON TABLE public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_select', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.is_admin((SELECT auth.uid())))',
      t || '_admin_select', t
    );
  END LOOP;

  FOREACH t IN ARRAY ARRAY[
    'cohort_bundle_price_groups', 'cohort_bundle_price_sections', 'cohort_bundle_included_sections'
  ] LOOP
    EXECUTE format('GRANT INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin((SELECT auth.uid()))) WITH CHECK (public.is_admin((SELECT auth.uid())))',
      t || '_admin_write', t
    );
  END LOOP;
END;
$$;

GRANT UPDATE ON TABLE public.cohort_bundle_price_plans TO authenticated;
DROP POLICY IF EXISTS cohort_bundle_price_plans_admin_update ON public.cohort_bundle_price_plans;
CREATE POLICY cohort_bundle_price_plans_admin_update ON public.cohort_bundle_price_plans
  FOR UPDATE TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS student_bundle_month_charges_family_select ON public.student_bundle_month_charges;
CREATE POLICY student_bundle_month_charges_family_select ON public.student_bundle_month_charges
  FOR SELECT TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR public.tutor_can_view_student_finance((SELECT auth.uid()), student_id)
  );

-- Plan guards.
CREATE OR REPLACE FUNCTION public.bundle_plan_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user IN ('anon', 'authenticated', 'service_role') THEN
      RAISE EXCEPTION 'bundle_forbidden';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF current_user IN ('anon', 'authenticated', 'service_role') THEN
      RAISE EXCEPTION 'bundle_forbidden';
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.cohort_id IS DISTINCT FROM OLD.cohort_id OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'bundle_forbidden';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bundle_plan_guard ON public.cohort_bundle_price_plans;
CREATE TRIGGER bundle_plan_guard BEFORE INSERT OR UPDATE OR DELETE ON public.cohort_bundle_price_plans
  FOR EACH ROW EXECUTE FUNCTION public.bundle_plan_guard();

CREATE OR REPLACE FUNCTION public.bundle_section_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cohort uuid;
BEGIN
  SELECT cohort_id INTO v_cohort FROM public.cohort_bundle_price_plans WHERE id = NEW.plan_id;
  IF NOT EXISTS (SELECT 1 FROM public.academic_sections WHERE id = NEW.section_id AND cohort_id = v_cohort) THEN
    RAISE EXCEPTION 'bundle_cohort_mix';
  END IF;
  IF TG_TABLE_NAME = 'cohort_bundle_included_sections' THEN
    IF NOT EXISTS (SELECT 1 FROM public.academic_sections WHERE id = NEW.included_section_id AND cohort_id = v_cohort) THEN
      RAISE EXCEPTION 'bundle_cohort_mix';
    END IF;
    -- One level only. This also prevents cycles.
    IF EXISTS (
      SELECT 1 FROM public.cohort_bundle_included_sections i
      WHERE i.included_section_id = NEW.section_id OR i.section_id = NEW.included_section_id
    ) THEN
      RAISE EXCEPTION 'bundle_inclusion_cycle';
    END IF;
  ELSE
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bundle_section_guard ON public.cohort_bundle_price_sections;
CREATE TRIGGER bundle_section_guard BEFORE INSERT OR UPDATE ON public.cohort_bundle_price_sections
  FOR EACH ROW EXECUTE FUNCTION public.bundle_section_guard();
DROP TRIGGER IF EXISTS bundle_section_guard ON public.cohort_bundle_included_sections;
CREATE TRIGGER bundle_section_guard BEFORE INSERT OR UPDATE ON public.cohort_bundle_included_sections
  FOR EACH ROW EXECUTE FUNCTION public.bundle_section_guard();

-- Sync state.
CREATE OR REPLACE FUNCTION public.bundle_mark_stale(p_student_id uuid, p_cohort_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.student_bundle_sync_state AS s (student_id, cohort_id)
  SELECT p_student_id, p_cohort_id
  WHERE EXISTS (SELECT 1 FROM public.profiles WHERE id = p_student_id)
    AND EXISTS (SELECT 1 FROM public.academic_cohorts WHERE id = p_cohort_id)
  ON CONFLICT (student_id, cohort_id)
  DO UPDATE SET version = s.version + 1, updated_at = now();
$$;

CREATE OR REPLACE FUNCTION public.bundle_enrollment_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cohort uuid;
BEGIN
  SELECT cohort_id INTO v_cohort FROM public.cohort_bundle_price_plans LIMIT 1;
  IF v_cohort IS NULL THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status = OLD.status AND NEW.section_id = OLD.section_id
     AND NEW.student_id = OLD.student_id THEN
    RETURN NULL;
  END IF;
  IF TG_OP <> 'INSERT' AND EXISTS (
    SELECT 1 FROM public.academic_sections WHERE id = OLD.section_id AND cohort_id = v_cohort
  ) THEN
    PERFORM public.bundle_mark_stale(OLD.student_id, v_cohort);
  END IF;
  IF TG_OP <> 'DELETE' AND EXISTS (
    SELECT 1 FROM public.academic_sections WHERE id = NEW.section_id AND cohort_id = v_cohort
  ) THEN
    PERFORM public.bundle_mark_stale(NEW.student_id, v_cohort);
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS bundle_enrollment_changed ON public.section_enrollments;
CREATE TRIGGER bundle_enrollment_changed
  AFTER INSERT OR DELETE OR UPDATE OF status, section_id, student_id ON public.section_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.bundle_enrollment_changed();

-- A payment fixes a line. A removed or rejected payment frees it.
CREATE OR REPLACE FUNCTION public.bundle_payment_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cohort uuid;
  v_row public.payments%ROWTYPE;
BEGIN
  SELECT cohort_id INTO v_cohort FROM public.cohort_bundle_price_plans LIMIT 1;
  IF v_cohort IS NULL THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'DELETE' THEN v_row := OLD; ELSE v_row := NEW; END IF;
  IF v_row.section_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.academic_sections WHERE id = v_row.section_id AND cohort_id = v_cohort
  ) THEN
    PERFORM public.bundle_mark_stale(v_row.student_id, v_cohort);
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS bundle_payment_changed ON public.payments;
CREATE TRIGGER bundle_payment_changed
  AFTER INSERT OR DELETE OR UPDATE OF status, amount, section_id, superseded_at ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.bundle_payment_changed();

CREATE OR REPLACE FUNCTION public.bundle_agreement_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.bundle_mark_stale(OLD.student_id, OLD.cohort_id);
  ELSE
    PERFORM public.bundle_mark_stale(NEW.student_id, NEW.cohort_id);
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS bundle_agreement_changed ON public.student_bundle_agreements;
CREATE TRIGGER bundle_agreement_changed AFTER INSERT OR UPDATE OR DELETE ON public.student_bundle_agreements
  FOR EACH ROW EXECUTE FUNCTION public.bundle_agreement_changed();

CREATE OR REPLACE FUNCTION public.bundle_plan_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cohort uuid;
BEGIN
  SELECT cohort_id INTO v_cohort FROM public.cohort_bundle_price_plans LIMIT 1;
  IF v_cohort IS NULL THEN
    RETURN NULL;
  END IF;
  IF TG_TABLE_NAME = 'academic_sections' THEN
    IF NEW.cohort_id <> v_cohort THEN
      RETURN NULL;
    END IF;
  END IF;
  INSERT INTO public.student_bundle_sync_state AS st (student_id, cohort_id)
  SELECT DISTINCT e.student_id, v_cohort
  FROM public.section_enrollments e
  JOIN public.academic_sections s ON s.id = e.section_id
  WHERE s.cohort_id = v_cohort AND e.status = 'active'
  ON CONFLICT (student_id, cohort_id)
  DO UPDATE SET version = st.version + 1, updated_at = now();
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS bundle_plan_changed ON public.cohort_bundle_price_plans;
CREATE TRIGGER bundle_plan_changed AFTER INSERT OR UPDATE ON public.cohort_bundle_price_plans
  FOR EACH STATEMENT EXECUTE FUNCTION public.bundle_plan_changed();
DROP TRIGGER IF EXISTS bundle_plan_changed ON public.cohort_bundle_price_groups;
CREATE TRIGGER bundle_plan_changed AFTER INSERT OR UPDATE OR DELETE ON public.cohort_bundle_price_groups
  FOR EACH STATEMENT EXECUTE FUNCTION public.bundle_plan_changed();
DROP TRIGGER IF EXISTS bundle_plan_changed ON public.cohort_bundle_price_sections;
CREATE TRIGGER bundle_plan_changed AFTER INSERT OR UPDATE OR DELETE ON public.cohort_bundle_price_sections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bundle_plan_changed();
DROP TRIGGER IF EXISTS bundle_plan_changed ON public.cohort_bundle_included_sections;
CREATE TRIGGER bundle_plan_changed AFTER INSERT OR UPDATE OR DELETE ON public.cohort_bundle_included_sections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bundle_plan_changed();
DROP TRIGGER IF EXISTS bundle_plan_changed ON public.academic_sections;
CREATE TRIGGER bundle_plan_changed AFTER UPDATE OF schedule_slots, starts_on, ends_on ON public.academic_sections
  FOR EACH ROW
  WHEN (OLD.schedule_slots IS DISTINCT FROM NEW.schedule_slots
        OR OLD.starts_on IS DISTINCT FROM NEW.starts_on
        OR OLD.ends_on IS DISTINCT FROM NEW.ends_on)
  EXECUTE FUNCTION public.bundle_plan_changed();

-- Registrations mirror the authoritative quote.
CREATE OR REPLACE FUNCTION public.bundle_quote_snapshot(q public.registration_bundle_quotes)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'kind', 'join_package',
    'mode', 'per_section',
    'currency', q.currency,
    'total', q.amount_due,
    'capturedAt', to_char(q.updated_at AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'lines', '[]'::jsonb,
    'enrollment', jsonb_build_object('lines', '[]'::jsonb),
    'trialCreditApplied', 0,
    'tuition', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'sectionId', l->>'sectionId', 'sectionName', l->>'sectionName',
        'year', q.year, 'month', q.month, 'amount', (l->>'amount')::numeric
      ))
      FROM jsonb_array_elements(q.lines) l
      WHERE (l->>'amount')::numeric > 0
    ), '[]'::jsonb),
    'bundle', jsonb_build_object(
      'kind', q.kind, 'status', q.status, 'year', q.year, 'month', q.month,
      'lines', q.lines, 'classDate', q.class_date
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.bundle_registration_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_plan public.cohort_bundle_price_plans%ROWTYPE;
  v_quote public.registration_bundle_quotes%ROWTYPE;
  v_ids uuid[];
  v_inside int;
  v_claim jsonb := '{}'::jsonb;
BEGIN
  SELECT * INTO v_plan FROM public.cohort_bundle_price_plans LIMIT 1;
  IF NOT FOUND THEN
    IF NEW.fee_snapshot ? 'bundle' THEN
      NEW.fee_snapshot := NEW.fee_snapshot - 'bundle';
    END IF;
    IF NEW.intent = 'drop_in' THEN
      RAISE EXCEPTION 'bundle_not_available';
    END IF;
    RETURN NEW;
  END IF;

  IF jsonb_typeof(NEW.fee_snapshot) IS DISTINCT FROM 'object' THEN
    NEW.fee_snapshot := '{}'::jsonb;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    SELECT * INTO v_quote FROM public.registration_bundle_quotes WHERE registration_id = NEW.id;
    IF FOUND THEN
      IF NEW.fee_snapshot->>'familyClaim' = 'cash' THEN
        v_claim := jsonb_build_object('familyClaim', 'cash');
      END IF;
      NEW.fee_snapshot := public.bundle_quote_snapshot(v_quote) || v_claim;
      NEW.intent := CASE WHEN v_quote.kind = 'drop_in' THEN 'drop_in' ELSE 'reserve' END;
      NEW.preferred_section_id := (
        SELECT id FROM public.academic_sections WHERE id = (v_quote.lines->0->>'sectionId')::uuid
      );
      NEW.additional_section_ids := COALESCE(ARRAY(
        SELECT (l->>'sectionId')::uuid FROM jsonb_array_elements(v_quote.lines) WITH ORDINALITY AS x(l, n)
        WHERE n > 1 ORDER BY n
      ), '{}');
      NEW.proposed_section_id := NULL;
      IF v_quote.status = 'needs_review' AND NEW.fee_captured AND NOT OLD.fee_captured THEN
        RAISE EXCEPTION 'bundle_review_pending';
      END IF;
      IF v_quote.kind = 'drop_in' AND NEW.fee_captured AND NOT OLD.fee_captured AND EXISTS (
        SELECT 1 FROM public.drop_in_bookings WHERE registration_id = NEW.id AND status = 'cancelled'
      ) THEN
        RAISE EXCEPTION 'drop_in_status_invalid';
      END IF;
      IF NEW.status = 'enrolled' AND OLD.status <> 'enrolled' AND v_quote.captured_at IS NULL THEN
        RAISE EXCEPTION 'bundle_payment_required';
      END IF;
      RETURN NEW;
    END IF;
  END IF;

  v_ids := array_remove(ARRAY[NEW.preferred_section_id] || COALESCE(NEW.additional_section_ids, '{}'), NULL);
  SELECT count(*) INTO v_inside FROM public.academic_sections
  WHERE id = ANY (v_ids) AND cohort_id = v_plan.cohort_id;

  IF v_inside = 0 OR (NOT v_plan.is_active AND NOT (TG_OP = 'UPDATE' AND OLD.fee_snapshot ? 'bundle')) THEN
    NEW.fee_snapshot := NEW.fee_snapshot - 'bundle';
    IF NEW.intent = 'drop_in' AND COALESCE(current_setting('ge.bundle_insert', true), '') <> '1' THEN
      RAISE EXCEPTION 'bundle_not_available';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.intent = 'trial' THEN
    RAISE EXCEPTION 'bundle_not_available';
  END IF;
  IF NEW.intent = 'drop_in' AND COALESCE(current_setting('ge.bundle_insert', true), '') <> '1' THEN
    RAISE EXCEPTION 'bundle_not_available';
  END IF;
  IF v_inside < (SELECT count(DISTINCT x) FROM unnest(v_ids) x) THEN
    RAISE EXCEPTION 'bundle_cohort_mix';
  END IF;

  -- A lead without a quote cannot be paid or enrolled.
  NEW.fee_snapshot := jsonb_build_object(
    'kind', 'join_package', 'mode', 'per_section', 'currency', v_plan.currency, 'total', 0,
    'lines', '[]'::jsonb, 'enrollment', jsonb_build_object('lines', '[]'::jsonb),
    'tuition', '[]'::jsonb, 'trialCreditApplied', 0,
    'bundle', jsonb_build_object('kind', 'bundle', 'status', 'unquoted', 'year', 0, 'month', 0,
      'lines', '[]'::jsonb, 'classDate', NULL)
  );
  IF TG_OP = 'INSERT' THEN
    NEW.fee_captured := false;
    NEW.intake_state := 'none';
    NEW.status := 'new';
    NEW.accepted_student_id := NULL;
    NEW.enrollment_fee_mail_sent_at := NULL;
  ELSIF (NEW.fee_captured AND NOT OLD.fee_captured)
     OR (NEW.status = 'enrolled' AND OLD.status <> 'enrolled') THEN
    RAISE EXCEPTION 'bundle_quote_missing';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bundle_registration_guard ON public.registrations;
CREATE TRIGGER bundle_registration_guard BEFORE INSERT OR UPDATE ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION public.bundle_registration_guard();

CREATE OR REPLACE FUNCTION public.bundle_quote_lock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.captured_at IS NOT NULL AND NEW.captured_at IS NOT NULL
     AND (NEW.lines IS DISTINCT FROM OLD.lines OR NEW.amount_due <> OLD.amount_due
          OR NEW.section_ids <> OLD.section_ids) THEN
    RAISE EXCEPTION 'bundle_already_paid';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bundle_quote_lock ON public.registration_bundle_quotes;
CREATE TRIGGER bundle_quote_lock BEFORE UPDATE ON public.registration_bundle_quotes
  FOR EACH ROW EXECUTE FUNCTION public.bundle_quote_lock();

-- RPCs. SECURITY INVOKER: only the service role passes RLS on these tables.
CREATE OR REPLACE FUNCTION public.bundle_save_quote(p_registration_id uuid, p_quote jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_reg public.registrations%ROWTYPE;
  v_due numeric := (p_quote->>'amount_due')::numeric;
  v_status text := p_quote->>'status';
  v_cohort uuid;
BEGIN
  SELECT cohort_id INTO v_cohort FROM public.cohort_bundle_price_plans LIMIT 1;
  IF v_cohort IS NULL OR v_cohort <> (p_quote->>'cohort_id')::uuid THEN
    RAISE EXCEPTION 'bundle_not_available';
  END IF;
  SELECT * INTO v_reg FROM public.registrations WHERE id = p_registration_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'bundle_quote_missing';
  END IF;
  IF v_reg.fee_captured OR v_reg.status = 'enrolled' OR EXISTS (
    SELECT 1 FROM public.registration_bundle_quotes
    WHERE registration_id = p_registration_id AND captured_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'bundle_already_paid';
  END IF;

  INSERT INTO public.registration_bundle_quotes AS q (
    registration_id, cohort_id, kind, status, section_ids, year, month, currency,
    monthly_total, amount_due, lines, reasons, notes, discount_requested,
    agreed_total, agreed_by, class_date
  ) VALUES (
    p_registration_id, v_cohort, p_quote->>'kind', v_status,
    ARRAY(SELECT jsonb_array_elements_text(p_quote->'section_ids')::uuid),
    (p_quote->>'year')::int, (p_quote->>'month')::int, p_quote->>'currency',
    (p_quote->>'monthly_total')::numeric, v_due, p_quote->'lines',
    ARRAY(SELECT jsonb_array_elements_text(p_quote->'reasons')),
    p_quote->>'notes', COALESCE((p_quote->>'discount_requested')::boolean, false),
    (p_quote->>'agreed_total')::numeric, (p_quote->>'agreed_by')::uuid,
    (p_quote->>'class_date')::date
  )
  ON CONFLICT (registration_id) DO UPDATE SET
    kind = EXCLUDED.kind, status = EXCLUDED.status, section_ids = EXCLUDED.section_ids,
    year = EXCLUDED.year, month = EXCLUDED.month, currency = EXCLUDED.currency,
    monthly_total = EXCLUDED.monthly_total, amount_due = EXCLUDED.amount_due,
    lines = EXCLUDED.lines, reasons = EXCLUDED.reasons, notes = EXCLUDED.notes,
    discount_requested = EXCLUDED.discount_requested, agreed_total = EXCLUDED.agreed_total,
    agreed_by = EXCLUDED.agreed_by, class_date = EXCLUDED.class_date, updated_at = now();

  IF p_quote->>'kind' = 'drop_in' THEN
    IF EXISTS (
      SELECT 1 FROM public.drop_in_bookings
      WHERE registration_id = p_registration_id AND status = 'cancelled'
    ) THEN
      RAISE EXCEPTION 'bundle_registration_closed';
    END IF;
    BEGIN
      INSERT INTO public.drop_in_bookings (registration_id, section_id, class_date, person_key, amount, currency)
      VALUES (
        p_registration_id, (p_quote->'section_ids'->>0)::uuid, (p_quote->>'class_date')::date,
        lower(regexp_replace(v_reg.dni, '[^0-9A-Za-z]', '', 'g')), v_due, p_quote->>'currency'
      )
      ON CONFLICT (registration_id) DO UPDATE SET amount = EXCLUDED.amount, updated_at = now();
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'drop_in_duplicate';
    END;
  END IF;

  UPDATE public.registrations SET
    intake_state = CASE
      WHEN v_status = 'priced' AND v_due > 0 AND intake_state = 'receipt_pending' THEN 'receipt_pending'
      WHEN v_status = 'priced' AND v_due > 0 THEN 'awaiting_fee'
      ELSE 'none' END,
    enrollment_fee_mail_sent_at = CASE
      WHEN v_status = 'priced' AND v_due > 0 THEN COALESCE(enrollment_fee_mail_sent_at, now())
      ELSE NULL END
  WHERE id = p_registration_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.bundle_create_registration(p_registration jsonb, p_quote jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  r public.registrations%ROWTYPE;
  v_id uuid;
BEGIN
  r := jsonb_populate_record(NULL::public.registrations, p_registration);
  PERFORM set_config('ge.bundle_insert', '1', true);
  INSERT INTO public.registrations (
    first_name, last_name, dni, email, phone, birth_date, preferred_section_id,
    additional_section_ids, level_interest, status, tutor_name, tutor_dni, tutor_phone,
    tutor_email, tutor_relationship, tenant_extras, pay_token, source_section_link_id,
    privacy_accepted_at, privacy_policy_version, intent
  ) VALUES (
    r.first_name, r.last_name, r.dni, r.email, r.phone, r.birth_date, r.preferred_section_id,
    COALESCE(r.additional_section_ids, '{}'), r.level_interest, 'new', r.tutor_name, r.tutor_dni,
    r.tutor_phone, r.tutor_email, r.tutor_relationship, COALESCE(r.tenant_extras, '{}'::jsonb),
    r.pay_token, r.source_section_link_id, r.privacy_accepted_at, r.privacy_policy_version,
    CASE WHEN p_quote->>'kind' = 'drop_in' THEN 'drop_in' ELSE 'reserve' END
  ) RETURNING id INTO v_id;
  PERFORM set_config('ge.bundle_insert', '', true);
  PERFORM public.bundle_save_quote(v_id, p_quote);
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.bundle_replace_charges(
  p_student_id uuid, p_cohort_id uuid, p_version bigint, p_from int, p_charges jsonb
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_version bigint;
BEGIN
  SELECT version INTO v_version FROM public.student_bundle_sync_state
  WHERE student_id = p_student_id AND cohort_id = p_cohort_id FOR UPDATE;
  IF v_version IS DISTINCT FROM p_version THEN
    RETURN false;
  END IF;
  DELETE FROM public.student_bundle_month_charges
  WHERE student_id = p_student_id AND cohort_id = p_cohort_id AND year * 12 + month >= p_from;
  INSERT INTO public.student_bundle_month_charges (student_id, section_id, cohort_id, year, month, amount, state, currency)
  SELECT p_student_id, (c->>'section_id')::uuid, p_cohort_id, (c->>'year')::int, (c->>'month')::int,
         (c->>'amount')::numeric, c->>'state', c->>'currency'
  FROM jsonb_array_elements(p_charges) c
  WHERE (c->>'year')::int * 12 + (c->>'month')::int >= p_from;
  UPDATE public.student_bundle_sync_state SET synced_version = p_version, updated_at = now()
  WHERE student_id = p_student_id AND cohort_id = p_cohort_id;
  RETURN true;
END;
$$;

-- Enrolls every quoted section and records every paid line in one transaction.
CREATE OR REPLACE FUNCTION public.bundle_capture(
  p_registration_id uuid, p_student_id uuid, p_method text, p_paid_on date, p_default_max int
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  q public.registration_bundle_quotes%ROWTYPE;
  v_section record;
  v_line jsonb;
  v_id uuid;
  v_enrollments uuid[] := '{}';
  v_payments uuid[] := '{}';
  v_amount numeric;
  v_existing public.payments%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.registrations WHERE id = p_registration_id FOR UPDATE;
  SELECT * INTO q FROM public.registration_bundle_quotes WHERE registration_id = p_registration_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'bundle_quote_missing';
  END IF;
  IF q.captured_at IS NOT NULL THEN
    RETURN jsonb_build_object('already', true, 'payment_ids', to_jsonb(q.created_payment_ids));
  END IF;
  IF q.status <> 'priced' THEN
    RAISE EXCEPTION 'bundle_review_pending';
  END IF;
  IF q.amount_due > 0 AND p_method IS NULL THEN
    RAISE EXCEPTION 'bundle_payment_required';
  END IF;

  IF q.kind = 'drop_in' THEN
    UPDATE public.drop_in_bookings
    SET status = 'paid', payment_method = p_method, paid_on = p_paid_on, updated_at = now()
    WHERE registration_id = p_registration_id AND status = 'pending_payment';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'drop_in_status_invalid';
    END IF;
  ELSE
    FOR v_section IN
      SELECT id, max_students, archived_at FROM public.academic_sections
      WHERE id = ANY (q.section_ids) AND cohort_id = q.cohort_id ORDER BY id FOR UPDATE
    LOOP
      CONTINUE WHEN EXISTS (
        SELECT 1 FROM public.section_enrollments
        WHERE section_id = v_section.id AND student_id = p_student_id AND status = 'active'
      );
      IF v_section.archived_at IS NOT NULL THEN
        RAISE EXCEPTION 'bundle_section_unavailable';
      END IF;
      IF (SELECT count(*) FROM public.section_enrollments
          WHERE section_id = v_section.id AND status = 'active') >= COALESCE(v_section.max_students, p_default_max) THEN
        RAISE EXCEPTION 'bundle_section_full';
      END IF;
      INSERT INTO public.section_enrollments (section_id, student_id, status)
      VALUES (v_section.id, p_student_id, 'active') RETURNING id INTO v_id;
      v_enrollments := v_enrollments || v_id;
    END LOOP;

    IF q.agreed_total IS NOT NULL THEN
      INSERT INTO public.student_bundle_agreements (student_id, cohort_id, section_key, total, agreed_by)
      VALUES (
        p_student_id, q.cohort_id,
        (SELECT string_agg(x::text, ',' ORDER BY x::text COLLATE "C") FROM unnest(q.section_ids) x),
        q.agreed_total, q.agreed_by
      )
      ON CONFLICT (student_id, cohort_id, section_key)
      DO UPDATE SET total = EXCLUDED.total, agreed_by = EXCLUDED.agreed_by, updated_at = now();
    END IF;

    FOR v_line IN SELECT * FROM jsonb_array_elements(q.lines) LOOP
      v_amount := (v_line->>'amount')::numeric;
      CONTINUE WHEN v_amount <= 0;
      SELECT * INTO v_existing FROM public.payments
      WHERE student_id = p_student_id AND section_id = (v_line->>'sectionId')::uuid
        AND year = q.year AND month = q.month AND superseded_at IS NULL
        -- Some databases also store extra charges in payments. Those rows are not tuition.
        AND payment_kind <> 'section_extra' FOR UPDATE;
      IF FOUND THEN
        IF v_existing.status IN ('approved', 'exempt') THEN
          RAISE EXCEPTION 'bundle_quote_changed';
        END IF;
        UPDATE public.payments SET superseded_at = now() WHERE id = v_existing.id;
      END IF;
      INSERT INTO public.payments (student_id, section_id, year, month, amount, status, payment_method, paid_on)
      VALUES (
        p_student_id, (v_line->>'sectionId')::uuid, q.year, q.month, v_amount, 'approved', p_method, p_paid_on
      ) RETURNING id INTO v_id;
      v_payments := v_payments || v_id;
    END LOOP;
    PERFORM public.bundle_mark_stale(p_student_id, q.cohort_id);
  END IF;

  UPDATE public.registration_bundle_quotes SET
    captured_at = now(), student_id = p_student_id,
    created_enrollment_ids = v_enrollments, created_payment_ids = v_payments, updated_at = now()
  WHERE registration_id = p_registration_id;

  UPDATE public.registrations SET
    status = CASE WHEN q.kind = 'drop_in' THEN status ELSE 'enrolled'::public.registration_status END,
    intake_state = 'none',
    accepted_student_id = COALESCE(p_student_id, accepted_student_id),
    fee_captured = q.amount_due > 0,
    enrollment_fee_paid_method = CASE WHEN q.amount_due > 0 THEN p_method END,
    enrollment_fee_paid_amount = CASE WHEN q.amount_due > 0 THEN q.amount_due END,
    enrollment_fee_paid_on = CASE WHEN q.amount_due > 0 THEN p_paid_on END
  WHERE id = p_registration_id;

  RETURN jsonb_build_object('already', false, 'payment_ids', to_jsonb(v_payments));
END;
$$;

-- Removes only what bundle_capture created for this registration.
CREATE OR REPLACE FUNCTION public.bundle_revert(p_registration_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  q public.registration_bundle_quotes%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.registrations WHERE id = p_registration_id FOR UPDATE;
  SELECT * INTO q FROM public.registration_bundle_quotes WHERE registration_id = p_registration_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'bundle_quote_missing';
  END IF;
  -- A payment that failed to capture has no captured_at. Revert then clears only that mark.
  IF (q.captured_at IS NULL AND NOT EXISTS (
        SELECT 1 FROM public.registrations WHERE id = p_registration_id AND fee_captured))
     OR (q.captured_at IS NOT NULL AND q.kind <> 'bundle') THEN
    RAISE EXCEPTION 'bundle_quote_missing';
  END IF;
  DELETE FROM public.payments WHERE id = ANY (q.created_payment_ids);
  UPDATE public.section_enrollments SET status = 'dropped'
  WHERE id = ANY (q.created_enrollment_ids) AND status = 'active';
  UPDATE public.registration_bundle_quotes SET
    captured_at = NULL, created_enrollment_ids = '{}', created_payment_ids = '{}', updated_at = now()
  WHERE registration_id = p_registration_id;
  UPDATE public.registrations SET
    status = 'contacted',
    intake_state = CASE WHEN q.amount_due > 0 THEN 'awaiting_fee' ELSE 'none' END,
    enrollment_fee_mail_sent_at = CASE WHEN q.amount_due > 0 THEN COALESCE(enrollment_fee_mail_sent_at, now()) END,
    fee_captured = false, enrollment_fee_paid_method = NULL, enrollment_fee_paid_amount = NULL,
    enrollment_fee_paid_on = NULL, enrollment_fee_receipt_path = NULL,
    fee_snapshot = fee_snapshot - 'familyClaim'
  WHERE id = p_registration_id;
  RETURN jsonb_build_object('payment_ids', to_jsonb(q.created_payment_ids),
    'enrollment_ids', to_jsonb(q.created_enrollment_ids));
END;
$$;

-- Families cannot pay a month that waits for a price.
CREATE OR REPLACE FUNCTION public.bundle_payment_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.section_id IS NOT NULL AND auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.student_bundle_month_charges c
    WHERE c.student_id = NEW.student_id AND c.section_id = NEW.section_id
      AND c.year = NEW.year AND c.month = NEW.month AND c.state = 'needs_review'
  ) AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'bundle_review_pending';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bundle_payment_guard ON public.payments;
CREATE TRIGGER bundle_payment_guard BEFORE INSERT ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.bundle_payment_guard();

REVOKE ALL ON FUNCTION public.bundle_mark_stale(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bundle_quote_snapshot(public.registration_bundle_quotes) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bundle_save_quote(uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bundle_create_registration(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bundle_replace_charges(uuid, uuid, bigint, int, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bundle_capture(uuid, uuid, text, date, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bundle_revert(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bundle_mark_stale(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.bundle_quote_snapshot(public.registration_bundle_quotes) TO service_role;
GRANT EXECUTE ON FUNCTION public.bundle_save_quote(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.bundle_create_registration(jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.bundle_replace_charges(uuid, uuid, bigint, int, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.bundle_capture(uuid, uuid, text, date, int) TO service_role;
GRANT EXECUTE ON FUNCTION public.bundle_revert(uuid) TO service_role;

-- Stop when a database has an unknown version of this function.
DO $guard$
DECLARE
  current_body text;
  known_body text := $known$
  WITH needle AS (
    SELECT '%' || replace(replace(btrim(p_query), '%', '\%'), '_', '\_') || '%' AS pattern
  ),
  scoped AS (
    SELECT r.status
    FROM public.registrations r
    CROSS JOIN needle n
    WHERE r.status <> 'enrolled'
      AND (
        p_query IS NULL
        OR btrim(p_query) = ''
        OR r.first_name ILIKE n.pattern
        OR r.last_name  ILIKE n.pattern
        OR r.dni        ILIKE n.pattern
        OR r.email      ILIKE n.pattern
        OR r.phone      ILIKE n.pattern
      )
  )
  SELECT
    count(*)::BIGINT AS total,
    count(*) FILTER (WHERE status = 'new')::BIGINT AS new_count,
    count(*) FILTER (WHERE status = 'contacted')::BIGINT AS contacted_count
  FROM scoped;
$known$;
  added text := $added$andr.intentisdistinctfrom'drop_in'$added$;
BEGIN
  SELECT prosrc INTO current_body FROM pg_proc
  WHERE oid = to_regprocedure('public.registrations_admin_list_aggregates(text)');
  IF current_body IS NULL THEN RETURN; END IF;
  current_body := lower(regexp_replace(regexp_replace(current_body, '--[^\n]*', '', 'g'), '\s+', '', 'g'));
  known_body := lower(regexp_replace(known_body, '\s+', '', 'g'));
  IF replace(current_body, added, '') <> known_body THEN
    RAISE EXCEPTION 'registrations_admin_list_aggregates has an unknown definition';
  END IF;
END
$guard$;

-- Drop-in bookings stay out of the registration counts.
CREATE OR REPLACE FUNCTION public.registrations_admin_list_aggregates(
  p_query TEXT DEFAULT NULL
)
RETURNS TABLE (
  total BIGINT,
  new_count BIGINT,
  contacted_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH needle AS (
    SELECT '%' || replace(replace(btrim(p_query), '%', '\%'), '_', '\_') || '%' AS pattern
  ),
  scoped AS (
    SELECT r.status
    FROM public.registrations r
    CROSS JOIN needle n
    WHERE r.status <> 'enrolled'
      AND r.intent IS DISTINCT FROM 'drop_in'
      AND (
        p_query IS NULL
        OR btrim(p_query) = ''
        OR r.first_name ILIKE n.pattern
        OR r.last_name  ILIKE n.pattern
        OR r.dni        ILIKE n.pattern
        OR r.email      ILIKE n.pattern
        OR r.phone      ILIKE n.pattern
      )
  )
  SELECT
    count(*)::BIGINT AS total,
    count(*) FILTER (WHERE status = 'new')::BIGINT AS new_count,
    count(*) FILTER (WHERE status = 'contacted')::BIGINT AS contacted_count
  FROM scoped;
$$;

REVOKE ALL ON FUNCTION public.registrations_admin_list_aggregates(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrations_admin_list_aggregates(TEXT) TO authenticated;
