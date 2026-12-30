-- TBT Fight Club — PROVISIONAL ISOLATED STAGING SCHEMA (TEST ONLY — NEVER RUN IN PRODUCTION!)
-- Covers the core tables, RLS policies, and auth roles queried by /opt/tbtfight/php/index.php
-- for real local GoTrue + PostgREST + PostgreSQL integration & RLS testing.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Standard Supabase roles (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN NOINHERIT; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN NOINHERIT; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.gyms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY,
  gym_id uuid REFERENCES public.gyms(id),
  full_name text NOT NULL,
  email text,
  phone text,
  role text NOT NULL DEFAULT 'member',
  invite_code text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gym_settings (
  id text PRIMARY KEY DEFAULT 'default',
  gym_id uuid REFERENCES public.gyms(id),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- production carries the editable programme cards in this column (verified 200 vs 42703);
  -- staging lacked it, so the editor could not be exercised here
  programs jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gym_settings ADD COLUMN IF NOT EXISTS programs jsonb;

CREATE TABLE IF NOT EXISTS public.class_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid REFERENCES public.gyms(id),
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.class_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid REFERENCES public.gyms(id),
  class_type_id uuid REFERENCES public.class_types(id),
  coach_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  mat text,
  location text DEFAULT 'Hasnerstraße 76, 1160 Wien',
  capacity int DEFAULT 30,
  cancelled boolean NOT NULL DEFAULT false,
  recurring_group_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attendances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid REFERENCES public.gyms(id),
  session_id uuid NOT NULL REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'confirmed',
  performance_points int NOT NULL DEFAULT 0,
  performance_note text,
  checked_in_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  checked_out_at timestamptz,
  checkout_reason text,
  status_reason text,
  confirmed_at timestamptz,
  evaluated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  evaluated_at timestamptz,
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, profile_id)
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid REFERENCES public.gyms(id),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'adults',
  price_per_month numeric(10,2) NOT NULL DEFAULT 60,
  duration_months int NOT NULL DEFAULT 1,
  payment_method text NOT NULL DEFAULT 'ueberweisung',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.member_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid REFERENCES public.gyms(id),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  year int NOT NULL,
  month int NOT NULL,
  payment_type text NOT NULL DEFAULT 'monthly',
  expected_amount numeric(10,2) NOT NULL DEFAULT 0,
  amount numeric(10,2) NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'ueberweisung',
  reference_code text,
  notes text,
  status text NOT NULL DEFAULT 'pending',
  received_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.session_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid REFERENCES public.gyms(id),
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  category text DEFAULT 'News',
  excerpt text,
  body text,
  tags text[] DEFAULT '{}',
  cover_image_url text,
  reading_time_min int NOT NULL DEFAULT 2,
  featured boolean NOT NULL DEFAULT false,
  published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tournaments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid REFERENCES public.gyms(id),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  date date,
  status text NOT NULL DEFAULT 'upcoming',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tournament_divisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid REFERENCES public.tournaments(id) ON DELETE CASCADE,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tournament_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid REFERENCES public.tournaments(id) ON DELETE CASCADE,
  division_id uuid REFERENCES public.tournament_divisions(id) ON DELETE SET NULL,
  fighter_name text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tournament_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid REFERENCES public.tournaments(id) ON DELETE CASCADE,
  division_id uuid REFERENCES public.tournament_divisions(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'scheduled'
);

-- Shop tables mirror the column names the public shop queries and the admin writes expect
-- (verified against the published PostgREST response: shop_categories.gym_id/is_active/
-- sort_order, shop_products.gym_id/status/category_slug/sort_order/created_at,
-- shop_variants.is_active/size_label/stock_qty). Column types and defaults are inferred from
-- the application code; only the names are proven by the live endpoint.

CREATE TABLE IF NOT EXISTS public.shop_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid,
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  sort_order int NOT NULL DEFAULT 10,
  is_active boolean NOT NULL DEFAULT true,
  name_ru text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid,
  category_slug text NOT NULL DEFAULT 'gear',
  slug text UNIQUE NOT NULL,
  code text NOT NULL DEFAULT '',
  name text NOT NULL,
  name_ru text NOT NULL DEFAULT '',
  subtitle text NOT NULL DEFAULT '',
  subtitle_ru text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  description_ru text NOT NULL DEFAULT '',
  badge_ru text NOT NULL DEFAULT '',
  price_cents int NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'EUR',
  image_url text NOT NULL DEFAULT '',
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  badge text NOT NULL DEFAULT '',
  badge_type text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  sort_order int NOT NULL DEFAULT 0,
  view_count int NOT NULL DEFAULT 0,
  supplier_name text NOT NULL DEFAULT '',
  source_url text NOT NULL DEFAULT '',
  external_id text NOT NULL DEFAULT '',
  cost_usd numeric,
  sample_cost_usd numeric,
  margin_percent numeric,
  usd_to_eur numeric,
  rounding_rule text NOT NULL DEFAULT '',
  calculated_price_cents int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.shop_products(id) ON DELETE CASCADE,
  size_label text NOT NULL DEFAULT '',
  sku text NOT NULL DEFAULT '',
  price_cents int,
  stock_qty int NOT NULL DEFAULT 0,
  reserved_qty int NOT NULL DEFAULT 0,
  manage_inventory boolean NOT NULL DEFAULT true,
  allow_backorder boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  cost_usd numeric,
  margin_percent numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- An existing staging database keeps its tables; add every column the shop queries
-- rely on if it is still missing.
ALTER TABLE public.shop_categories ADD COLUMN IF NOT EXISTS gym_id uuid;
ALTER TABLE public.shop_categories ADD COLUMN IF NOT EXISTS sort_order int NOT NULL DEFAULT 10;
ALTER TABLE public.shop_categories ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.shop_categories ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS gym_id uuid;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS category_slug text NOT NULL DEFAULT 'gear';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS code text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS subtitle text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'EUR';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS image_url text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS badge text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS badge_type text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS sort_order int NOT NULL DEFAULT 0;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS view_count int NOT NULL DEFAULT 0;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS supplier_name text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS source_url text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS external_id text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS cost_usd numeric;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS sample_cost_usd numeric;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS margin_percent numeric;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS usd_to_eur numeric;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS rounding_rule text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS calculated_price_cents int;
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Russian translations of the editorial shop texts (additive, safe to re-run).
-- German stays the source text; an empty value means "fall back to German".
ALTER TABLE public.shop_categories ADD COLUMN IF NOT EXISTS name_ru text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS name_ru text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS subtitle_ru text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS description_ru text NOT NULL DEFAULT '';
ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS badge_ru text NOT NULL DEFAULT '';

ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS size_label text NOT NULL DEFAULT '';
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS sku text NOT NULL DEFAULT '';
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS price_cents int;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS stock_qty int NOT NULL DEFAULT 0;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS reserved_qty int NOT NULL DEFAULT 0;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS manage_inventory boolean NOT NULL DEFAULT true;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS allow_backorder boolean NOT NULL DEFAULT false;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS sort_order int NOT NULL DEFAULT 0;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS cost_usd numeric;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS margin_percent numeric;
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Upgrade path for an existing staging database that still carries the legacy columns
-- (shop_products.category_id/active, shop_variants.size/stock, shop_categories.active).
-- Values are carried over before the legacy columns are dropped, so no data is lost.
DO $shop_upgrade$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'shop_categories' AND column_name = 'active') THEN
    ALTER TABLE public.shop_categories ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
    EXECUTE 'UPDATE public.shop_categories SET is_active = active';
    ALTER TABLE public.shop_categories DROP COLUMN active;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'shop_products' AND column_name = 'active') THEN
    ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft';
    EXECUTE 'UPDATE public.shop_products SET status = CASE WHEN active THEN ''published'' ELSE ''draft'' END';
    ALTER TABLE public.shop_products DROP COLUMN active;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'shop_products' AND column_name = 'category_id') THEN
    ALTER TABLE public.shop_products ADD COLUMN IF NOT EXISTS category_slug text NOT NULL DEFAULT 'gear';
    EXECUTE 'UPDATE public.shop_products p SET category_slug = c.slug FROM public.shop_categories c WHERE p.category_id = c.id';
    ALTER TABLE public.shop_products DROP COLUMN category_id;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'shop_variants' AND column_name = 'size') THEN
    ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS size_label text NOT NULL DEFAULT '';
    EXECUTE 'UPDATE public.shop_variants SET size_label = size';
    ALTER TABLE public.shop_variants DROP COLUMN size;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'shop_variants' AND column_name = 'stock') THEN
    ALTER TABLE public.shop_variants ADD COLUMN IF NOT EXISTS stock_qty int NOT NULL DEFAULT 0;
    EXECUTE 'UPDATE public.shop_variants SET stock_qty = stock';
    ALTER TABLE public.shop_variants DROP COLUMN stock;
  END IF;
