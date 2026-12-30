<?php
declare(strict_types=1);

/**
 * Club settings (contact, opening hours, rules), extended feature-toggle modules,
 * and pricing plans stored in Supabase (`gym_settings`, `pricing_plans`).
 */

function tbt_default_opening_hours(): array
{
    return [
        'mon' => ['open' => '18:00', 'close' => '21:00', 'closed' => false],
        'tue' => ['open' => '18:00', 'close' => '21:00', 'closed' => false],
        'wed' => ['open' => '18:00', 'close' => '21:00', 'closed' => false],
        'thu' => ['open' => '18:00', 'close' => '21:00', 'closed' => false],
        'fri' => ['open' => '18:00', 'close' => '21:00', 'closed' => false],
        'sat' => ['open' => null, 'close' => null, 'closed' => true],
        'sun' => ['open' => null, 'close' => null, 'closed' => true],
    ];
}

function tbt_default_club_settings(): array
{
    return [
        'name' => 'TBT Fight Club',
        'address_line1' => 'Hasnerstraße 76',
        'address_line2' => '',
        'postal_code' => '1160',
        'city' => 'Wien',
        'country' => 'Österreich',
        'phone' => '+43 676 571 28 25',
        'whatsapp' => TBT_WHATSAPP_NUMBER,
        'email' => 'info@tbtfightclub.at',
        'website' => TBT_SITE_URL,
        'public_transport' => 'U3 / U6 in unmittelbarer Nähe',
        'parking_info' => '',
        'opening_hours' => tbt_default_opening_hours(),
        'house_rules' => '',
        'cancellation_policy' => '',
        'pricing_info' => 'Barzahlung im Club oder Überweisung / Karte.',
        'enrollment_fee' => 0.0,
    ];
}

function tbt_club_settings_cache_path(): string
{
    return sys_get_temp_dir() . '/tbt_club_settings_cache_v1.json';
}

function tbt_clean_text_field(mixed $raw, int $maxLen = 200): string
{
    $s = is_string($raw) ? trim($raw) : '';
    if ($s === '') {
        return '';
    }
    return function_exists('mb_substr') ? mb_substr($s, 0, $maxLen, 'UTF-8') : substr($s, 0, $maxLen);
}

function tbt_clean_whatsapp_digits(mixed $raw): string
{
    $digits = preg_replace('/[^0-9]+/', '', is_string($raw) ? $raw : '') ?? '';
    return substr($digits, 0, 20);
}

function tbt_clean_time_hhmm(mixed $raw): ?string
{
    $s = is_string($raw) ? trim($raw) : '';
    if (preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $s) === 1) {
        return $s;
    }
    return null;
}

function tbt_parse_opening_hours(mixed $raw): array
{
    $defaults = tbt_default_opening_hours();
    if (!is_array($raw)) {
        return $defaults;
    }
    $out = [];
    foreach (['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as $day) {
        $entry = $raw[$day] ?? null;
        if (!is_array($entry)) {
            $out[$day] = $defaults[$day];
            continue;
        }
        $closed = !empty($entry['closed']);
        $open = $closed ? null : tbt_clean_time_hhmm($entry['open'] ?? null);
        $close = $closed ? null : tbt_clean_time_hhmm($entry['close'] ?? null);
        $out[$day] = [
            'open' => $open,
            'close' => $close,
            'closed' => $closed || ($open === null && $close === null),
        ];
    }
    return $out;
}

function tbt_sanitize_club_settings(array $raw): array
{
    $defaults = tbt_default_club_settings();
    $name = tbt_clean_text_field($raw['name'] ?? '', 120);
    if ($name === '') {
        $name = (string) $defaults['name'];
    }
    $email = tbt_clean_text_field($raw['email'] ?? '', 160);
    if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $email = (string) $defaults['email'];
    }
    $website = tbt_clean_text_field($raw['website'] ?? '', 250);
    if ($website !== '' && !preg_match('#^https?://#i', $website)) {
        $website = 'https://' . $website;
    }
    $wa = tbt_clean_whatsapp_digits($raw['whatsapp'] ?? '');
    if ($wa === '') {
        $wa = tbt_clean_whatsapp_digits($raw['phone'] ?? '');
    }
    if ($wa === '') {
        $wa = TBT_WHATSAPP_NUMBER;
    }
    $fee = isset($raw['enrollment_fee']) && is_numeric($raw['enrollment_fee'])
        ? round(max(0.0, (float) $raw['enrollment_fee']), 2)
        : 0.0;

    return [
        'name' => $name,
        'address_line1' => tbt_clean_text_field($raw['address_line1'] ?? '', 160),
        'address_line2' => tbt_clean_text_field($raw['address_line2'] ?? '', 160),
        'postal_code' => tbt_clean_text_field($raw['postal_code'] ?? '', 20),
        'city' => tbt_clean_text_field($raw['city'] ?? '', 80),
        'country' => tbt_clean_text_field($raw['country'] ?? '', 80),
        'phone' => tbt_clean_text_field($raw['phone'] ?? '', 60),
        'whatsapp' => $wa,
        'email' => $email,
        'website' => $website,
        'public_transport' => tbt_clean_text_field($raw['public_transport'] ?? '', 200),
        'parking_info' => tbt_clean_text_field($raw['parking_info'] ?? '', 200),
        'opening_hours' => tbt_parse_opening_hours($raw['opening_hours'] ?? null),
        'house_rules' => tbt_clean_text_field($raw['house_rules'] ?? '', 4000),
        'cancellation_policy' => tbt_clean_text_field($raw['cancellation_policy'] ?? '', 4000),
        'pricing_info' => tbt_clean_text_field($raw['pricing_info'] ?? '', 500),
        'enrollment_fee' => $fee,
    ];
}

