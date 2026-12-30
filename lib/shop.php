<?php
declare(strict_types=1);

/**
 * TBT Fight Club Shop helpers (BorzSport-style native catalog, variants,
 * stocked/reserved inventory, EK/margin calculator, orders & metrics).
 */

function tbt_shop_slugify(string $text): string
{
    $text = mb_strtolower(trim($text), 'UTF-8');
    $map = ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss'];
    $text = strtr($text, $map);
    $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? '';
    return trim($text, '-') ?: ('produkt-' . substr(bin2hex(random_bytes(3)), 0, 6));
}

function tbt_shop_shipping_cents(string $method): int
{
    return match ($method) {
        'shipping_standard' => 1000,
        'shipping_express' => 1000,
        default => 0,
    };
}

function tbt_shop_calc_target_price_cents(
    float $costUsd,
    float $marginPercent,
    float $usdToEur,
    string $roundingRule = 'up_to_5_x.99'
): int {
    if ($costUsd <= 0 || $usdToEur <= 0) {
        return 0;
    }
    $rawEur = $costUsd * $usdToEur * (1.0 + ($marginPercent / 100.0));
    if ($rawEur <= 0) {
        return 0;
    }
    return match ($roundingRule) {
        'up_to_5_x.99' => (int) round((ceil($rawEur / 5.0) * 5.0 - 0.01) * 100),
        'x.90' => (int) round((floor($rawEur) + 0.90) * 100),
        default => (int) round($rawEur * 100),
    };
}

function tbt_shop_format_eur(int $cents): string
{
    return number_format($cents / 100, 2, ',', '.') . ' €';
}

/**
 * Strip internal sourcing/margin fields before exposing a product publicly.
 *
 * @param array<string, mixed> $p
 * @param array<int, array<string, mixed>> $variants
 * @return array<string, mixed>
 */
function tbt_shop_public_product(array $p, array $variants): array
{
    $pubVariants = [];
    $totalAvailable = 0;
    foreach ($variants as $v) {
        if (empty($v['is_active'])) {
            continue;
        }
        $stocked = (int) ($v['stock_qty'] ?? 0);
        $reserved = (int) ($v['reserved_qty'] ?? 0);
        $available = max(0, $stocked - $reserved);
        $manage = array_key_exists('manage_inventory', $v) ? (bool) $v['manage_inventory'] : true;
        $allowBackorder = !empty($v['allow_backorder']);
        $inStock = !$manage || $allowBackorder || $available > 0;
        if ($manage) {
            $totalAvailable += $available;
        }
        $pubVariants[] = [
            'id' => (string) $v['id'],
            'size' => (string) $v['size_label'],
            'sku' => (string) ($v['sku'] ?? ''),
            'priceCents' => $v['price_cents'] !== null ? (int) $v['price_cents'] : (int) ($p['price_cents'] ?? 0),
            'available' => $manage ? $available : null,
            'manageInventory' => $manage,
            'allowBackorder' => $allowBackorder,
            'inStock' => $inStock,
        ];
    }

    $images = [];
    if (isset($p['images']) && is_array($p['images'])) {
        foreach ($p['images'] as $img) {
            if (is_string($img) && trim($img) !== '') {
                $images[] = trim($img);
            }
        }
    }
    $mainImg = (string) ($p['image_url'] ?? '');
    if ($mainImg !== '' && !in_array($mainImg, $images, true)) {
        array_unshift($images, $mainImg);
    }
    if ($mainImg === '' && !empty($images)) {
        $mainImg = $images[0];
    }

    return [
        'id' => (string) ($p['slug'] ?: $p['id']),
        'dbId' => (string) $p['id'],
        'category' => (string) ($p['category_slug'] ?? 'gear'),
        'slug' => (string) ($p['slug'] ?? ''),
        'code' => (string) ($p['code'] ?? ''),
        'name' => (string) ($p['name'] ?? ''),
        'nameRu' => (string) ($p['name_ru'] ?? ''),
        'subtitle' => (string) ($p['subtitle'] ?? ''),
        'subtitleRu' => (string) ($p['subtitle_ru'] ?? ''),
        'desc' => (string) ($p['description'] ?? ''),
        'descRu' => (string) ($p['description_ru'] ?? ''),
        'price' => (int) ($p['price_cents'] ?? 0),
        'currency' => (string) ($p['currency'] ?? 'EUR'),
        'image' => $mainImg,
        'images' => $images,
        'badge' => (string) ($p['badge'] ?? ''),
        'badgeRu' => (string) ($p['badge_ru'] ?? ''),
        'badgeType' => (string) ($p['badge_type'] ?? ''),
        'totalAvailable' => $totalAvailable,
        'inStock' => count(array_filter($pubVariants, static fn(array $v): bool => $v['inStock'])) > 0,
        'variants' => $pubVariants,
        'sizes' => array_map(static fn(array $v): string => $v['size'], $pubVariants),
    ];
}