END
$shop_upgrade$;

-- Rows created before the shop contract existed carry no gym_id. Assign the single gym
-- when the database has exactly one (the staging setup), never a guess among several.
UPDATE public.shop_categories SET gym_id = (SELECT id FROM public.gyms)
 WHERE gym_id IS NULL AND (SELECT count(*) FROM public.gyms) = 1;
UPDATE public.shop_products SET gym_id = (SELECT id FROM public.gyms)
 WHERE gym_id IS NULL AND (SELECT count(*) FROM public.gyms) = 1;

CREATE TABLE IF NOT EXISTS public.shop_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  discount_percent int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.shop_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  customer_name text NOT NULL,
  total_cents int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.shop_orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.shop_products(id) ON DELETE SET NULL,
  qty int NOT NULL DEFAULT 1,
  unit_price_cents int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.shop_product_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.shop_products(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now()
);

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON public.class_types, public.class_sessions, public.blog_posts, public.tournaments, public.shop_categories, public.shop_products, public.shop_variants TO anon;

-- Helper for auth.uid() compatibility inside RLS policies (SECURITY DEFINER avoids 42P17 recursion!)
CREATE OR REPLACE FUNCTION public.staging_uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT COALESCE(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif((current_setting('request.jwt.claims', true)::jsonb)->>'sub', '')
  )::uuid;
