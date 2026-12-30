<?php
declare(strict_types=1);

/**
 * Isolated Frontend Test Fixture Server (TEST-001 Variant D + TEST-002 Synthetic Club).
 * NEVER runs in production. NEVER connects to Supabase or any external service.
 * Run:
 *   docker run --rm -p 127.0.0.1:18089:8089 -v /opt/tbtfight/php:/app:ro tbt-php:latest php -S 0.0.0.0:8089 /app/tests/fixture_server.php
 */

$root = dirname(__DIR__);
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = $uri !== '/' ? rtrim($uri, '/') : '/';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

function fix_json(int $code, array $data): never
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Reproducible synthetic dataset (TEST-002)
function fix_dataset(): array
{
    static $cache = null;
    if ($cache !== null) return $cache;

    $first = ['Adam', 'Timur', 'Ibrahim', 'Magomed', 'Daria', 'Lukas', 'Alina', 'Maxim', 'Sara', 'Elias', 'Noah', 'Amir', 'Lena', 'David', 'Yusuf'];
    $last = ['Aliev', 'Bachaev', 'Huber', 'Kaya', 'Gruber', 'Musaev', 'Novak', 'Schmidt', 'Weber', 'Wagner'];
    $cats = ['adults', 'students', 'kids'];
    $statuses = ['active', 'active', 'active', 'paused', 'none'];
    $members = [];
    for ($i = 1; $i <= 150; $i++) {
        $fn = $first[$i % count($first)] . ' ' . $last[($i * 3) % count($last)];
        $st = $statuses[$i % count($statuses)];
        $cat = $cats[$i % count($cats)];
        $price = $cat === 'kids' ? 50 : ($cat === 'students' ? 55 : 60);
        $members[] = [
            'id' => sprintf('00000000-0000-4000-8000-%012d', $i),
            'full_name' => $fn,
            'email' => "member{$i}@fixture.invalid",
            'phone' => sprintf('+43 660 000%04d', $i),
            'role' => $i <= 2 ? 'owner' : ($i <= 12 ? 'trainer' : 'member'),
            'created_at' => gmdate('Y-m-d\TH:i:s\Z', time() - ($i * 86400)),
            'checkin_count' => ($i * 7) % 45,
            'last_checkin_at' => gmdate('Y-m-d\TH:i:s\Z', time() - (($i % 20) * 86400)),
            'invite_code' => $i % 15 === 0 ? sprintf('TBT-TEST%04d', $i) : null,
            'subscription_status' => $st === 'none' ? null : $st,
            'subscription' => $st === 'none' ? null : [
                'id' => sprintf('11111111-0000-4000-8000-%012d', $i),
                'category' => $cat,
                'price_per_month' => $price,
                'payment_method' => $i % 2 === 0 ? 'ueberweisung' : 'bar',
                'status' => $st,
                'duration_months' => 1,
            ],
            'open_amount' => $i % 5 === 0 ? $price : 0,
            'last_paid_at' => $i % 5 === 0 ? null : gmdate('Y-m-d\TH:i:s\Z', time() - 7 * 86400),
            'total_points' => ($i * 3) % 40,
        ];
    }

    $classTypes = [
        ['id' => 'ct-kids', 'name' => 'Kinder Grappling (4–13)'],
        ['id' => 'ct-teens', 'name' => 'Jugendliche MMA (14+)'],
        ['id' => 'ct-adults', 'name' => 'Erwachsene No-Gi / MMA'],
        ['id' => 'ct-box', 'name' => 'Boxen & Kondition'],
        ['id' => 'ct-comp', 'name' => 'Wettkampfteam'],
    ];
    $mats = ['Hauptmatte', 'Matte 2', 'Cage'];
    $sessions = [];
    $today = gmdate('Y-m-d');
    for ($d = -10; $d <= 14; $d++) {
        $ymd = gmdate('Y-m-d', strtotime("{$today} {$d} days"));
        foreach ([0 => ['18:00', '19:00'], 2 => ['19:00', '20:30']] as $ctIdx => [$st, $en]) {
            $id = sprintf('22222222-0000-4000-8000-%04d%02d000000', $d + 100, $ctIdx);
            $sessions[] = [
                'id' => $id,
                'name' => $classTypes[$ctIdx]['name'],
                'class_type_id' => $classTypes[$ctIdx]['id'],
                'class_name' => $classTypes[$ctIdx]['name'],
                'class_types' => ['name' => $classTypes[$ctIdx]['name']],
                'starts_at' => (new DateTimeImmutable("{$ymd} {$st}:00", new DateTimeZone('Europe/Vienna')))->format('c'),
                'ends_at' => (new DateTimeImmutable("{$ymd} {$en}:00", new DateTimeZone('Europe/Vienna')))->format('c'),
                'mat' => $mats[($d + $ctIdx + 30) % 3],
                'location' => 'Hasnerstraße 76, 1160 Wien',
                'capacity' => 30,
                'cancelled' => ($d === 2 && $ctIdx === 0),
                'attendance_count' => ($d <= 0) ? 14 : 0,
                'pending_count' => ($d === 0 && $ctIdx === 0) ? 2 : 0,
                'recurring_group_id' => "series-{$ctIdx}",
            ];
        }
    }

    $trainers = [];
    for ($i = 1; $i <= 10; $i++) {
        $trainers[] = [
            'name' => $i === 1 ? 'Bekhan Bachaev (Test)' : "Trainer Test {$i}",
            'role' => $i === 1 ? 'Gründer & Cheftrainer' : 'Assistenztrainer',
            'bio' => 'Synthetischer Testdatensatz für isolierte UI-Prüfung.',
            'phone' => '+43 660 0000000',
            'instagram' => '@tbt_fixture',
            'achievements' => ['Test-Lizenz A', 'Grappling Coach'],
        ];
    }

    $products = [];
    for ($i = 1; $i <= 20; $i++) {
        $products[] = [
            'id' => sprintf('33333333-0000-4000-8000-%012d', $i),
            'name' => "TBT Gear Item {$i}",
            'slug' => "tbt-gear-{$i}",
            'price_cents' => 2500 + ($i * 500),
            'active' => $i <= 18,
            'category_name' => $i % 2 === 0 ? 'Bekleidung' : 'Ausrüstung',
            'variants' => [['id' => "v-{$i}", 'size' => 'M', 'stock' => ($i * 3) % 25]],
        ];
    }

    $blog = [];
    for ($i = 1; $i <= 10; $i++) {
        $blog[] = [
            'id' => sprintf('44444444-0000-4000-8000-%012d', $i),
            'title' => "Testartikel {$i}: Disziplin & Technik",
            'slug' => "testartikel-{$i}",
            'category' => 'Philosophie',
            'published' => $i <= 8,
            'created_at' => gmdate('Y-m-d\TH:i:s\Z', time() - $i * 172800),
            'excerpt' => 'Synthetischer Artikel für UX-Tests.',
            'body' => 'Beispielinhalt (nur Testumgebung).',
            'tags' => ['tbt', 'test'],
        ];
    }

    $tournaments = [
        ['id' => '55555555-0000-4000-8000-000000000001', 'name' => 'TBT Test Open 2026', 'slug' => 'tbt-test-open', 'date' => $today, 'status' => 'live'],
        ['id' => '55555555-0000-4000-8000-000000000002', 'name' => 'Wien Grappling Cup (Test)', 'slug' => 'wien-cup-test', 'date' => gmdate('Y-m-d', strtotime('+30 days')), 'status' => 'upcoming'],
        ['id' => '55555555-0000-4000-8000-000000000003', 'name' => 'Winter Turnier Archiv (Test)', 'slug' => 'winter-archiv', 'date' => gmdate('Y-m-d', strtotime('-60 days')), 'status' => 'completed'],
    ];

    $cache = compact('members', 'classTypes', 'mats', 'sessions', 'trainers', 'products', 'blog', 'tournaments');
    return $cache;
}