function tbt_get_club_settings(?string $gymId = null, bool $bypassCache = false): array
{
    static $memSettings = null;
    if (!$bypassCache && $memSettings !== null) {
        return $memSettings;
    }

    $cacheFile = tbt_club_settings_cache_path();
    if (!$bypassCache && is_file($cacheFile) && (time() - (int) @filemtime($cacheFile)) < 30) {
        $rawCache = @file_get_contents($cacheFile);
        if (is_string($rawCache) && $rawCache !== '') {
            $decoded = json_decode($rawCache, true);
            if (is_array($decoded)) {
                $memSettings = $decoded;
                return $memSettings;
            }
        }
    }

    $gid = ($gymId !== null && $gymId !== '') ? $gymId : tbt_resolve_gym_id();
    $select = 'name,address_line1,address_line2,postal_code,city,country,phone,email,website,opening_hours,house_rules,cancellation_policy,pricing_info,public_transport,parking_info,enrollment_fee,data';
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gid) . '&select=' . rawurlencode($select) . '&limit=1'
    );

    $defaults = tbt_default_club_settings();
    if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0]) || !is_array($res['data'][0])) {
        $memSettings = $defaults;
        return $defaults;
    }

    $row = $res['data'][0];
    $bag = is_array($row['data'] ?? null) ? $row['data'] : [];
    $waFromBag = isset($bag['whatsapp']) && is_string($bag['whatsapp'])
        ? tbt_clean_whatsapp_digits($bag['whatsapp'])
        : '';

    $merged = [
        'name' => trim((string) ($row['name'] ?? '')) !== '' ? (string) $row['name'] : $defaults['name'],
        'address_line1' => (string) ($row['address_line1'] ?? $defaults['address_line1']),
        'address_line2' => (string) ($row['address_line2'] ?? ''),
        'postal_code' => (string) ($row['postal_code'] ?? $defaults['postal_code']),
        'city' => (string) ($row['city'] ?? $defaults['city']),
        'country' => (string) ($row['country'] ?? $defaults['country']),
        'phone' => (string) ($row['phone'] ?? $defaults['phone']),
        'whatsapp' => $waFromBag !== '' ? $waFromBag : (tbt_clean_whatsapp_digits($row['phone'] ?? '') ?: TBT_WHATSAPP_NUMBER),
        'email' => (string) ($row['email'] ?? $defaults['email']),
        'website' => (string) ($row['website'] ?? $defaults['website']),
        'public_transport' => (string) ($row['public_transport'] ?? $defaults['public_transport']),
        'parking_info' => (string) ($row['parking_info'] ?? ''),
        'opening_hours' => tbt_parse_opening_hours($row['opening_hours'] ?? null),
        'house_rules' => (string) ($row['house_rules'] ?? ''),
        'cancellation_policy' => (string) ($row['cancellation_policy'] ?? ''),
        'pricing_info' => (string) ($row['pricing_info'] ?? $defaults['pricing_info']),
        'enrollment_fee' => isset($row['enrollment_fee']) && is_numeric($row['enrollment_fee'])
            ? round((float) $row['enrollment_fee'], 2)
            : 0.0,
    ];

    @file_put_contents($cacheFile, json_encode($merged, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $memSettings = $merged;
    return $merged;
}

function tbt_save_club_settings(array $settings, ?string $gymId = null): bool
{
    $gid = ($gymId !== null && $gymId !== '') ? $gymId : tbt_resolve_gym_id();
    $clean = tbt_sanitize_club_settings($settings);

    $curRes = SupabaseClient::request(
        'GET',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gid) . '&select=data&limit=1'
    );
    $bag = ($curRes['ok'] && is_array($curRes['data']) && isset($curRes['data'][0]['data']) && is_array($curRes['data'][0]['data']))
        ? $curRes['data'][0]['data']
        : [];
    $bag['whatsapp'] = $clean['whatsapp'];

    $payload = [
        'name' => $clean['name'],
        'address_line1' => $clean['address_line1'] !== '' ? $clean['address_line1'] : null,
        'address_line2' => $clean['address_line2'] !== '' ? $clean['address_line2'] : null,
        'postal_code' => $clean['postal_code'] !== '' ? $clean['postal_code'] : null,
        'city' => $clean['city'] !== '' ? $clean['city'] : null,
        'country' => $clean['country'] !== '' ? $clean['country'] : null,
        'phone' => $clean['phone'] !== '' ? $clean['phone'] : null,
        'email' => $clean['email'] !== '' ? $clean['email'] : null,
        'website' => $clean['website'] !== '' ? $clean['website'] : null,
        'public_transport' => $clean['public_transport'] !== '' ? $clean['public_transport'] : null,
        'parking_info' => $clean['parking_info'] !== '' ? $clean['parking_info'] : null,
        'opening_hours' => $clean['opening_hours'],
        'house_rules' => $clean['house_rules'] !== '' ? $clean['house_rules'] : null,
        'cancellation_policy' => $clean['cancellation_policy'] !== '' ? $clean['cancellation_policy'] : null,
        'pricing_info' => $clean['pricing_info'] !== '' ? $clean['pricing_info'] : null,
        'enrollment_fee' => $clean['enrollment_fee'],
        'data' => $bag,
        'updated_at' => gmdate('c'),
    ];

    $res = SupabaseClient::request(
        'PATCH',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gid) . '&select=gym_id',
        $payload,
        ['Prefer' => 'return=representation']
    );
    if (!$res['ok']) {
        return false;
    }

    @file_put_contents(tbt_club_settings_cache_path(), json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return true;
}