/**
 * Trim an editorial text and enforce a length limit. Returns null when the
 * value is too long, so callers can reject it instead of truncating silently.
 */
function tbt_shop_clean_text($value, int $maxLength): ?string
{
    $text = trim((string) ($value ?? ''));
    if (mb_strlen($text) > $maxLength) {
        return null;
    }
    return $text;
}

/**
 * Does the connected database carry the column? A missing translation column
 * must not break the German-only shop, so the admin routes ask first.
 */
function tbt_shop_column_exists(string $table, string $column): bool
{
    static $cache = [];
    $key = $table . '.' . $column;
    if (isset($cache[$key])) {
        return $cache[$key];
    }
    $res = SupabaseClient::request('GET', '/rest/v1/' . $table . '?select=' . rawurlencode($column) . '&limit=1');
    $cache[$key] = (bool) $res['ok'];
    return $cache[$key];
}

/**
 * True when both catalogue tables carry their Russian columns.
 */
function tbt_shop_translations_supported(): bool
{
    return tbt_shop_column_exists('shop_products', 'name_ru')
        && tbt_shop_column_exists('shop_categories', 'name_ru');
}

/**
 * Classify the RU keys of a request body.
 *
 * @param array<string, mixed> $body
 * @param array<int, string>   $fields
 * @return string "none" (no RU key), "empty" (only blank values) or "text"
 */
function tbt_shop_ru_payload_state(array $body, array $fields): string
{
    $state = 'none';
    foreach ($fields as $field) {
        if (!array_key_exists($field, $body)) {
            continue;
        }
        if ($state === 'none') {
            $state = 'empty';
        }
        if (trim((string) ($body[$field] ?? '')) !== '') {
            return 'text';
        }
    }
    return $state;
}

/**
 * Load categories, products and variants for the TBT gym.
 *
 * @return array{categories: array<int, array<string, mixed>>, products: array<int, array<string, mixed>>, variantsByProduct: array<string, array<int, array<string, mixed>>>}
 */
/**
 * Per-club module switches stored as gym_settings.data-><key> (e.g. shop_enabled,
 * tournaments_enabled). Missing, unreadable or malformed values mean "enabled":
 * a failed lookup must never hide a section for visitors.
 *
 * @return array<string, mixed>
 */
function tbt_module_settings(): array
{
    static $data = null;
    if ($data !== null) {
        return $data;
    }
    $data = [];
    try {
        $gymId = tbt_resolve_gym_id();
        $res = SupabaseClient::request(
            'GET',
            '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=data&limit=1'
        );
        if ($res['ok'] && is_array($res['data']) && isset($res['data'][0]['data']) && is_array($res['data'][0]['data'])) {
            $data = $res['data'][0]['data'];
        }
    } catch (\Throwable) {
        $data = [];
    }
    return $data;
}

