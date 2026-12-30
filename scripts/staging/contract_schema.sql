-- Minimal contract schema: mirrors what the published production instance is known
-- to have for the public schedule. class_sessions deliberately has NO "name" and NO
-- "gym_id" column - both exist in the staging schema only and caused PostgREST 42703
-- in production after the homepage redesign.
-- Used by scripts/staging/test_schema_contract.sh in a throw-away database.

CREATE TABLE public.gyms (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  slug text
);

CREATE TABLE public.class_types (
  id uuid PRIMARY KEY,
  gym_id uuid REFERENCES public.gyms(id),
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE public.class_sessions (
  id uuid PRIMARY KEY,
  class_type_id uuid REFERENCES public.class_types(id),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  location text,
  mat text,
  cancelled boolean NOT NULL DEFAULT false
);

GRANT USAGE ON SCHEMA public TO anon, service_role;
GRANT SELECT ON public.gyms, public.class_types, public.class_sessions TO anon, service_role;

INSERT INTO public.gyms (id, name, slug)
VALUES ('11111111-0000-4000-8000-000000000001', 'Contract Gym', 'contract');

INSERT INTO public.class_types (id, gym_id, name)
VALUES ('22222222-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'Kids BJJ');

INSERT INTO public.class_sessions (id, class_type_id, starts_at, ends_at, location, mat, cancelled)
VALUES
  ('33333333-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001',
   '2027-01-12 17:00:00+00', '2027-01-12 18:00:00+00', 'Hasnerstraße 76, 1160 Wien', NULL, false),
  ('33333333-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001',
   '2027-01-13 17:00:00+00', '2027-01-13 18:00:00+00', 'Hasnerstraße 76, 1160 Wien', NULL, false),
  ('33333333-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000001',
   '2027-01-14 17:00:00+00', '2027-01-14 18:00:00+00', 'Hasnerstraße 76, 1160 Wien', NULL, true);