/**
 * Extended module keys stored in gym_settings.data JSONB.
 * Preserves existing shop_enabled & tournaments_enabled keys.
 */
function tbt_all_module_keys(): array
{
    return [
        'shop' => 'shop_enabled',
        'tournaments' => 'tournaments_enabled',
        'blog' => 'blog_enabled',
        'pricing' => 'pricing_enabled',
        'schedule' => 'schedule_enabled',
        'programs' => 'programs_enabled',
        'trainers' => 'trainers_enabled',
        'trial' => 'trial_enabled',
        'admin_turnier' => 'admin_turnier_enabled',
        'admin_blog' => 'admin_blog_enabled',
        'admin_trainers' => 'admin_trainers_enabled',
        'admin_shop' => 'admin_shop_enabled',
        'member_checkin' => 'member_checkin_enabled',
        'member_tournaments' => 'member_tournaments_enabled',
        'member_payments' => 'member_payments_enabled',
    ];
}

function tbt_get_all_modules(?string $gymId = null): array
{
    $gid = ($gymId !== null && $gymId !== '') ? $gymId : tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gid) . '&select=data&limit=1'
    );
    $bag = ($res['ok'] && is_array($res['data']) && isset($res['data'][0]['data']) && is_array($res['data'][0]['data']))
        ? $res['data'][0]['data']
        : [];
    $out = [];
    foreach (tbt_all_module_keys() as $publicKey => $colKey) {
        $raw = $bag[$colKey] ?? null;
        $out[$publicKey] = $raw === null
            ? true
            : (filter_var($raw, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? true);
    }
    return $out;
}