function tbt_module_enabled(string $key): bool
{
    $data = tbt_module_settings();
    if (!array_key_exists($key, $data) || $data[$key] === null) {
        return true;
    }
    $parsed = filter_var($data[$key], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    return $parsed ?? true;
}

/** Public shop switch (gym_settings.data->shop_enabled). */
function tbt_shop_enabled(): bool
{
    return tbt_module_enabled('shop_enabled');
}

/** Public tournaments switch (gym_settings.data->tournaments_enabled). */
function tbt_tournaments_enabled(): bool
{
    return tbt_module_enabled('tournaments_enabled');
}

function tbt_shop_load_catalog(bool $publicOnly = true): array
{
    $gymId = tbt_resolve_gym_id();
    $failed = false;
    $catFilter = $publicOnly ? '&is_active=eq.true' : '';
    $catRes = SupabaseClient::request(
        'GET',
        '/rest/v1/shop_categories?gym_id=eq.' . rawurlencode($gymId) . $catFilter . '&order=sort_order.asc,name.asc'
    );
    if (!$catRes['ok']) {
        $failed = true;
    }
    $categories = ($catRes['ok'] && is_array($catRes['data'])) ? $catRes['data'] : [];

    $prodFilter = $publicOnly ? '&status=eq.published' : '';
    $prodRes = SupabaseClient::request(
        'GET',
        '/rest/v1/shop_products?gym_id=eq.' . rawurlencode($gymId) . $prodFilter . '&order=sort_order.asc,created_at.desc'
    );
    if (!$prodRes['ok']) {
        $failed = true;
    }
    $products = ($prodRes['ok'] && is_array($prodRes['data'])) ? $prodRes['data'] : [];

    $variantsByProduct = [];
    if (!empty($products)) {
        $ids = array_map(static fn(array $p): string => (string) $p['id'], $products);
        $inList = implode(',', array_map('rawurlencode', $ids));
        $vFilter = $publicOnly ? '&is_active=eq.true' : '';
        $vRes = SupabaseClient::request(
            'GET',
            '/rest/v1/shop_variants?product_id=in.(' . $inList . ')' . $vFilter . '&order=sort_order.asc,size_label.asc'
        );
        // A failed variant query must not look like "no sizes left": report the failure
        // so callers can show an error instead of an out-of-stock catalogue.
        if (!$vRes['ok']) {
            $failed = true;
        }
        if ($vRes['ok'] && is_array($vRes['data'])) {
            foreach ($vRes['data'] as $v) {
                $pid = (string) ($v['product_id'] ?? '');
                if ($pid !== '') {
                    $variantsByProduct[$pid][] = $v;
                }
            }
        }
    }

    return [
        'categories' => $categories,
        'products' => $products,
        'variantsByProduct' => $variantsByProduct,
        'failed' => $failed,
    ];
}

/**
 * Validate a coupon code and return discount cents for the given subtotal.
 *
 * @return array{ok: bool, error?: string, coupon?: array<string, mixed>, discountCents: int}
 */
function tbt_shop_validate_coupon(string $code, int $subtotalCents): array
{
    $clean = strtoupper(trim($code));
    if ($clean === '') {
        return ['ok' => true, 'discountCents' => 0];
    }
    $gymId = tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/shop_coupons?gym_id=eq.' . rawurlencode($gymId)
        . '&code=eq.' . rawurlencode($clean)
        . '&is_active=eq.true&limit=1'
    );
    if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
        return ['ok' => false, 'error' => 'Rabattcode nicht gefunden oder inaktiv.', 'discountCents' => 0];
    }
    $c = $res['data'][0];
    if (!empty($c['expires_at']) && strtotime((string) $c['expires_at']) < time()) {
        return ['ok' => false, 'error' => 'Rabattcode ist abgelaufen.', 'discountCents' => 0];
    }
    if ($c['max_uses'] !== null && (int) $c['used_count'] >= (int) $c['max_uses']) {
        return ['ok' => false, 'error' => 'Rabattcode wurde bereits vollständig eingelöst.', 'discountCents' => 0];
    }
    $minOrder = (int) ($c['min_order_cents'] ?? 0);
    if ($subtotalCents < $minOrder) {
        return [
            'ok' => false,
            'error' => 'Mindestbestellwert für diesen Code: ' . tbt_shop_format_eur($minOrder),
            'discountCents' => 0,
        ];
    }

    $type = (string) ($c['discount_type'] ?? 'percent');
    $val = max(0, (int) ($c['discount_value'] ?? 0));
    $discount = $type === 'fixed'
        ? min($subtotalCents, $val)
        : min($subtotalCents, (int) round($subtotalCents * min(100, $val) / 100));

    return ['ok' => true, 'coupon' => $c, 'discountCents' => $discount];
}

