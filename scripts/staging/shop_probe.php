<?php
declare(strict_types=1);

/**
 * Isolated probe for the public shop path.
 *
 * Runs the real catalogue loader (tbt_shop_load_catalog) plus the public
 * projection (tbt_shop_public_product) against the throw-away shop database
 * and prints the result as JSON. Optional first argument: a file to require
 * instead of lib/shop.php (used for mutant runs).
 */

$libFile = $argv[1] ?? '/var/www/html/lib/shop.php';

require_once '/var/www/html/config.php';
require_once '/var/www/html/lib/supabase.php';
require_once $libFile;

// tbt_resolve_gym_id() lives in index.php; the probe only needs the same idea.
function tbt_resolve_gym_id(): string
{
    $res = SupabaseClient::request('GET', '/rest/v1/gyms?slug=eq.tbt&select=id&limit=1');
    if ($res['ok'] && !empty($res['data'][0]['id'])) {
        return (string) $res['data'][0]['id'];
    }
    return '00000000-0000-4000-8000-000000000000';
}

$catalog = tbt_shop_load_catalog(true);
$products = [];
foreach ($catalog['products'] as $p) {
    $pid = (string) $p['id'];
    $pub = tbt_shop_public_product($p, $catalog['variantsByProduct'][$pid] ?? []);
    $products[] = [
        'id' => $pub['id'],
        'name' => $pub['name'],
        'price' => $pub['price'],
        'sizes' => $pub['sizes'],
        'inStock' => $pub['inStock'],
    ];
}

echo json_encode([
    'failed' => !empty($catalog['failed']),
    'categories' => array_map(static fn(array $c): string => (string) $c['slug'], $catalog['categories']),
    'count' => count($products),
    'products' => $products,
], JSON_UNESCAPED_UNICODE), "\n";