function tbt_build_extra_modules_style_tag(array $modules): string
{
    $rules = [];
    if (empty($modules['programs'])) {
        $rules[] = '#training, .main-nav a[href="#training"], .main-nav a[href="/training"], .footer-col a[href="#training"], .footer-col a[href="/training"] { display: none !important; }';
    }
    if (empty($modules['trainers'])) {
        $rules[] = '#trainer, .main-nav a[href="#trainer"], .main-nav a[href="/trainer"] { display: none !important; }';
    }
    if (empty($modules['schedule'])) {
        $rules[] = '#plan, .main-nav a[href="#plan"], .footer-col a[href="#plan"] { display: none !important; }';
    }
    if (empty($modules['pricing'])) {
        $rules[] = '#preise, .main-nav a[href="#preise"], .main-nav a[href="/preise"], .footer-col a[href="#preise"], .footer-col a[href="/preise"] { display: none !important; }';
    }
    if (empty($modules['blog'])) {
        $rules[] = '#journal, .main-nav a[href="/blog"], .footer-col a[href="/blog"] { display: none !important; }';
    }
    if (empty($modules['trial'])) {
        $rules[] = '#probetraining, .header-actions a[href="#probetraining"], .live-status-bar a[href="#probetraining"] { display: none !important; }';
    }
    if (empty($rules)) {
        return '';
    }
    return "<style id=\"tbt-modules-style\">\n" . implode("\n", $rules) . "\n</style>";
}

function tbt_pricing_cache_path(): string
{
    return sys_get_temp_dir() . '/tbt_pricing_plans_cache_v1.json';
}

function tbt_get_pricing_plans(?string $gymId = null, bool $bypassCache = false): array
{
    $cacheFile = tbt_pricing_cache_path();
    if (!$bypassCache && is_file($cacheFile) && (time() - (int) @filemtime($cacheFile)) < 30) {
        $rawCache = @file_get_contents($cacheFile);
        if (is_string($rawCache) && $rawCache !== '') {
            $decoded = json_decode($rawCache, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }
    }

    $gid = ($gymId !== null && $gymId !== '') ? $gymId : tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/pricing_plans?gym_id=eq.' . rawurlencode($gid) .
        '&select=id,category,duration_months,price_per_month,total_price,highlighted,active,updated_at' .
        '&order=category.asc,duration_months.desc'
    );
    $rows = ($res['ok'] && is_array($res['data'])) ? $res['data'] : [];
    if (empty($rows)) {
        $fallback = SupabaseClient::request(
            'GET',
            '/rest/v1/pricing_plans?select=id,category,duration_months,price_per_month,total_price,highlighted,active,updated_at&order=category.asc,duration_months.desc'
        );
        $rows = ($fallback['ok'] && is_array($fallback['data'])) ? $fallback['data'] : [];
    }

    $clean = [];
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $clean[] = [
            'id' => (string) ($row['id'] ?? ''),
            'category' => (string) ($row['category'] ?? 'adults'),
            'duration_months' => (int) ($row['duration_months'] ?? 1),
            'price_per_month' => round((float) ($row['price_per_month'] ?? 0), 2),
            'total_price' => isset($row['total_price']) && $row['total_price'] !== null ? round((float) $row['total_price'], 2) : null,
            'highlighted' => !empty($row['highlighted']),
            'active' => array_key_exists('active', $row) ? (bool) $row['active'] : true,
        ];
    }

    @file_put_contents($cacheFile, json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return $clean;
}

