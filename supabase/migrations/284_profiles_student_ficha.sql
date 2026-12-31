-- Optional student ficha. Additive: three nullable columns, no row changes.
--
-- The ficha holds health and emergency data. Migration 181 replaced the
-- table-level SELECT on public.profiles with a column allowlist, so a new column
-- stays unreadable for authenticated and anon. Do not add these columns to that
-- list. Server code reads them with the service role after it checks the viewer.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS student_ficha jsonb,
  ADD COLUMN IF NOT EXISTS student_ficha_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS student_ficha_updated_by uuid;

COMMENT ON COLUMN public.profiles.student_ficha IS
  'Optional ficha of the active extras pack. Hidden from API roles. Read and write it through src/lib/students/ficha.';

-- Same body as migration 181, plus student_ficha. The tutor of a linked minor
-- edits the ficha; the minor does not.
CREATE OR REPLACE FUNCTION public.profiles_block_minor_self_sensitive_update()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS DISTINCT FROM NEW.id THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM 'student'::public.user_role THEN
    RETURN NEW;
  END IF;

  IF NOT COALESCE(NEW.is_minor, false) THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.tutor_student_rel ts
    WHERE ts.student_id = NEW.id
  ) THEN
    RETURN NEW;
  END IF;

  IF (NEW.first_name IS DISTINCT FROM OLD.first_name)
    OR (NEW.last_name IS DISTINCT FROM OLD.last_name)
    OR (NEW.phone IS DISTINCT FROM OLD.phone)
    OR (NEW.birth_date IS DISTINCT FROM OLD.birth_date)
    OR (NEW.dni_or_passport IS DISTINCT FROM OLD.dni_or_passport)
    OR (NEW.home_address_text IS DISTINCT FROM OLD.home_address_text)
    OR (NEW.home_place_id IS DISTINCT FROM OLD.home_place_id)
    OR (NEW.care_health_note IS DISTINCT FROM OLD.care_health_note)
    OR (NEW.care_diet_note IS DISTINCT FROM OLD.care_diet_note)
    OR (NEW.care_support_note IS DISTINCT FROM OLD.care_support_note)
    OR (NEW.student_ficha IS DISTINCT FROM OLD.student_ficha)
  THEN
    RAISE EXCEPTION 'minor_profile_self_edit_forbidden'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;