// Synthetic API endpoints
if (str_starts_with($path, '/api/')) {
    $d = fix_dataset();
    $role = strtolower((string) ($_SERVER['HTTP_X_FIXTURE_ROLE'] ?? 'owner'));
    $isOwner = in_array($role, ['owner', 'developer'], true);

    if ($path === '/api/health') fix_json(200, ['ok' => true, 'fixture' => true]);
    if ($path === '/api/config') fix_json(200, ['supabaseUrl' => 'http://127.0.0.1:18089', 'supabaseAnonKey' => 'fixture-anon-key']);
    if ($path === '/api/admin/overview') {
        fix_json(200, [
            'ok' => true,
            'isOwner' => $isOwner,
            'role' => $role,
            'profile' => ['id' => 'fix-owner', 'full_name' => 'Test Owner', 'role' => $role],
            'stats' => ['members' => count($d['members']), 'checkins7d' => 142, 'openTotal' => $isOwner ? 240 : null, 'awaitingCount' => $isOwner ? 2 : null],
            'totalCheckins' => 1420,
            'members' => $d['members'],
            'sessions' => $d['sessions'],
            'classTypes' => $d['classTypes'],
            'mats' => $d['mats'],
            'matsEnabled' => true,
        ]);
    }
    if ($path === '/api/admin/payments') {
        if (!$isOwner) fix_json(403, ['error' => 'Fehlende Berechtigung: finance.read']);
        if (($_GET['fail'] ?? '') === '1') fix_json(503, ['ok' => false, 'available' => false, 'error' => 'Zahlungsdienst vorübergehend nicht erreichbar.']);
        $payments = [];
        for ($i = 1; $i <= 12; $i++) {
            $m = $d['members'][$i];
            $payments[] = [
                'id' => "pay-{$i}",
                'profile_id' => $m['id'],
                'member_name' => $m['full_name'],
                'year' => 2026,
                'month' => 12,
                'expected_amount' => 60,
                'amount' => $i <= 4 ? 0 : 60,
                'payment_method' => $i % 2 === 0 ? 'ueberweisung' : 'bar',
                'status' => $i <= 2 ? 'awaiting_confirmation' : ($i <= 4 ? 'overdue' : 'paid'),
            ];
        }
        $awaiting = array_values(array_filter($payments, fn($x) => $x['status'] === 'awaiting_confirmation'));
        $collected = array_sum(array_map(fn($x) => $x['status'] === 'paid' ? (float)$x['amount'] : 0.0, $payments));
        $openTotal = array_sum(array_map(fn($x) => $x['status'] !== 'paid' ? (float)$x['expected_amount'] : 0.0, $payments));
        fix_json(200, [
            'ok' => true,
            'available' => true,
            'payments' => $payments,
            'awaiting' => $awaiting,
            'stats' => [
                'collected' => $collected,
                'openTotal' => $openTotal,
                'awaitingCount' => count($awaiting),
            ],
        ]);
    }
    if (preg_match('#^/api/admin/members/([^/]+)/history$#', $path)) {
        fix_json(200, ['ok' => true, 'history' => [
            ['class_name' => 'Erwachsene No-Gi / MMA', 'checked_in_at' => gmdate('Y-m-d\TH:i:s\Z', time() - 86400), 'mat' => 'Hauptmatte', 'status' => 'confirmed', 'performance_points' => 2, 'performance_note' => 'Saubere Guard-Arbeit (Testnotiz).'],
            ['class_name' => 'Kinder Grappling (4–13)', 'checked_in_at' => gmdate('Y-m-d\TH:i:s\Z', time() - 259200), 'mat' => 'Matte 2', 'status' => 'confirmed', 'performance_points' => 1, 'performance_note' => ''],
        ]]);
    }
    if ($path === '/api/admin/search') {
        $q = mb_strtolower(trim((string) ($_GET['q'] ?? '')));
        $groups = [];
        if ($q !== '') {
            $mh = array_values(array_filter($d['members'], fn($m) => str_contains(mb_strtolower($m['full_name']), $q)));
            if ($mh) $groups[] = ['key' => 'members', 'label' => 'Mitglieder', 'items' => array_map(fn($m) => ['id' => $m['id'], 'title' => $m['full_name'], 'subtitle' => $m['phone'], 'tab' => 'members', 'query' => $m['full_name']], array_slice($mh, 0, 5))];
            $bh = array_values(array_filter($d['blog'], fn($b) => str_contains(mb_strtolower($b['title']), $q)));
            if ($bh) $groups[] = ['key' => 'blog', 'label' => 'Artikel', 'items' => array_map(fn($b) => ['id' => $b['id'], 'title' => $b['title'], 'subtitle' => $b['published'] ? 'Veröffentlicht' : 'Entwurf', 'tab' => 'blog'], array_slice($bh, 0, 5))];
        }
        fix_json(200, ['ok' => true, 'q' => $q, 'groups' => $groups]);
    }
    if ($path === '/api/admin/blog') fix_json(200, ['ok' => true, 'posts' => $d['blog']]);
    if ($path === '/api/admin/programs') fix_json(200, ['ok' => true, 'programs' => []]);
    if ($path === '/api/admin/trainers') fix_json(200, ['ok' => true, 'trainers' => $d['trainers']]);
    if ($path === '/api/admin/theme') fix_json(200, ['ok' => true, 'theme' => ['preset' => 'mono-dark', 'adminDock' => ['dashboard', 'members', 'checkin', 'training']]]);
    if ($path === '/api/admin/tournaments') fix_json(200, ['ok' => true, 'tournaments' => $d['tournaments']]);
    if (preg_match('#^/api/admin/tournaments/[^/]+/board$#', $path)) fix_json(200, ['ok' => true, 'tournament' => $d['tournaments'][0], 'divisions' => [], 'registrations' => [], 'matches' => [], 'summary' => ['pendingCount' => 3, 'matchesCompleted' => 4, 'matchesTotal' => 12]]);
    if ($path === '/api/admin/shop/overview') fix_json(200, ['ok' => true, 'products' => $d['products'], 'categories' => [], 'coupons' => [], 'orders' => [['id' => 'ord-1', 'order_number' => 'TBT-1001', 'customer_name' => 'Test Kunde', 'status' => 'new', 'total_cents' => 4500]], 'stats' => ['openOrders' => 2, 'lowStock' => 3]]);
    if ($path === '/api/admin/sessions') fix_json(200, ['ok' => true, 'sessions' => $d['sessions']]);
    if (preg_match('#^/api/admin/sessions/[^/]+/attendees$#', $path)) fix_json(200, ['ok' => true, 'attendees' => []]);
    if ($path === '/api/qr') fix_json(200, ['ok' => true, 'token' => 'fixture-qr-token', 'expiresIn' => 95, 'windowSeconds' => 120, 'url' => 'http://127.0.0.1:18089/scan?t=fixture']);
    if ($path === '/api/admin/permissions') fix_json(200, ['ok' => true, 'currentRoles' => [$role], 'matrix' => []]);
    fix_json(200, ['ok' => true]);
}