function tbt_save_pricing_plans(
    array $plans,
    ?float $enrollmentFee = null,
    ?string $pricingInfo = null,
    array $deleteIds = [],
    ?string $gymId = null
): array {
    $gid = ($gymId !== null && $gymId !== '') ? $gymId : tbt_resolve_gym_id();
    $allowedCats = ['kids', 'students', 'adults'];
    $allowedDurs = [1, 3, 6, 12];
    $now = gmdate('c');

    foreach ($deleteIds as $delId) {
        $id = trim((string) $delId);
        if ($id !== '' && preg_match('/^[0-9a-fA-F-]{36}$/', $id) === 1) {
            SupabaseClient::request('DELETE', '/rest/v1/pricing_plans?id=eq.' . rawurlencode($id));
        }
    }

    $seenPairs = [];
    foreach ($plans as $item) {
        if (!is_array($item)) {
            continue;
        }
        $cat = strtolower(trim((string) ($item['category'] ?? '')));
        $dur = (int) ($item['duration_months'] ?? 0);
        if (!in_array($cat, $allowedCats, true) || !in_array($dur, $allowedDurs, true)) {
            return ['ok' => false, 'error' => 'Ungültige Kategorie oder Laufzeit (erlaubt: 1, 3, 6 oder 12 Monate).'];
        }
        $pairKey = "{$cat}:{$dur}";
        if (isset($seenPairs[$pairKey])) {
            return ['ok' => false, 'error' => "Doppelter Tarif für {$cat} ({$dur} Monate). Jede Kombination darf nur einmal vorkommen."];
        }
        $seenPairs[$pairKey] = true;

        $ppm = isset($item['price_per_month']) && is_numeric($item['price_per_month'])
            ? round(max(0.0, (float) $item['price_per_month']), 2)
            : 0.0;
        $totalRaw = $item['total_price'] ?? null;
        $total = ($totalRaw !== null && $totalRaw !== '' && is_numeric($totalRaw))
            ? round(max(0.0, (float) $totalRaw), 2)
            : ($dur > 1 ? round($ppm * $dur, 2) : null);

        $rowPayload = [
            'category' => $cat,
            'duration_months' => $dur,
            'price_per_month' => $ppm,
            'total_price' => $total,
            'highlighted' => !empty($item['highlighted']),
            'active' => array_key_exists('active', $item) ? (bool) $item['active'] : true,
            'updated_at' => $now,
        ];

        $id = trim((string) ($item['id'] ?? ''));
        if ($id !== '' && preg_match('/^[0-9a-fA-F-]{36}$/', $id) === 1) {
            $res = SupabaseClient::request(
                'PATCH',
                '/rest/v1/pricing_plans?id=eq.' . rawurlencode($id),
                $rowPayload,
                ['Prefer' => 'return=minimal']
            );
            if (!$res['ok']) {
                return ['ok' => false, 'error' => 'Tarif konnte nicht aktualisiert werden: ' . (string) ($res['error'] ?? '')];
            }
        } else {
            $insertPayload = array_merge($rowPayload, ['gym_id' => $gid]);
            $res = SupabaseClient::request(
                'POST',
                '/rest/v1/pricing_plans',
                $insertPayload,
                ['Prefer' => 'return=minimal']
            );
            if (!$res['ok']) {
                $res2 = SupabaseClient::request(
                    'POST',
                    '/rest/v1/pricing_plans',
                    $rowPayload,
                    ['Prefer' => 'return=minimal']
                );
                if (!$res2['ok']) {
                    return ['ok' => false, 'error' => 'Neuer Tarif konnte nicht angelegt werden: ' . (string) ($res2['error'] ?? '')];
                }
            }
        }
    }

    $gsPatch = ['updated_at' => $now];
    if ($enrollmentFee !== null) {
        $gsPatch['enrollment_fee'] = round(max(0.0, $enrollmentFee), 2);
    }
    if ($pricingInfo !== null) {
        $cleanInfo = tbt_clean_text_field($pricingInfo, 500);
        $gsPatch['pricing_info'] = $cleanInfo !== '' ? $cleanInfo : null;
    }
    if (count($gsPatch) > 1) {
        SupabaseClient::request(
            'PATCH',
            '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gid),
            $gsPatch,
            ['Prefer' => 'return=minimal']
        );
        @unlink(tbt_club_settings_cache_path());
    }

    @unlink(tbt_pricing_cache_path());
    $freshPlans = tbt_get_pricing_plans($gid, true);
    $freshSettings = tbt_get_club_settings($gid, true);

    return [
        'ok' => true,
        'plans' => $freshPlans,
        'enrollment_fee' => (float) ($freshSettings['enrollment_fee'] ?? 0.0),
        'pricing_info' => (string) ($freshSettings['pricing_info'] ?? ''),
    ];
}