$$;

CREATE OR REPLACE FUNCTION public.staging_role() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = public.staging_uid() LIMIT 1;
$$;

-- Enable REAL Row Level Security (RLS) for member isolation tests!
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_self_read ON public.profiles;
CREATE POLICY profiles_self_read ON public.profiles FOR SELECT TO authenticated
  USING (id = public.staging_uid() OR public.staging_role() IN ('owner','developer','coach','trainer'));

DROP POLICY IF EXISTS subs_self_read ON public.subscriptions;
CREATE POLICY subs_self_read ON public.subscriptions FOR SELECT TO authenticated
  USING (profile_id = public.staging_uid() OR public.staging_role() IN ('owner','developer'));

DROP POLICY IF EXISTS payments_self_read ON public.member_payments;
CREATE POLICY payments_self_read ON public.member_payments FOR SELECT TO authenticated
  USING (profile_id = public.staging_uid() OR public.staging_role() IN ('owner','developer'));

DROP POLICY IF EXISTS attendances_self_read ON public.attendances;
CREATE POLICY attendances_self_read ON public.attendances FOR SELECT TO authenticated
  USING (profile_id = public.staging_uid() OR public.staging_role() IN ('owner','developer','coach','trainer'));

-- Staging helper matching PHP /api/admin/attendances/{id}/points RPC contract
CREATE OR REPLACE FUNCTION public.adjust_attendance_points(
  p_attendance_id uuid,
  p_delta integer,
  p_actor_id uuid,
  p_note text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  performance_points integer,
  performance_note text,
  evaluated_by uuid,
  evaluated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.attendances a
  SET
    performance_points = COALESCE(a.performance_points, 0) + p_delta,
    performance_note = CASE WHEN p_note IS NOT NULL THEN p_note ELSE a.performance_note END,
    evaluated_by = p_actor_id,
    evaluated_at = now()
  WHERE a.id = p_attendance_id
  RETURNING a.id, a.performance_points, a.performance_note, a.evaluated_by, a.evaluated_at;
END;
$$;
GRANT EXECUTE ON FUNCTION public.adjust_attendance_points(uuid, integer, uuid, text) TO service_role;

-- Staging-only completion of the tournament tables to the columns the PHP code reads
-- (lib/tournament.php / index.php): weighed status, class assignment, gear flags, match metadata.
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS event_date date;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS starts_at timestamptz;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS location text;

ALTER TABLE public.tournament_divisions ADD COLUMN IF NOT EXISTS discipline text NOT NULL DEFAULT 'grappling';
ALTER TABLE public.tournament_divisions ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;
ALTER TABLE public.tournament_divisions ADD COLUMN IF NOT EXISTS weight_label text;
ALTER TABLE public.tournament_divisions ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS profile_id uuid;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS guest_name text;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS guest_club text;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS guest_contact text;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS discipline text NOT NULL DEFAULT 'grappling';
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS experience_level text NOT NULL DEFAULT 'beginner';
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS age_group text;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS weight_category text;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS actual_weight_kg numeric;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS weighed_in boolean NOT NULL DEFAULT false;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS weighed_in_at timestamptz;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS weighed_in_by uuid;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS has_headgear boolean NOT NULL DEFAULT false;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS has_shinguards boolean NOT NULL DEFAULT false;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS source text;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS final_placement integer;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS match_order integer NOT NULL DEFAULT 0;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS round_label text;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS red_registration_id uuid;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS blue_registration_id uuid;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS red_score integer;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS blue_score integer;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS winner_registration_id uuid;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS result_type text;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS started_at timestamptz;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS duration_sec integer;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS weigh_in_at timestamptz;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.gym_settings ADD COLUMN IF NOT EXISTS theme jsonb;

-- The PHP write path (POST /api/admin/tournaments/{id}/registrations) never sets
-- fighter_name; guests are stored in guest_name. Keep the legacy column optional.
ALTER TABLE public.tournament_registrations ALTER COLUMN fighter_name DROP NOT NULL;