function tbt_shop_generate_order_number(): string
{
    $year = date('Y');
    $rand = strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));
    return "TBT-{$year}-{$rand}";
}

/**
 * Reserve or release variant quantities for an order.
 * $mode: 'reserve' | 'release' | 'fulfill'
 *
 * @param array<int, array<string, mixed>> $items
 */
function tbt_shop_apply_stock_change(array $items, string $mode): void
{
    foreach ($items as $item) {
        $vid = (string) ($item['variant_id'] ?? '');
        $qty = max(0, (int) ($item['quantity'] ?? 0));
        if ($vid === '' || $qty <= 0) {
            continue;
        }
        $vRes = SupabaseClient::request('GET', '/rest/v1/shop_variants?id=eq.' . rawurlencode($vid) . '&limit=1');
        if (!$vRes['ok'] || !is_array($vRes['data']) || empty($vRes['data'][0])) {
            continue;
        }
        $v = $vRes['data'][0];
        if (array_key_exists('manage_inventory', $v) && !$v['manage_inventory']) {
            continue;
        }
        $stock = (int) ($v['stock_qty'] ?? 0);
        $reserved = (int) ($v['reserved_qty'] ?? 0);
        $patch = [];
        if ($mode === 'reserve') {
            $patch['reserved_qty'] = $reserved + $qty;
        } elseif ($mode === 'release') {
            $patch['reserved_qty'] = max(0, $reserved - $qty);
        } elseif ($mode === 'fulfill') {
            $patch['stock_qty'] = max(0, $stock - $qty);
            $patch['reserved_qty'] = max(0, $reserved - $qty);
        } else {
            continue;
        }
        $patch['updated_at'] = gmdate('c');
        SupabaseClient::request('PATCH', '/rest/v1/shop_variants?id=eq.' . rawurlencode($vid), $patch);
    }
}

/**
 * Build a prefilled WhatsApp checkout URL for a saved order.
 *
 * @param array<string, mixed> $order
 * @param array<int, array<string, mixed>> $items
 */
function tbt_shop_whatsapp_url(array $order, array $items): string
{
    $lines = [
        'Hallo TBT Fight Club, meine Bestellung ' . ($order['order_number'] ?? '') . ':',
        '',
    ];
    foreach ($items as $it) {
        $lines[] = $it['quantity'] . 'x ' . $it['product_name']
            . ($it['size_label'] !== '' ? ' (Größe: ' . $it['size_label'] . ')' : '')
            . ' – ' . tbt_shop_format_eur((int) $it['line_total_cents']);
    }
    $lines[] = '';
    if ((int) ($order['discount_cents'] ?? 0) > 0) {
        $lines[] = 'Rabatt (' . ($order['discount_code'] ?? '') . '): -' . tbt_shop_format_eur((int) $order['discount_cents']);
    }
    $method = (string) ($order['fulfillment_method'] ?? 'pickup');
    $methodLabel = match ($method) {
        'shipping_standard' => 'Standard-Versand (+10,00 €)',
        'shipping_express' => 'Express-Versand (+10,00 €)',
        default => 'Abholung im Club (Hasnerstraße 76, 1160 Wien)',
    };
    $lines[] = 'Übergabe: ' . $methodLabel;
    if ($method !== 'pickup' && trim((string) ($order['shipping_address'] ?? '')) !== '') {
        $lines[] = 'Adresse: ' . trim((string) $order['shipping_address']);
    }
    $lines[] = 'Gesamt: ' . tbt_shop_format_eur((int) ($order['total_cents'] ?? 0));
    $lines[] = 'Name: ' . (string) ($order['customer_name'] ?? '');
    if (trim((string) ($order['customer_phone'] ?? '')) !== '') {
        $lines[] = 'Telefon: ' . trim((string) $order['customer_phone']);
    }
    if (trim((string) ($order['notes'] ?? '')) !== '') {
        $lines[] = 'Hinweis: ' . trim((string) $order['notes']);
    }

    $waNum = preg_replace('/\D+/', '', TBT_WHATSAPP_NUMBER) ?: '436765712825';
    return 'https://wa.me/' . $waNum . '?text=' . rawurlencode(implode("\n", $lines));
}
