-- Institute GA4 measurement id. Staff edit it on the CentroListo tenant form.
-- Empty stays null so the public tag stays off. No deploy is required.

alter table public.platform_tenants
  add column if not exists ga_measurement_id text;

alter table public.platform_tenants
  drop constraint if exists platform_tenants_ga_measurement_id_check;

alter table public.platform_tenants
  add constraint platform_tenants_ga_measurement_id_check
  check (ga_measurement_id is null or ga_measurement_id ~ '^G-[A-Z0-9]+$');