// Serve static assets
$full = $root . $uri;
if ($uri !== '/' && is_file($full) && !str_ends_with($full, '.php')) {
    $ext = strtolower(pathinfo($full, PATHINFO_EXTENSION));
    $mimes = ['js' => 'application/javascript', 'css' => 'text/css', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'webp' => 'image/webp', 'svg' => 'image/svg+xml', 'json' => 'application/json'];
    if (isset($mimes[$ext])) header('Content-Type: ' . $mimes[$ext] . '; charset=utf-8');
    readfile($full);
    exit;
}

// Serve admin.html for all /admin* routes with synthetic auth shim injected ONLY in fixture mode
if ($path === '/admin' || str_starts_with($path, '/admin/')) {
    $html = (string) file_get_contents($root . '/admin.html');
    $shim = <<<HTML
<script>
window.TBTAuth = {
  requireSession: async () => ({ access_token: 'fixture-token', user: { id: 'fix-owner', email: 'owner@fixture.invalid', user_metadata: { role: 'owner' } } }),
  getSession: async () => ({ access_token: 'fixture-token', user: { id: 'fix-owner', email: 'owner@fixture.invalid', user_metadata: { role: 'owner' } } }),
  getAccessToken: async () => 'fixture-token',
  signOut: async () => {},
  fmtDateTime: (iso) => iso ? new Date(iso).toLocaleString('de-AT') : '–',
  apiFetch: (url, opts = {}) => fetch(url, Object.assign({}, opts, { headers: Object.assign({ 'Content-Type': 'application/json', 'Authorization': 'Bearer fixture-token' }, opts.headers || {}) })),
};
</script>
HTML;
    // Inject shim right AFTER auth.js script tag so it overrides real Supabase auth ONLY in isolated fixture mode
    $html = preg_replace('#(<script\s+src="/assets/auth\.js[^"]*"></script>)#i', '$1' . "\n" . $shim, $html, 1) ?? $html;
    $html = str_replace('{{TBT_CURRENT_URL}}', 'http://127.0.0.1:18089' . $path, $html);
    header('Content-Type: text/html; charset=utf-8');
    echo $html;
    exit;
}

http_response_code(404);
echo 'Fixture route not found: ' . htmlspecialchars($path, ENT_QUOTES, 'UTF-8');
