-- TBT shop catalogue: Russian translations next to the German source texts.
--
-- Additive, idempotent, safe to re-run. Only adds columns, changes no existing
-- value, no index, no constraint on existing data.
--
--   shop_products  -> name_ru, subtitle_ru, description_ru, badge_ru
--   shop_categories-> name_ru
--
-- Every column is `text NOT NULL DEFAULT ''`; an empty string means "no Russian
-- text maintained" and the shop falls back to the German original.
--
-- Run locally / later on production (separate approval):
--   psql -v ON_ERROR_STOP=1 -f scripts/staging/migrations/20261230_shop_i18n_ru.sql
-- Afterwards PostgREST must reload its schema cache:
--   NOTIFY pgrst, 'reload schema';   (or restart the PostgREST container)

BEGIN;

-- Bounded lock time: if another session holds the table lock, abort instead of
-- blocking the running club panel.
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.shop_products
  ADD COLUMN IF NOT EXISTS name_ru        text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS subtitle_ru    text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS description_ru text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS badge_ru       text NOT NULL DEFAULT '';

ALTER TABLE public.shop_categories
  ADD COLUMN IF NOT EXISTS name_ru text NOT NULL DEFAULT '';

COMMIT;

-- Verification: prints the five columns with their actual definition.
-- Expected for every row: type text | is_nullable NO | default ''::text
SELECT table_name,
       column_name,
       data_type,
       is_nullable,
       column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (   (table_name = 'shop_products'   AND column_name IN ('name_ru','subtitle_ru','description_ru','badge_ru'))
       OR (table_name = 'shop_categories' AND column_name = 'name_ru') )
ORDER BY table_name, column_name;
