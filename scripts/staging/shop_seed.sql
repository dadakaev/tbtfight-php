-- Synthetic catalogue for the isolated shop contract test.
-- Only proven status values are used: published, draft, archived (see index.php).

INSERT INTO public.gyms (id, name, slug) VALUES
  ('11111111-0000-4000-8000-000000000001', 'TBT Fight Club', 'tbt')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shop_categories (id, gym_id, name, slug, sort_order, is_active) VALUES
  ('22222222-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'Fight Gear', 'gear', 10, true),
  ('22222222-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000001', 'Alte Kollektion', 'alte-kollektion', 20, false),
  ('22222222-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000009', 'Fremder Club', 'fremder-club', 10, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shop_products (id, gym_id, category_slug, slug, code, name, price_cents, status, sort_order) VALUES
  ('33333333-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'gear', 'activity-tshirt', 'TBT-ACT', 'Synthetisches Shirt', 2900, 'published', 1),
  ('33333333-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000001', 'alte-kollektion', 'archive-tshirt', 'TBT-ARC', 'Synthetisches Shirt alt', 1900, 'published', 2),
  ('33333333-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000001', 'gear', 'draft-hoodie', 'TBT-DRF', 'Synthetischer Hoodie Entwurf', 5900, 'draft', 3),
  ('33333333-0000-4000-8000-000000000004', '11111111-0000-4000-8000-000000000001', 'gear', 'archived-shorts', 'TBT-ARCH', 'Synthetische Shorts archiviert', 4900, 'archived', 4),
  ('33333333-0000-4000-8000-000000000005', '11111111-0000-4000-8000-000000000001', 'gear', 'single-size-mouthguard', 'TBT-MG', 'Synthetischer Mundschutz', 1200, 'published', 5),
  ('33333333-0000-4000-8000-000000000006', '11111111-0000-4000-8000-000000000009', 'fremder-club', 'fremder-club-shirt', 'TBT-FREMD', 'Fremdes Club-Shirt', 990, 'published', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shop_variants (id, product_id, size_label, sku, stock_qty, reserved_qty, manage_inventory, allow_backorder, is_active, sort_order) VALUES
  ('44444444-0000-4000-8000-000000000001', '33333333-0000-4000-8000-000000000001', 'M', 'TBT-ACT-M', 5, 0, true, false, true, 1),
  ('44444444-0000-4000-8000-000000000002', '33333333-0000-4000-8000-000000000001', 'L', 'TBT-ACT-L', 5, 0, true, false, false, 2),
  ('44444444-0000-4000-8000-000000000003', '33333333-0000-4000-8000-000000000002', 'S', 'TBT-ARC-S', 0, 0, true, false, true, 1);
