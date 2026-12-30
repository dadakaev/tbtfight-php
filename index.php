<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/lib/supabase.php';
require_once __DIR__ . '/lib/permissions.php';
require_once __DIR__ . '/lib/checkin.php';
require_once __DIR__ . '/lib/sheets.php';
require_once __DIR__ . '/lib/theme.php';
require_once __DIR__ . '/lib/settings.php';
require_once __DIR__ . '/lib/programs.php';
require_once __DIR__ . '/lib/trainers.php';
require_once __DIR__ . '/lib/tournament.php';
require_once __DIR__ . '/lib/shop.php';
require_once __DIR__ . '/lib/public_pages.php';

function tbt_send_security_headers(): void
{
    if (headers_sent()) {
        return;
    }
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: geolocation=(), microphone=()');
}

function tbt_client_ip(): string
{
    $xff = (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '');
    if ($xff !== '') {
        $first = trim(explode(',', $xff)[0]);
        if (filter_var($first, FILTER_VALIDATE_IP) !== false) {
            return $first;
        }
    }
    $remote = trim((string) ($_SERVER['REMOTE_ADDR'] ?? ''));
    return $remote !== '' ? $remote : 'unknown';
}

function tbt_rate_limit(string $bucket, int $maxHits, int $windowSeconds): void
{
    $ip = tbt_client_ip();
    $file = sys_get_temp_dir() . '/tbt_rl_' . hash('sha256', $bucket . '|' . $ip) . '.json';
    $now = time();
    $cutoff = $now - $windowSeconds;

    $fh = @fopen($file, 'c+');
    if ($fh === false) {
        return;
    }
    if (!@flock($fh, LOCK_EX)) {
        @fclose($fh);
        return;
    }
    $raw = stream_get_contents($fh);
    $hits = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
    if (!is_array($hits)) {
        $hits = [];
    }
    $hits = array_values(array_filter($hits, static fn ($t): bool => is_int($t) && $t >= $cutoff));
    if (count($hits) >= $maxHits) {
        $retryAfter = max(1, ($hits[0] + $windowSeconds) - $now);
        @flock($fh, LOCK_UN);
        @fclose($fh);
        if (!headers_sent()) {
            header('Retry-After: ' . $retryAfter);
        }
        send_json(429, ['error' => 'Zu viele Versuche. Bitte kurz warten und erneut versuchen.']);
    }
    $hits[] = $now;
    @ftruncate($fh, 0);
    @rewind($fh);
    @fwrite($fh, json_encode($hits));
    @fflush($fh);
    @flock($fh, LOCK_UN);
    @fclose($fh);
}

tbt_send_security_headers();

function send_json(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * @return array<string, mixed>
 */
function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function get_bearer_token(): string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('getallheaders')) {
        $all = getallheaders();
        foreach ($all as $k => $v) {
            if (strtolower((string) $k) === 'authorization') {
                $header = (string) $v;
                break;
            }
        }
    }
    if (!str_starts_with($header, 'Bearer ')) {
        return '';
    }
    return trim(substr($header, 7));
}

/**
 * @return array{user: array<string, mixed>, profile: array<string, mixed>}
 */
function require_auth(): array
{
    $token = get_bearer_token();
    $user = SupabaseClient::getUserFromToken($token);
    if ($user === null) {
        send_json(401, ['error' => 'Nicht angemeldet']);
    }
    $profile = SupabaseClient::getOrCreateProfile($user);
    if ($profile === null) {
        send_json(500, ['error' => 'Profil konnte nicht geladen werden']);
    }
    return ['user' => $user, 'profile' => $profile];
}

/**
 * @return array{user: array<string, mixed>, profile: array<string, mixed>}
 */
function require_staff(): array
{
    $ctx = require_auth();
    if (!SupabaseClient::isStaff($ctx['profile'])) {
        send_json(403, ['error' => 'Nur für Trainer / Owner']);
    }
    return $ctx;
}

/**
 * @return array{user: array<string, mixed>, profile: array<string, mixed>}
 */
function require_owner(): array
{
    $ctx = require_auth();
    if (!SupabaseClient::isOwner($ctx['profile'])) {
        send_json(403, ['error' => 'Keine Berechtigung (nur Owner / Developer)']);
    }
    return $ctx;
}

function serve_html(string $filename): never
{
    $path = __DIR__ . '/' . $filename;
    if (!is_file($path)) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Page not found';
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    $html = file_get_contents($path);
    if ($html === false) {
        readfile($path);
        exit;
    }
    $baseSiteUrl = rtrim(TBT_SITE_URL, '/');
    if ($baseSiteUrl === '') {
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
            ? 'https'
            : 'http';
        $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? ($_SERVER['HTTP_HOST'] ?? 'localhost');
        $baseSiteUrl = $scheme . '://' . $host;
    }
    $siteUrl = htmlspecialchars($baseSiteUrl, ENT_QUOTES, 'UTF-8');
    $html = str_replace('https://tbtfight.apps.dadakaev.tech', $siteUrl, $html);

    $reqUri = (string)($_SERVER['REQUEST_URI'] ?? '/');
    if ($reqUri === '' || $reqUri[0] !== '/') {
        $reqUri = '/' . ltrim($reqUri, '/');
    }
    $currentUrl = htmlspecialchars($baseSiteUrl . $reqUri, ENT_QUOTES, 'UTF-8');
    $html = str_replace('{{TBT_CURRENT_URL}}', $currentUrl, $html);

    try {
        $activeTheme = tbt_get_active_theme();
        $themeTag = tbt_build_theme_style_tag($activeTheme);
        $mobClass = 'tbt-mobile-modern';
        $dockScript = $filename === 'admin.html'
            ? ('<script>window.__TBT_ADMIN_DOCK__=' . json_encode($activeTheme['adminDock'] ?? ['members', 'checkin', 'payments', 'turnier'], JSON_UNESCAPED_SLASHES) . ';</script>')
            : '';
        $allMods = tbt_get_all_modules();
        $modStyleTag = ($filename === 'index.html') ? tbt_build_extra_modules_style_tag($allMods) : '';
        $modsScript = '<script>window.__TBT_MODULES__=' . json_encode($allMods, JSON_UNESCAPED_SLASHES) . ';</script>';
        if (str_contains($html, '</head>')) {
            $inject = ($themeTag !== '' ? ($themeTag . "\n") : '')
                . ($modStyleTag !== '' ? ($modStyleTag . "\n") : '')
                . ($dockScript !== '' ? ($dockScript . "\n") : '')
                . $modsScript . "\n</head>";
            $html = str_replace('</head>', $inject, $html);
        }
        if (preg_match('/<body\b[^>]*class="([^"]*)"/i', $html) === 1) {
            $html = preg_replace('/(<body\b[^>]*class=")([^"]*)"/i', '$1$2 ' . $mobClass . '"', $html, 1) ?? $html;
        } else {
            $html = preg_replace('/<body\b/i', '<body class="' . $mobClass . '"', $html, 1) ?? $html;
        }
    } catch (\Throwable) {
        // Keep serving page even if theme lookup fails
    }

    $html = tbt_inject_pwa_tags($html);
    $html = tbt_bust_asset_versions($html);

    // A closed module must not stay reachable through hard-coded links in older pages.
    $closedHrefs = [];
    if (!tbt_shop_enabled()) {
        $closedHrefs[] = '/shop';
    }
    if (!tbt_tournaments_enabled()) {
        array_push($closedHrefs, '/turnier', '/events');
    }
    if ($closedHrefs !== []) {
        $pattern = '#<a\b[^>]*href=["\'](' . implode('|', array_map('preg_quote', $closedHrefs)) . ')(?:/[^"\']*)?["\'][^>]*>.*?</a>#is';
        $html = preg_replace($pattern, '', $html) ?? $html;
    }

    $shellPages = ['index.html', 'training.html', 'mitgliedschaft.html', 'ueber-uns.html', 'kontakt.html', 'shop.html'];
    if (in_array($filename, $shellPages, true)) {
        try {
            $reqPath = parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/';
            $activeHref = $reqPath === '/' ? '/' : rtrim($reqPath, '/');
            $html = tbt_public_inject_marker($html, 'TBT_PUBLIC_HEADER', tbt_public_header_html($activeHref));
            $html = tbt_public_inject_marker($html, 'TBT_PUBLIC_DOCK', tbt_public_dock_html());
            $html = tbt_public_inject_marker($html, 'TBT_PUBLIC_FOOTER', tbt_public_footer_html());
            $html = str_replace('{{TBT_PUBLIC_CLUB_NAME}}', tbt_public_e(tbt_public_club_name()), $html);
        } catch (\Throwable) {
            // Keep the static page usable even if the shell cannot be rendered.
        }
    }
    if ($filename === 'blog.html' || $filename === 'blog-post.html') {
        try {
            $html = tbt_public_inject_marker($html, 'TBT_PUBLIC_DOCK', tbt_public_dock_html());
        } catch (\Throwable) {
        }
    }

    if ($filename === 'index.html') {
        try {
            $html = tbt_public_inject_marker($html, 'TBT_HOME_TODAY', tbt_public_today_html());
        } catch (\Throwable) {
            $html = tbt_public_inject_marker($html, 'TBT_HOME_TODAY', '<p class="pub-today__empty-text">Training heute nicht verfügbar. <a class="pub-link" href="/training#plan">Ganzer Trainingsplan</a></p>');
        }
        try {
            $html = tbt_public_inject_marker($html, 'TBT_HOME_PROGRAMS', tbt_public_render_program_tiles_html(tbt_get_active_programs()));
        } catch (\Throwable) {
        }
        try {
            $html = tbt_public_inject_marker($html, 'TBT_HOME_PRICES', tbt_public_render_price_rows_html(tbt_get_active_programs()));
        } catch (\Throwable) {
        }
        try {
            $html = tbt_public_inject_marker($html, 'TBT_HOME_BLOG', tbt_public_render_blog_line_html());
        } catch (\Throwable) {
        }
        try {
            $html = tbt_public_inject_marker(
                $html,
                'TBT_HOME_TOURNAMENT',
                tbt_tournaments_enabled() ? tbt_public_render_tournament_line_html() : ''
            );
        } catch (\Throwable) {
        }
    }
    if ($filename === 'training.html') {
        try {
            $html = tbt_public_inject_marker($html, 'TBT_TRAINING_PROGRAMS', tbt_public_render_program_details_html(tbt_get_active_programs()));
        } catch (\Throwable) {
        }
        try {
            $html = tbt_public_inject_marker($html, 'TBT_TRAINING_PLAN', tbt_public_week_plan_html());
        } catch (\Throwable) {
        }
    }
    if ($filename === 'ueber-uns.html') {
        try {
            $html = tbt_public_inject_marker($html, 'TBT_ABOUT_TRAINERS', tbt_public_trainers_html(tbt_get_active_trainers()));
        } catch (\Throwable) {
        }
    }
    if ($filename === 'mitgliedschaft.html') {
        try {
            $html = tbt_public_inject_marker($html, 'TBT_MEMBERSHIP_ROWS', tbt_public_render_price_rows_html(tbt_get_active_programs(), 20));
        } catch (\Throwable) {
        }
    }
    if ($filename === 'index.html') {
        try {
            $startMarker = '<!-- TBT_PROGRAMS_START -->';
            $endMarker = '<!-- TBT_PROGRAMS_END -->';
            $startPos = strpos($html, $startMarker);
            $endPos = strpos($html, $endMarker);
            if ($startPos !== false && $endPos !== false && $endPos > $startPos) {
                $renderedPrograms = tbt_render_programs_html(tbt_get_active_programs());
                $html = substr($html, 0, $startPos + strlen($startMarker))
                    . "\n" . $renderedPrograms . "\n        "
                    . substr($html, $endPos);
            }
        } catch (\Throwable) {
            // Fall back to static fallback HTML if lookup fails
        }
        try {
            $tStart = '<!-- TBT_TRAINERS_START -->';
            $tEnd = '<!-- TBT_TRAINERS_END -->';
            $tStartPos = strpos($html, $tStart);
            $tEndPos = strpos($html, $tEnd);
            if ($tStartPos !== false && $tEndPos !== false && $tEndPos > $tStartPos) {
                $renderedTrainers = tbt_render_trainers_html(tbt_get_active_trainers());
                $html = substr($html, 0, $tStartPos + strlen($tStart))
                    . "\n      " . $renderedTrainers . "\n      "
                    . substr($html, $tEndPos);
            }
        } catch (\Throwable) {
            // Fall back to static fallback HTML if lookup fails
        }
        try {
            $activeTournament = tbt_get_active_home_tournament();
            $pStart = '<!-- TBT_TOURNAMENT_PILLS_START -->';
            $pEnd = '<!-- TBT_TOURNAMENT_PILLS_END -->';
            $pStartPos = strpos($html, $pStart);
            $pEndPos = strpos($html, $pEnd);
            if ($pStartPos !== false && $pEndPos !== false && $pEndPos > $pStartPos) {
                $renderedPills = tbt_render_home_hero_pills_html($activeTournament);
                $html = substr($html, 0, $pStartPos + strlen($pStart))
                    . ($renderedPills !== '' ? "\n          " . $renderedPills . "\n          " : "\n          ")
                    . substr($html, $pEndPos);
            }
            $nStart = '<!-- TBT_TOURNAMENT_NEWS_START -->';
            $nEnd = '<!-- TBT_TOURNAMENT_NEWS_END -->';
            $nStartPos = strpos($html, $nStart);
            $nEndPos = strpos($html, $nEnd);
            if ($nStartPos !== false && $nEndPos !== false && $nEndPos > $nStartPos) {
                $renderedNews = tbt_render_home_news_card_html($activeTournament);
                $html = substr($html, 0, $nStartPos + strlen($nStart))
                    . ($renderedNews !== '' ? "\n        " . $renderedNews . "\n        " : "\n        ")
                    . substr($html, $nEndPos);
            }
        } catch (\Throwable) {
            // Leave empty if lookup fails so expired tournaments are never shown on the homepage
        }
    }

    echo $html;
    exit;
}

function tbt_base_site_url(): string
{
    $baseSiteUrl = rtrim(TBT_SITE_URL, '/');
    if ($baseSiteUrl === '') {
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
            ? 'https'
            : 'http';
        $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? ($_SERVER['HTTP_HOST'] ?? 'localhost');
        $baseSiteUrl = $scheme . '://' . $host;
    }
    return $baseSiteUrl;
}

function tbt_resolve_gym_id(): string
{
    static $cachedGymId = null;
    if ($cachedGymId !== null) {
        return $cachedGymId;
    }
    $res = SupabaseClient::request('GET', '/rest/v1/gyms?slug=eq.tbt&select=id&limit=1');
    if ($res['ok'] && is_array($res['data']) && !empty($res['data'][0]['id'])) {
        $cachedGymId = (string) $res['data'][0]['id'];
        return $cachedGymId;
    }
    $fallback = SupabaseClient::request('GET', '/rest/v1/gyms?select=id&limit=1');
    if ($fallback['ok'] && is_array($fallback['data']) && !empty($fallback['data'][0]['id'])) {
        $cachedGymId = (string) $fallback['data'][0]['id'];
        return $cachedGymId;
    }
    return 'e8d1cf55-4cdb-498a-995c-15bee1571958';
}

function tbt_slugify(string $text): string
{
    $map = [
        'ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss',
        'Ä' => 'ae', 'Ö' => 'oe', 'Ü' => 'ue',
    ];
    $s = strtr(trim($text), $map);
    $s = function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s);
    $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
    $s = trim($s, '-');
    $s = substr($s, 0, 80);
    $s = trim($s, '-');
    return $s !== '' ? $s : ('artikel-' . gmdate('Ymd-His'));
}

function tbt_unique_blog_slug(string $desiredSlug, ?string $excludeId = null): string
{
    $base = tbt_slugify($desiredSlug);
    $candidate = $base;
    for ($i = 2; $i <= 30; $i++) {
        $q = '/rest/v1/blog_posts?slug=eq.' . rawurlencode($candidate) . '&select=id&limit=1';
        $res = SupabaseClient::request('GET', $q);
        $rows = ($res['ok'] && is_array($res['data'])) ? $res['data'] : [];
        if (empty($rows) || ($excludeId !== null && (string) ($rows[0]['id'] ?? '') === $excludeId)) {
            return $candidate;
        }
        $candidate = substr($base, 0, 72) . '-' . $i;
    }
    return $base . '-' . substr(bin2hex(random_bytes(3)), 0, 6);
}

function tbt_estimate_reading_time(string $body): int
{
    $plain = preg_replace('/[#>*_`\[\]\(\)-]+/', ' ', strip_tags($body)) ?? $body;
    $words = str_word_count($plain);
    return max(1, (int) ceil($words / 180));
}

function tbt_clean_cover_url(?string $raw): ?string
{
    $val = trim((string) ($raw ?? ''));
    if ($val === '') {
        return null;
    }
    if (str_starts_with($val, '/')) {
        return $val;
    }
    if (preg_match('#^https?://#i', $val) === 1 && filter_var($val, FILTER_VALIDATE_URL) !== false) {
        return $val;
    }
    return null;
}

/**
 * @param mixed $rawTags
 * @return array<int, string>
 */
function tbt_parse_tags($rawTags): array
{
    if (is_string($rawTags)) {
        $rawTags = explode(',', $rawTags);
    }
    if (!is_array($rawTags)) {
        return [];
    }
    $clean = [];
    foreach ($rawTags as $t) {
        $s = trim((string) $t);
        if ($s !== '' && !in_array($s, $clean, true)) {
            $clean[] = function_exists('mb_substr') ? mb_substr($s, 0, 32) : substr($s, 0, 32);
        }
        if (count($clean) >= 8) {
            break;
        }
    }
    return $clean;
}

function serve_blog_post_html(string $slug): never
{
    $path = __DIR__ . '/blog-post.html';
    if (!is_file($path)) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Page not found';
        exit;
    }
    $baseSiteUrl = tbt_base_site_url();
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/blog_posts?slug=eq.' . rawurlencode($slug) . '&published=eq.true&select=title,excerpt,cover_image_url,category&limit=1'
    );
    $post = ($res['ok'] && is_array($res['data']) && !empty($res['data'][0])) ? $res['data'][0] : null;
    if ($post === null) {
        http_response_code(404);
    }
    header('Content-Type: text/html; charset=utf-8');
    $html = file_get_contents($path);
    if ($html === false) {
        readfile($path);
        exit;
    }
    $siteUrl = htmlspecialchars($baseSiteUrl, ENT_QUOTES, 'UTF-8');
    $html = str_replace('https://tbtfight.apps.dadakaev.tech', $siteUrl, $html);

    $reqUri = (string) ($_SERVER['REQUEST_URI'] ?? '/blog/' . $slug);
    if ($reqUri === '' || $reqUri[0] !== '/') {
        $reqUri = '/' . ltrim($reqUri, '/');
    }
    $currentUrl = htmlspecialchars($baseSiteUrl . $reqUri, ENT_QUOTES, 'UTF-8');
    $postTitle = $post ? ((string) $post['title'] . ' | TBT Fight Club Blog') : 'Artikel nicht gefunden | TBT Fight Club Blog';
    $postDesc = $post ? (string) $post['excerpt'] : 'Dieser Blog-Artikel wurde nicht gefunden oder ist noch ein Entwurf.';
    $cover = $post && !empty($post['cover_image_url']) ? (string) $post['cover_image_url'] : '/assets/images/og-logo.jpg?v=2';
    $ogImg = str_starts_with($cover, '/') ? ($baseSiteUrl . $cover) : $cover;

    $html = str_replace(
        ['{{TBT_CURRENT_URL}}', '{{TBT_POST_TITLE}}', '{{TBT_POST_DESC}}', '{{TBT_POST_OG_IMAGE}}'],
        [
            $currentUrl,
            htmlspecialchars($postTitle, ENT_QUOTES, 'UTF-8'),
            htmlspecialchars($postDesc, ENT_QUOTES, 'UTF-8'),
            htmlspecialchars($ogImg, ENT_QUOTES, 'UTF-8'),
        ],
        $html
    );

    try {
        $themeTag = tbt_build_theme_style_tag(tbt_get_active_theme());
        if ($themeTag !== '' && str_contains($html, '</head>')) {
            $html = str_replace('</head>', $themeTag . "\n</head>", $html);
        }
    } catch (\Throwable) {
        // Keep serving blog page even if theme lookup fails
    }

    $html = tbt_inject_pwa_tags($html);
    $html = tbt_bust_asset_versions($html);

    echo $html;
    exit;
}

function tbt_inject_pwa_tags(string $html): string
{
    if (!str_contains($html, 'rel="manifest"') && str_contains($html, '</head>')) {
        $pwaHead = implode("\n  ", [
            '<link rel="manifest" href="/manifest.json" />',
            '<meta name="mobile-web-app-capable" content="yes" />',
            '<meta name="apple-mobile-web-app-capable" content="yes" />',
            '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
            '<meta name="apple-mobile-web-app-title" content="TBT Fight Club" />',
        ]);
        $html = str_replace('</head>', '  ' . $pwaHead . "\n</head>", $html);
    }
    if (!str_contains($html, 'assets/pwa-install.js') && str_contains($html, '</body>')) {
        $html = str_replace('</body>', "  <script src=\"/assets/pwa-install.js\" defer></script>\n</body>", $html);
    }
    return $html;
}

function tbt_bust_asset_versions(string $html): string
{
    $assets = [
        'assets/styles.css',
        'assets/vintage.css',
        'assets/mobile-modern.css',
        'assets/blog.js',
        'assets/i18n.js',
        'assets/shop.js',
        'assets/auth.js',
        'assets/collapsible.js',
        'assets/pwa-install.js',
        'assets/public.css',
        'assets/public-nav.js',
        'assets/fonts.css',
        'assets/images/hero-gym-640.webp',
        'assets/images/hero-gym-960.webp',
        'assets/images/hero-gym-1344.webp',
        'assets/images/bekhan-mentor-corner-512.webp',
        'assets/images/bekhan-mentor-corner-768.webp',
        'assets/images/bekhan-mentor-corner-1024.webp',
    ];
    foreach ($assets as $rel) {
        $full = __DIR__ . '/' . $rel;
        $ver = is_file($full) ? (string) (@filemtime($full) ?: '1') : '1';
        $pattern = '#(["\'/])(' . preg_quote($rel, '#') . ')(?:\?v=[^"\'\s>]*)?(?=["\'\s>])#';
        $html = preg_replace($pattern, '$1$2?v=' . $ver, $html) ?? $html;
    }
    return $html;
}

function tbt_generate_ref_code(int $year, ?int $month, string $memberName): string
{
    $clean = strtoupper(trim($memberName));
    $clean = preg_replace('/[^A-Z0-9]+/', '-', $clean) ?? '';
    $clean = trim($clean, '-');
    if ($clean === '') {
        $clean = 'MITGLIED';
    }
    $clean = substr($clean, 0, 14);
    $period = $month !== null
        ? sprintf('%04d-%02d', $year, $month)
        : sprintf('%04d-EINM', $year);
    return "TBT-{$period}-{$clean}";
}

/**
 * @param array<string, mixed> $p
 */
function tbt_compute_open_amount(array $p): float
{
    $status = (string) ($p['status'] ?? '');
    if ($status === 'paid' || $status === 'waived') {
        return 0.0;
    }
    $expected = (float) ($p['expected_amount'] ?? 0);
    $paid = (float) ($p['amount'] ?? 0);
    return max(0.0, $expected - $paid);
}

/**
 * Determine whether a member's QR check-in needs quick staff review (pending).
 * Returns a neutral, non-financial reason string or null when clear to confirm.
 */
function tbt_check_member_checkin_review(string $profileId): ?string
{
    if ($profileId === '') {
        return null;
    }
    $todayVienna = (new DateTimeImmutable('now', new DateTimeZone('Europe/Vienna')))->format('Y-m-d');
    $payRes = SupabaseClient::request(
        'GET',
        '/rest/v1/member_payments?profile_id=eq.' . rawurlencode($profileId) .
        '&status=in.(overdue,pending,partial)&select=status,due_date,expected_amount,amount&limit=20'
    );
    if ($payRes['ok'] && is_array($payRes['data'])) {
        foreach ($payRes['data'] as $pay) {
            if (!is_array($pay) || tbt_compute_open_amount($pay) <= 0.0) {
                continue;
            }
            $st = (string) ($pay['status'] ?? '');
            $due = isset($pay['due_date']) ? substr((string) $pay['due_date'], 0, 10) : '';
            if ($st === 'overdue' || ($due !== '' && $due < $todayVienna)) {
                return 'Bitte kurz beim Trainer/Empfang melden (Beitrag prüfen)';
            }
        }
    }

    $subRes = SupabaseClient::request(
        'GET',
        '/rest/v1/subscriptions?profile_id=eq.' . rawurlencode($profileId) .
        '&select=status&order=start_date.desc&limit=1'
    );
    if ($subRes['ok'] && is_array($subRes['data']) && !empty($subRes['data'][0])) {
        if ((string) ($subRes['data'][0]['status'] ?? '') === 'paused') {
            return 'Tarif pausiert – bitte kurz prüfen';
        }
    }

    return null;
}

function tbt_clean_short_text(?string $raw, int $maxLen = 60): ?string
{
    $val = trim((string) ($raw ?? ''));
    if ($val === '') {
        return null;
    }
    return function_exists('mb_substr') ? mb_substr($val, 0, $maxLen) : substr($val, 0, $maxLen);
}

/**
 * @param mixed $raw
 * @return array<int, string>
 */
function tbt_sanitize_mats_list(mixed $raw): array
{
    if (!is_array($raw)) {
        return [];
    }
    $clean = [];
    foreach ($raw as $item) {
        $label = tbt_clean_short_text(is_string($item) ? $item : '', 60);
        if ($label !== null && !in_array($label, $clean, true)) {
            $clean[] = $label;
        }
        if (count($clean) >= 20) {
            break;
        }
    }
    return $clean;
}

/**
 * @return array<int, string>
 */
function tbt_get_active_mats(?string $gymId = null): array
{
    $gid = $gymId !== null && $gymId !== '' ? $gymId : tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gid) . '&select=mats&limit=1'
    );
    if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
        return [];
    }
    if (!array_key_exists('mats', $res['data'][0]) || $res['data'][0]['mats'] === null) {
        return [];
    }
    return tbt_sanitize_mats_list($res['data'][0]['mats']);
}

function tbt_run_auto_checkout(): void
{
    static $ran = false;
    if ($ran) {
        return;
    }
    $ran = true;
    try {
        SupabaseClient::request('POST', '/rest/v1/rpc/auto_checkout_ended_sessions', []);
    } catch (\Throwable) {
        // Best-effort: PHP checkout evaluation still guards against stale open rows
    }
}

/**
 * @param array<string, mixed> $row
 * @return array{checked_out_at: ?string, checkout_reason: ?string, is_checked_in: bool, is_session_ended: bool}
 */
function tbt_compute_attendance_checkout(array $row, ?string $sessionEndsAt, int $nowTs): array
{
    $status = (string) ($row['status'] ?? 'confirmed');
    $endTs = ($sessionEndsAt !== null && $sessionEndsAt !== '') ? (strtotime($sessionEndsAt) ?: 0) : 0;
    $isSessionEnded = $endTs > 0 && $nowTs >= $endTs;
    $checkedOutAt = isset($row['checked_out_at']) && $row['checked_out_at'] !== ''
        ? (string) $row['checked_out_at']
        : null;
    $checkoutReason = isset($row['checkout_reason']) && $row['checkout_reason'] !== ''
        ? (string) $row['checkout_reason']
        : null;

    if ($checkedOutAt === null && $isSessionEnded && $status !== 'rejected') {
        $checkedOutAt = $sessionEndsAt;
        $checkoutReason = 'auto';
    }

    if ($checkedOutAt === null && $status !== 'rejected' && !empty($row['checked_in_at'])) {
        $inTs = strtotime((string) $row['checked_in_at']) ?: 0;
        if ($inTs > 0 && tbt_format_vienna($inTs, 'Y-m-d') < tbt_format_vienna($nowTs, 'Y-m-d')) {
            $checkedOutAt = (new DateTimeImmutable(tbt_format_vienna($inTs, 'Y-m-d') . ' 23:59:59', new DateTimeZone('Europe/Vienna')))
                ->setTimezone(new DateTimeZone('UTC'))
                ->format('Y-m-d\TH:i:s\Z');
            $checkoutReason = 'auto';
        }
    }

    $isCheckedIn = ($status !== 'rejected') && $checkedOutAt === null && !$isSessionEnded;

    return [
        'checked_out_at' => $checkedOutAt,
        'checkout_reason' => $checkoutReason,
        'is_checked_in' => $isCheckedIn,
        'is_session_ended' => $isSessionEnded,
    ];
}

function handle_api(string $method, string $pathname): never
{
    // Health
    if ($pathname === '/api/health') {
        send_json(200, ['ok' => true, 'service' => 'tbt-fight-club-php']);
    }

    // Public client config
    if ($pathname === '/api/config' && $method === 'GET') {
        send_json(200, [
            'supabaseUrl' => TBT_SUPABASE_URL,
            'anonKey' => TBT_ANON_KEY,
            'siteUrl' => TBT_SITE_URL,
            'whatsappNumber' => TBT_WHATSAPP_NUMBER,
            'invitePrefix' => strtoupper(TBT_INVITE_PREFIX),
        ]);
    }

    // Public self-signup (email + password)
    if ($pathname === '/api/signup' && $method === 'POST') {
        tbt_rate_limit('signup', 10, 600);
        $body = read_json_body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        if ($email === '' || strlen($password) < 6) {
            send_json(400, ['error' => 'Bitte E-Mail und Passwort (mind. 6 Zeichen) angeben.']);
        }
        $fullName = trim((string) ($body['fullName'] ?? ''));
        if ($fullName === '') {
            $fullName = explode('@', $email)[0];
        }
        $phone = trim((string) ($body['phone'] ?? ''));

        $res = SupabaseClient::request('POST', '/auth/v1/admin/users', [
            'email' => $email,
            'password' => $password,
            'email_confirm' => true,
            'user_metadata' => ['full_name' => $fullName],
        ]);
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data']['id'])) {
            $msg = (string) ($res['data']['msg'] ?? $res['data']['error_description'] ?? 'Registrierung fehlgeschlagen (evtl. existiert die E-Mail bereits).');
            send_json(400, ['error' => $msg]);
        }

        $gym = SupabaseClient::getTbtGym();
        if ($gym !== null) {
            SupabaseClient::request('POST', '/rest/v1/profiles', [
                'id' => $res['data']['id'],
                'full_name' => $fullName,
                'email' => $res['data']['email'] ?? $email,
                'phone' => $phone !== '' ? $phone : null,
                'role' => 'member',
                'language' => 'de',
                'gym_id' => $gym['id'],
            ], ['Prefer' => 'resolution=merge-duplicates']);
        }

        tbt_log_login_to_sheet(
            'Registrierung',
            'signup',
            ['id' => $res['data']['id'], 'email' => $res['data']['email'] ?? $email],
            ['full_name' => $fullName, 'email' => $res['data']['email'] ?? $email, 'role' => 'member']
        );

        send_json(201, ['ok' => true, 'email' => $res['data']['email'] ?? $email]);
    }

    // Document password login in Google Sheets & enforce 15-min pre-training window for members
    if ($pathname === '/api/auth/log-login' && $method === 'POST') {
        $ctx = require_auth();
        $isStaff = SupabaseClient::isStaff($ctx['profile']);
        $window = tbt_match_training_window();
        $loginBody = read_json_body();
        $loginMethod = tbt_login_method($loginBody['method'] ?? null);

        if (!$isStaff && !$window['allowed']) {
            send_json(403, [
                'ok' => false,
                'allowed' => false,
                'error' => $window['errorMessage'],
                'nextOpenAt' => $window['nextOpenAt'],
                'nextSession' => $window['nextSessionLabel'],
            ]);
        }

        tbt_log_login_to_sheet('Login', $loginMethod, $ctx['user'], $ctx['profile'], $window);
        send_json(200, [
            'ok' => true,
            'allowed' => true,
            'status' => $window['status'],
            'training' => is_array($window['session']) ? $window['session']['label'] : null,
            'minutesLate' => $window['minutesLate'],
        ]);
    }

    // Redeem single-use invite code (atomically clears invite_code to NULL)
    if ($pathname === '/api/invite/claim' && $method === 'POST') {
        tbt_rate_limit('invite_claim', 10, 300);
        $body = read_json_body();
        $code = strtoupper(trim((string) ($body['code'] ?? '')));
        if ($code === '') {
            send_json(400, ['error' => 'Ungültiger Code']);
        }

        // Atomic consume: only one concurrent request can match invite_code = $code
        $claim = SupabaseClient::request(
            'PATCH',
            '/rest/v1/profiles?invite_code=eq.' . rawurlencode($code) . '&select=id',
            ['invite_code' => null],
            ['Prefer' => 'return=representation']
        );

        if (!$claim['ok'] || !is_array($claim['data']) || empty($claim['data'][0]['id'])) {
            send_json(400, ['error' => 'Ungültiger oder bereits benutzter Code.']);
        }

        $profileId = (string) $claim['data'][0]['id'];
        $authUser = SupabaseClient::request('GET', '/auth/v1/admin/users/' . rawurlencode($profileId));
        $email = is_array($authUser['data']) ? (string) ($authUser['data']['email'] ?? '') : '';

        if (!$authUser['ok'] || $email === '') {
            send_json(400, ['error' => 'Ungültiger Code']);
        }

        // Generate a one-time Supabase magiclink OTP so we can exchange it directly for a session
        $linkRes = SupabaseClient::request('POST', '/auth/v1/admin/generate_link', [
            'type' => 'magiclink',
            'email' => $email,
            'options' => ['redirect_to' => TBT_SITE_URL . '/dashboard'],
        ]);

        $hashedToken = is_array($linkRes['data'])
            ? (string) ($linkRes['data']['hashed_token'] ?? ($linkRes['data']['properties']['hashed_token'] ?? ''))
            : '';

        if (!$linkRes['ok'] || $hashedToken === '') {
            // Rollback invite code only if still NULL
            SupabaseClient::request(
                'PATCH',
                '/rest/v1/profiles?id=eq.' . rawurlencode($profileId) . '&invite_code=is.null',
                ['invite_code' => $code]
            );
            send_json(500, ['error' => 'Login konnte nicht gestartet werden.']);
        }

        // Verify the generated OTP to return a ready-to-use Supabase session
        $verifyRes = SupabaseClient::request('POST', '/auth/v1/verify', [
            'type' => 'magiclink',
            'token_hash' => $hashedToken,
        ], [], false);

        if (!$verifyRes['ok'] || !is_array($verifyRes['data']) || empty($verifyRes['data']['access_token'])) {
            // Rollback invite code only if still NULL
            SupabaseClient::request(
                'PATCH',
                '/rest/v1/profiles?id=eq.' . rawurlencode($profileId) . '&invite_code=is.null',
                ['invite_code' => $code]
            );
            send_json(500, ['error' => 'Session konnte nicht erstellt werden.']);
        }

        $sessionUser = is_array($verifyRes['data']['user'] ?? null)
            ? $verifyRes['data']['user']
            : ['id' => $profileId, 'email' => $email];
        tbt_log_login_to_sheet('Login', 'invite_code', $sessionUser, null);

        send_json(200, ['ok' => true, 'session' => $verifyRes['data']]);
    }

    // Server-side permission-aware global search for Club-Panel (rate-limited, bounded results)
    if ($pathname === '/api/admin/search' && $method === 'GET') {
        $ctx = require_permission('members.read');
        tbt_rate_limit('admin_search', 60, 60);
        $isOwner = SupabaseClient::isOwner($ctx['profile']);
        $q = trim((string) ($_GET['q'] ?? ''));
        if (mb_strlen($q) < 2) {
            send_json(200, ['ok' => true, 'q' => $q, 'groups' => []]);
        }
        $qLower = mb_strtolower($q);
        $pat = '*' . str_replace(['*', '%', ','], ['', '', ' '], $q) . '*';
        $encPat = rawurlencode($pat);
        $gymId = tbt_resolve_gym_id();
        $groups = [];

        // Members (never expose invite_code or internal payment notes to non-owners)
        $memRes = SupabaseClient::request(
            'GET',
            '/rest/v1/profiles?or=(full_name.ilike.' . $encPat . ',email.ilike.' . $encPat . ',phone.ilike.' . $encPat . ')' .
            '&select=id,full_name,email,phone,role&limit=5'
        );
        if ($memRes['ok'] && is_array($memRes['data']) && !empty($memRes['data'])) {
            $groups[] = [
                'key' => 'members',
                'label' => 'Mitglieder',
                'items' => array_map(static fn (array $r): array => [
                    'id' => (string) ($r['id'] ?? ''),
                    'title' => (string) ($r['full_name'] ?? 'Ohne Namen'),
                    'subtitle' => trim((string) (($r['phone'] ?? '') ?: ($r['email'] ?? ''))),
                    'tab' => 'members',
                    'query' => (string) ($r['full_name'] ?? ''),
                ], $memRes['data']),
            ];
        }

        // Trainers (from active config cache)
        $trainers = tbt_get_active_trainers();
        $tHits = [];
        foreach ($trainers as $tr) {
            $hay = mb_strtolower((string) (($tr['name'] ?? '') . ' ' . ($tr['role'] ?? '')));
            if (str_contains($hay, $qLower)) {
                $tHits[] = [
                    'id' => (string) ($tr['name'] ?? ''),
                    'title' => (string) ($tr['name'] ?? 'Trainer'),
                    'subtitle' => (string) ($tr['role'] ?? ''),
                    'tab' => 'trainers',
                ];
                if (count($tHits) >= 5) break;
            }
        }
        if (!empty($tHits)) {
            $groups[] = ['key' => 'trainers', 'label' => 'Team & Trainer', 'items' => $tHits];
        }

        // Training sessions
        $sessRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?select=id,starts_at,mat,location,class_types(name)&order=starts_at.desc&limit=40'
        );
        if ($sessRes['ok'] && is_array($sessRes['data'])) {
            $sHits = [];
            foreach ($sessRes['data'] as $s) {
                $cname = (string) ($s['class_types']['name'] ?? 'Training');
                $hay = mb_strtolower($cname . ' ' . ($s['mat'] ?? '') . ' ' . ($s['location'] ?? ''));
                if (str_contains($hay, $qLower)) {
                    $sHits[] = [
                        'id' => (string) ($s['id'] ?? ''),
                        'title' => $cname,
                        'subtitle' => trim((string) (($s['starts_at'] ?? '') ? substr((string) $s['starts_at'], 0, 10) : '') . (!empty($s['mat']) ? ' · ' . $s['mat'] : '')),
                        'tab' => 'checkin',
                        'sessionId' => (string) ($s['id'] ?? ''),
                    ];
                    if (count($sHits) >= 5) break;
                }
            }
            if (!empty($sHits)) {
                $groups[] = ['key' => 'training', 'label' => 'Trainings', 'items' => $sHits];
            }
        }

        // Tournaments
        $tourRes = SupabaseClient::request(
            'GET',
            '/rest/v1/tournaments?name=ilike.' . $encPat . '&select=id,name,date,status&limit=5'
        );
        if ($tourRes['ok'] && is_array($tourRes['data']) && !empty($tourRes['data'])) {
            $groups[] = [
                'key' => 'tournaments',
                'label' => 'Turniere',
                'items' => array_map(static fn (array $r): array => [
                    'id' => (string) ($r['id'] ?? ''),
                    'title' => (string) ($r['name'] ?? 'Turnier'),
                    'subtitle' => trim((string) ($r['date'] ?? '')),
                    'tab' => 'turnier',
                ], $tourRes['data']),
            ];
        }

        // Shop products
        $prodRes = SupabaseClient::request(
            'GET',
            '/rest/v1/shop_products?gym_id=eq.' . rawurlencode($gymId) . '&name=ilike.' . $encPat . '&select=id,name,slug,status&limit=5'
        );
        if ($prodRes['ok'] && is_array($prodRes['data']) && !empty($prodRes['data'])) {
            $statusLabels = ['published' => 'Veröffentlicht', 'draft' => 'Entwurf', 'archived' => 'Archiviert'];
            $groups[] = [
                'key' => 'products',
                'label' => 'Shop-Produkte',
                'items' => array_map(static fn (array $r): array => [
                    'id' => (string) ($r['id'] ?? ''),
                    'title' => (string) ($r['name'] ?? 'Produkt'),
                    'subtitle' => $statusLabels[(string) ($r['status'] ?? '')] ?? (string) ($r['status'] ?? ''),
                    'tab' => 'shop',
                ], $prodRes['data']),
            ];
        }

        // Shop orders (owner/staff order number/name search — email only for owner)
        $ordRes = SupabaseClient::request(
            'GET',
            '/rest/v1/shop_orders?gym_id=eq.' . rawurlencode($gymId) . '&or=(order_number.ilike.' . $encPat . ',customer_name.ilike.' . $encPat . ')&select=id,order_number,customer_name,status&limit=5'
        );
        if ($ordRes['ok'] && is_array($ordRes['data']) && !empty($ordRes['data'])) {
            $groups[] = [
                'key' => 'orders',
                'label' => 'Shop-Bestellungen',
                'items' => array_map(static fn (array $r): array => [
                    'id' => (string) ($r['id'] ?? ''),
                    'title' => trim(((string) ($r['order_number'] ?? '')) . ' · ' . ((string) ($r['customer_name'] ?? ''))),
                    'subtitle' => (string) ($r['status'] ?? ''),
                    'tab' => 'shop',
                ], $ordRes['data']),
            ];
        }

        // Blog posts
        $blogRes = SupabaseClient::request(
            'GET',
            '/rest/v1/blog_posts?or=(title.ilike.' . $encPat . ',slug.ilike.' . $encPat . ')&select=id,title,slug,published&limit=5'
        );
        if ($blogRes['ok'] && is_array($blogRes['data']) && !empty($blogRes['data'])) {
            $groups[] = [
                'key' => 'blog',
                'label' => 'Artikel',
                'items' => array_map(static fn (array $r): array => [
                    'id' => (string) ($r['id'] ?? ''),
                    'title' => (string) ($r['title'] ?? 'Artikel'),
                    'subtitle' => !empty($r['published']) ? 'Veröffentlicht' : 'Entwurf',
                    'tab' => 'blog',
                ], $blogRes['data']),
            ];
        }

        send_json(200, ['ok' => true, 'q' => $q, 'isOwner' => $isOwner, 'groups' => $groups]);
    }

    // Current member profile & attendance stats
    if ($pathname === '/api/me' && $method === 'GET') {
        $ctx = require_auth();
        $userId = (string) $ctx['user']['id'];
        tbt_run_auto_checkout();
        $nowTs = time();

        $attRes = SupabaseClient::request(
            'GET',
            '/rest/v1/attendances?profile_id=eq.' . rawurlencode($userId) .
            '&status=neq.rejected&select=id,checked_in_at,checked_out_at,checkout_reason,session_id,status,class_sessions(starts_at,ends_at,location,mat,class_types(name))&order=checked_in_at.desc&limit=100'
        );
        $attendances = ($attRes['ok'] && is_array($attRes['data'])) ? $attRes['data'] : [];

        $monthStart = strtotime(gmdate('Y-m-01\T00:00:00\Z'));
        $thisMonth = 0;
        foreach ($attendances as $a) {
            if (strtotime((string) ($a['checked_in_at'] ?? '')) >= $monthStart) {
                $thisMonth++;
            }
        }

        $countRes = SupabaseClient::request(
            'GET',
            '/rest/v1/attendances?profile_id=eq.' . rawurlencode($userId) . '&status=neq.rejected&select=id',
            null,
            ['Prefer' => 'count=exact', 'Range' => '0-0']
        );
        $contentRange = $countRes['headers']['content-range'] ?? '';
        $totalCount = count($attendances);
        if (preg_match('/\/(\d+)$/', $contentRange, $m) === 1) {
            $totalCount = (int) $m[1];
        }

        $activeCheckin = null;
        $formatted = array_map(static function (array $a) use ($nowTs, &$activeCheckin): array {
            $endsAt = $a['class_sessions']['ends_at'] ?? null;
            $co = tbt_compute_attendance_checkout($a, is_string($endsAt) ? $endsAt : null, $nowTs);
            $item = [
                'id' => $a['id'] ?? null,
                'checked_in_at' => $a['checked_in_at'] ?? null,
                'checked_out_at' => $co['checked_out_at'],
                'checkout_reason' => $co['checkout_reason'],
                'is_checked_in' => $co['is_checked_in'],
                'session_id' => $a['session_id'] ?? null,
                'status' => $a['status'] ?? 'confirmed',
                'session_name' => $a['class_sessions']['class_types']['name'] ?? 'Training',
                'starts_at' => $a['class_sessions']['starts_at'] ?? ($a['checked_in_at'] ?? null),
                'ends_at' => $endsAt,
                'location' => $a['class_sessions']['location'] ?? 'Hasnerstraße 76, 1160 Wien',
                'mat' => $a['class_sessions']['mat'] ?? null,
            ];
            if ($activeCheckin === null && $co['is_checked_in']) {
                $activeCheckin = $item;
            }
            return $item;
        }, $attendances);

        // Subscription & payments (best-effort if tables exist)
        $subRes = SupabaseClient::request(
            'GET',
            '/rest/v1/subscriptions?profile_id=eq.' . rawurlencode($userId) .
            '&status=in.(active,paused)&order=start_date.desc&limit=1'
        );
        $subscription = ($subRes['ok'] && is_array($subRes['data']) && !empty($subRes['data'][0]))
            ? $subRes['data'][0]
            : null;

        $payRes = SupabaseClient::request(
            'GET',
            '/rest/v1/member_payments?profile_id=eq.' . rawurlencode($userId) .
            '&order=year.desc,month.desc.nullsfirst,created_at.desc&limit=50'
        );
        $payments = ($payRes['ok'] && is_array($payRes['data'])) ? $payRes['data'] : [];
        $openTotal = 0.0;
        foreach ($payments as $pay) {
            if (is_array($pay)) {
                $openTotal += tbt_compute_open_amount($pay);
            }
        }

        $gymSettingsRes = SupabaseClient::request(
            'GET',
            '/rest/v1/gym_settings?select=bank_account_holder,bank_iban,bank_bic,bank_name,payment_instructions&limit=1'
        );
        $bankInfo = ($gymSettingsRes['ok'] && is_array($gymSettingsRes['data']) && !empty($gymSettingsRes['data'][0]))
            ? $gymSettingsRes['data'][0]
            : null;

        send_json(200, [
            'profile' => $ctx['profile'],
            'stats' => ['total' => $totalCount, 'thisMonth' => $thisMonth],
            'activeCheckin' => $activeCheckin,
            'attendances' => $formatted,
            'subscription' => $subscription,
            'payments' => $payments,
            'openTotal' => round($openTotal, 2),
            'bankInfo' => $bankInfo,
        ]);
    }

    // Member reports bank transfer / card transfer sent
    if (preg_match('#^/api/me/payments/([0-9a-fA-F-]+)/transfer-sent$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_auth();
        $userId = (string) $ctx['user']['id'];
        $paymentId = $m[1];
        $body = read_json_body();
        $noteInput = trim((string) ($body['notes'] ?? ''));

        $existingRes = SupabaseClient::request(
            'GET',
            '/rest/v1/member_payments?id=eq.' . rawurlencode($paymentId) .
            '&profile_id=eq.' . rawurlencode($userId) . '&limit=1'
        );
        if (!$existingRes['ok'] || !is_array($existingRes['data']) || empty($existingRes['data'][0])) {
            send_json(404, ['error' => 'Zahlung nicht gefunden.']);
        }
        $existing = $existingRes['data'][0];
        if (in_array((string) ($existing['status'] ?? ''), ['paid', 'waived'], true)) {
            send_json(400, ['error' => 'Diese Zahlung ist bereits abgeschlossen.']);
        }

        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $prevNotes = trim((string) ($existing['notes'] ?? ''));
        $newNotes = $noteInput !== ''
            ? trim(($prevNotes !== '' ? $prevNotes . ' | ' : '') . 'Überweisung gemeldet: ' . $noteInput)
            : ($prevNotes !== '' ? $prevNotes : null);

        $upd = SupabaseClient::request(
            'PATCH',
            '/rest/v1/member_payments?id=eq.' . rawurlencode($paymentId) . '&profile_id=eq.' . rawurlencode($userId),
            [
                'status' => 'awaiting_confirmation',
                'payment_method' => 'ueberweisung',
                'paid_at' => $nowIso,
                'notes' => $newNotes,
                'updated_at' => $nowIso,
            ],
            ['Prefer' => 'return=representation']
        );
        if (!$upd['ok']) {
            send_json(500, ['error' => 'Status konnte nicht aktualisiert werden.']);
        }
        send_json(200, ['ok' => true, 'payment' => is_array($upd['data']) ? ($upd['data'][0] ?? null) : null]);
    }

    // Member QR check-in
    if ($pathname === '/api/checkin' && $method === 'POST') {
        $ctx = require_auth();
        $userId = (string) $ctx['user']['id'];
        tbt_run_auto_checkout();
        $body = read_json_body();
        $token = trim((string) ($body['token'] ?? ''));

        $sessionId = tbt_verify_checkin_token($token);
        if ($sessionId === null) {
            send_json(400, [
                'status' => 'expired',
                'error' => 'QR-Code abgelaufen oder ungültig. Bitte scanne den aktuellen Code beim Trainer.',
            ]);
        }

        $sRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId) . '&select=id,starts_at,ends_at,cancelled,location,mat,class_types(name)&limit=1'
        );
        $session = ($sRes['ok'] && is_array($sRes['data']) && !empty($sRes['data'][0])) ? $sRes['data'][0] : null;
        if ($session === null) {
            send_json(404, ['status' => 'no-session', 'error' => 'Trainingseinheit wurde nicht gefunden.']);
        }
        if (!empty($session['cancelled'])) {
            send_json(403, ['status' => 'cancelled', 'error' => 'Diese Trainingseinheit wurde abgesagt.']);
        }

        $window = tbt_evaluate_session_window($session, time());
        $isStaff = SupabaseClient::isStaff($ctx['profile']);
        if (!$isStaff && !$window['allowed']) {
            send_json(403, [
                'status' => 'outside-window',
                'error' => $window['reason'],
                'openAt' => $window['openAt'],
            ]);
        }

        $reviewReason = $isStaff ? null : tbt_check_member_checkin_review($userId);
        $checkinStatus = $reviewReason !== null ? 'pending' : 'confirmed';

        $sessionName = (string) ($session['class_types']['name'] ?? 'Training');
        $attPayload = [
            'profile_id' => $userId,
            'session_id' => $sessionId,
            'checked_in_by' => $userId,
            'checked_out_at' => null,
            'checkout_reason' => null,
            'status' => $checkinStatus,
            'status_reason' => $reviewReason,
        ];
        if ($checkinStatus === 'confirmed') {
            $attPayload['confirmed_at'] = gmdate('Y-m-d\TH:i:s\Z');
        }
        $insRes = SupabaseClient::request('POST', '/rest/v1/attendances', $attPayload, ['Prefer' => 'return=representation']);

        if (!$insRes['ok']) {
            $code = is_array($insRes['data']) ? (string) ($insRes['data']['code'] ?? '') : '';
            if ($code === '23505') {
                // Allow re-check-in if previous row was a stale prior-day check-in that was auto-checked out
                $existingRes = SupabaseClient::request(
                    'GET',
                    '/rest/v1/attendances?session_id=eq.' . rawurlencode($sessionId) . '&profile_id=eq.' . rawurlencode($userId) .
                    '&select=id,checked_in_at,checked_out_at,status&limit=1'
                );
                $existing = ($existingRes['ok'] && is_array($existingRes['data']) && !empty($existingRes['data'][0]))
                    ? $existingRes['data'][0]
                    : null;
                $prevInTs = $existing && !empty($existing['checked_in_at']) ? (strtotime((string) $existing['checked_in_at']) ?: 0) : 0;
                $isPriorDay = $prevInTs > 0 && tbt_format_vienna($prevInTs, 'Y-m-d') < tbt_format_vienna(time(), 'Y-m-d');
                if ($existing !== null && !empty($existing['checked_out_at']) && $isPriorDay && $window['allowed']) {
                    $rePatch = [
                        'checked_in_at' => gmdate('Y-m-d\TH:i:s\Z'),
                        'checked_in_by' => $userId,
                        'checked_out_at' => null,
                        'checkout_reason' => null,
                        'status' => $checkinStatus,
                        'status_reason' => $reviewReason,
                        'confirmed_at' => $checkinStatus === 'confirmed' ? gmdate('Y-m-d\TH:i:s\Z') : null,
                    ];
                    SupabaseClient::request(
                        'PATCH',
                        '/rest/v1/attendances?id=eq.' . rawurlencode((string) $existing['id']),
                        $rePatch
                    );
                } else {
                    send_json(200, [
                        'status' => 'already',
                        'message' => 'Du bist für dieses Training bereits eingecheckt.',
                        'sessionName' => $sessionName,
                        'startsAt' => $session['starts_at'] ?? null,
                        'mat' => $session['mat'] ?? null,
                    ]);
                }
            } else {
                $msg = is_array($insRes['data']) ? (string) ($insRes['data']['message'] ?? 'Check-in fehlgeschlagen.') : 'Check-in fehlgeschlagen.';
                send_json(500, ['status' => 'error', 'error' => $msg]);
            }
        }

        $countRes = SupabaseClient::request(
            'GET',
            '/rest/v1/attendances?profile_id=eq.' . rawurlencode($userId) . '&status=neq.rejected&select=id',
            null,
            ['Prefer' => 'count=exact', 'Range' => '0-0']
        );
        $total = 1;
        if (preg_match('/\/(\d+)$/', $countRes['headers']['content-range'] ?? '', $m) === 1) {
            $total = (int) $m[1];
        }

        tbt_log_login_to_sheet('Check-in', 'qr_scan', $ctx['user'], $ctx['profile'], $window);

        send_json(200, [
            'status' => 'success',
            'checkinStatus' => $checkinStatus,
            'reviewNotice' => $reviewReason !== null ? 'Check-In erfasst – bitte kurz beim Trainer / Empfang melden.' : null,
            'message' => 'Erfolgreich eingecheckt!' . ($window['status'] === 'Zu spät' ? ' (Zu spät)' : ''),
            'attendanceStatus' => $window['status'],
            'minutesLate' => $window['minutesLate'],
            'sessionName' => $sessionName,
            'startsAt' => $session['starts_at'] ?? null,
            'mat' => $session['mat'] ?? null,
            'totalCheckins' => $total,
        ]);
    }

    // Live rotating QR code token for staff
    if ($pathname === '/api/qr' && $method === 'GET') {
        require_permission('training.read');
        $sessionId = trim((string) ($_GET['sessionId'] ?? ''));
        if ($sessionId === '') {
            send_json(400, ['error' => 'sessionId fehlt']);
        }
        $token = tbt_generate_checkin_token($sessionId);
        $url = TBT_SITE_URL . '/scan?t=' . rawurlencode($token);
        $elapsed = time() % TBT_CHECKIN_WINDOW_SECONDS;
        $secondsLeft = TBT_CHECKIN_WINDOW_SECONDS - $elapsed;

        send_json(200, [
            'token' => $token,
            'url' => $url,
            'secondsLeft' => $secondsLeft,
            'windowSeconds' => TBT_CHECKIN_WINDOW_SECONDS,
        ]);
    }

    // Admin overview: sessions, members (with invite_code for owner), check-ins
    if ($pathname === '/api/admin/overview' && $method === 'GET') {
        $ctx = require_permission('members.read');
        $isOwner = SupabaseClient::isOwner($ctx['profile']);
        $gym = SupabaseClient::getTbtGym();
        if ($gym === null) {
            send_json(500, ['error' => 'Gym tbt nicht gefunden']);
        }
        tbt_run_auto_checkout();
        $nowTs = time();

        $since = gmdate('Y-m-d\TH:i:s\Z', $nowTs - 90 * 86400);
        $profileSelect = $isOwner
            ? 'id,full_name,email,phone,role,invite_code,created_at'
            : 'id,full_name,email,phone,role,created_at';

        $sessionsRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?starts_at=gte.' . rawurlencode($since) .
            '&select=id,starts_at,ends_at,capacity,location,mat,cancelled,recurring_group_id,class_type_id,class_types(name,gym_id)&order=starts_at.asc&limit=800'
        );
        $profilesRes = SupabaseClient::request(
            'GET',
            '/rest/v1/profiles?gym_id=eq.' . rawurlencode((string) $gym['id']) .
            '&select=' . $profileSelect . '&order=created_at.desc'
        );
        $allAttRes = SupabaseClient::request(
            'GET',
            '/rest/v1/attendances?select=id,profile_id,session_id,checked_in_at,checked_out_at,checkout_reason,performance_points,status&order=checked_in_at.desc&limit=1500'
        );
        $classTypesRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_types?gym_id=eq.' . rawurlencode((string) $gym['id']) . '&select=id,name,level&order=name.asc'
        );

        $rawSessions = ($sessionsRes['ok'] && is_array($sessionsRes['data'])) ? $sessionsRes['data'] : [];
        $sessions = array_values(array_filter(
            $rawSessions,
            static fn(array $s): bool => ($s['class_types']['gym_id'] ?? null) === $gym['id']
        ));
        $profiles = ($profilesRes['ok'] && is_array($profilesRes['data'])) ? $profilesRes['data'] : [];
        $allAtt = ($allAttRes['ok'] && is_array($allAttRes['data'])) ? $allAttRes['data'] : [];
        $classTypes = ($classTypesRes['ok'] && is_array($classTypesRes['data'])) ? $classTypesRes['data'] : [];

        $sessionEndsMap = [];
        foreach ($sessions as $s) {
            $sessionEndsMap[(string) ($s['id'] ?? '')] = isset($s['ends_at']) ? (string) $s['ends_at'] : null;
        }

        $countBySession = [];
        $activeCountBySession = [];
        $pendingBySession = [];
        $countByProfile = [];
        $lastByProfile = [];
        $pointsByProfile = [];
        $totalActiveCheckins = 0;
        foreach ($allAtt as $a) {
            $attStatus = (string) ($a['status'] ?? 'confirmed');
            if ($attStatus === 'rejected') {
                continue;
            }
            $totalActiveCheckins++;
            $sid = (string) ($a['session_id'] ?? '');
            $pid = (string) ($a['profile_id'] ?? '');
            $countBySession[$sid] = ($countBySession[$sid] ?? 0) + 1;
            $co = tbt_compute_attendance_checkout($a, $sessionEndsMap[$sid] ?? null, $nowTs);
            if ($co['is_checked_in']) {
                $activeCountBySession[$sid] = ($activeCountBySession[$sid] ?? 0) + 1;
            }
            if ($attStatus === 'pending') {
                $pendingBySession[$sid] = ($pendingBySession[$sid] ?? 0) + 1;
            }
            $countByProfile[$pid] = ($countByProfile[$pid] ?? 0) + 1;
            $pointsByProfile[$pid] = ($pointsByProfile[$pid] ?? 0) + (int) ($a['performance_points'] ?? 0);
            if (!isset($lastByProfile[$pid])) {
                $lastByProfile[$pid] = $a['checked_in_at'] ?? null;
            }
        }

        $sessionList = array_map(static function (array $s) use ($countBySession, $activeCountBySession, $pendingBySession, $nowTs): array {
            $sid = (string) ($s['id'] ?? '');
            $cancelled = !empty($s['cancelled']);
            $startTs = !empty($s['starts_at']) ? (strtotime((string) $s['starts_at']) ?: 0) : 0;
            $endTs = !empty($s['ends_at']) ? (strtotime((string) $s['ends_at']) ?: $startTs) : $startTs;
            $isEnded = $endTs > 0 && $nowTs >= $endTs;
            $isLive = !$cancelled && $startTs > 0 && $endTs > 0 && $nowTs >= ($startTs - 900) && $nowTs < $endTs;
            return [
                'id' => $sid,
                'class_type_id' => $s['class_type_id'] ?? null,
                'name' => $s['class_types']['name'] ?? 'Training',
                'starts_at' => $s['starts_at'] ?? null,
                'ends_at' => $s['ends_at'] ?? null,
                'capacity' => $s['capacity'] ?? 30,
                'location' => $s['location'] ?? null,
                'mat' => $s['mat'] ?? null,
                'cancelled' => $cancelled,
                'recurring_group_id' => $s['recurring_group_id'] ?? null,
                'checkin_count' => $countBySession[$sid] ?? 0,
                'active_checkin_count' => $activeCountBySession[$sid] ?? 0,
                'pending_count' => $pendingBySession[$sid] ?? 0,
                'is_ended' => $isEnded,
                'is_live' => $isLive,
            ];
        }, $sessions);

        $memberList = array_map(static function (array $p) use ($countByProfile, $lastByProfile, $pointsByProfile): array {
            $pid = (string) ($p['id'] ?? '');
            $p['checkin_count'] = $countByProfile[$pid] ?? 0;
            $p['last_checkin_at'] = $lastByProfile[$pid] ?? null;
            $p['total_points'] = $pointsByProfile[$pid] ?? 0;
            return $p;
        }, $profiles);

        // Attach subscriptions & payment summaries (only full details for Owner)
        $subsRes = SupabaseClient::request('GET', '/rest/v1/subscriptions?status=in.(active,paused)&order=start_date.desc');
        $subsByProfile = [];
        if ($subsRes['ok'] && is_array($subsRes['data'])) {
            foreach ($subsRes['data'] as $s) {
                $spid = (string) ($s['profile_id'] ?? '');
                if ($spid !== '' && !isset($subsByProfile[$spid])) {
                    $subsByProfile[$spid] = $s;
                }
            }
        }

        $paymentsAvailable = false;
        $openByProfile = [];
        $lastPaidByProfile = [];
        $awaitingCount = 0;
        if ($isOwner) {
            $payRes = SupabaseClient::request(
                'GET',
                '/rest/v1/member_payments?order=paid_at.desc.nullslast,created_at.desc&limit=1000'
            );
            if ($payRes['ok'] && is_array($payRes['data'])) {
                $paymentsAvailable = true;
                foreach ($payRes['data'] as $pay) {
                    $ppid = (string) ($pay['profile_id'] ?? '');
                    if ($ppid === '') {
                        continue;
                    }
                    $openByProfile[$ppid] = ($openByProfile[$ppid] ?? 0.0) + tbt_compute_open_amount($pay);
                    if (($pay['status'] ?? '') === 'paid' && !isset($lastPaidByProfile[$ppid]) && !empty($pay['paid_at'])) {
                        $lastPaidByProfile[$ppid] = $pay['paid_at'];
                    }
                    if (($pay['status'] ?? '') === 'awaiting_confirmation') {
                        $awaitingCount++;
                    }
                }
            }
        }

        $memberList = array_map(static function (array $p) use ($isOwner, $subsByProfile, $openByProfile, $lastPaidByProfile): array {
            $pid = (string) ($p['id'] ?? '');
            $sub = $subsByProfile[$pid] ?? null;
            if ($isOwner) {
                $p['subscription'] = $sub;
                $p['open_total'] = round($openByProfile[$pid] ?? 0.0, 2);
                $p['last_paid_at'] = $lastPaidByProfile[$pid] ?? null;
            } else {
                // Staff sees only neutral access status, no financial amounts
                $p['access_status'] = $sub !== null ? (string) ($sub['status'] ?? 'active') : 'none';
            }
            return $p;
        }, $memberList);

        send_json(200, [
            'isOwner' => $isOwner,
            'sessions' => $sessionList,
            'sessionsRangeFrom' => $since,
            'members' => $memberList,
            'classTypes' => $classTypes,
            'mats' => tbt_get_active_mats((string) $gym['id']),
            'totalCheckins' => $totalActiveCheckins,
            'paymentsAvailable' => $paymentsAvailable,
            'awaitingPaymentsCount' => $awaitingCount,
        ]);
    }

    // Owner: payments & open dues dashboard for a given year
    if ($pathname === '/api/admin/payments' && $method === 'GET') {
        require_permission('finance.read');
        $year = isset($_GET['year']) ? (int) $_GET['year'] : (int) gmdate('Y');
        if ($year < 2020 || $year > 2100) {
            $year = (int) gmdate('Y');
        }
        $gym = SupabaseClient::getTbtGym();
        $payRes = SupabaseClient::request(
            'GET',
            '/rest/v1/member_payments?year=eq.' . $year . '&order=created_at.desc&limit=2000'
        );
        if (!$payRes['ok']) {
            send_json(200, [
                'available' => false,
                'year' => $year,
                'error' => 'Tabelle member_payments fehlt noch in der Datenbank. Bitte supabase/migrations/20260503_member_payments.sql ausführen.',
                'payments' => [],
                'awaiting' => [],
                'stats' => ['collected' => 0, 'openTotal' => 0, 'awaitingCount' => 0],
            ]);
        }
        $payments = is_array($payRes['data']) ? $payRes['data'] : [];
        $profileMap = [];
        if ($gym !== null) {
            $profRes = SupabaseClient::request(
                'GET',
                '/rest/v1/profiles?gym_id=eq.' . rawurlencode((string) $gym['id']) . '&select=id,full_name,email'
            );
            if ($profRes['ok'] && is_array($profRes['data'])) {
                foreach ($profRes['data'] as $pr) {
                    $profileMap[(string) $pr['id']] = (string) ($pr['full_name'] ?: ($pr['email'] ?? 'Mitglied'));
                }
            }
        }

        $collected = 0.0;
        $openTotal = 0.0;
        $awaiting = [];
        foreach ($payments as &$pay) {
            $pid = (string) ($pay['profile_id'] ?? '');
            $pay['member_name'] = $profileMap[$pid] ?? 'Mitglied';
            $rid = (string) ($pay['received_by'] ?? '');
            $pay['received_by_name'] = $rid !== '' ? ($profileMap[$rid] ?? null) : null;
            $status = (string) ($pay['status'] ?? '');
            if ($status === 'paid' || $status === 'partial') {
                $collected += (float) ($pay['amount'] ?? 0);
            }
            $openTotal += tbt_compute_open_amount($pay);
            if ($status === 'awaiting_confirmation') {
                $awaiting[] = $pay;
            }
        }
        unset($pay);

        send_json(200, [
            'available' => true,
            'year' => $year,
            'payments' => $payments,
            'awaiting' => $awaiting,
            'stats' => [
                'collected' => round($collected, 2),
                'openTotal' => round($openTotal, 2),
                'awaitingCount' => count($awaiting),
            ],
        ]);
    }

    // Owner: create or update a payment (cash / bank transfer / card / SEPA)
    if ($pathname === '/api/admin/payments' && $method === 'POST') {
        $ctx = require_permission('finance.create');
        $body = read_json_body();
        $profileId = trim((string) ($body['profile_id'] ?? ''));
        if ($profileId === '') {
            send_json(400, ['error' => 'profile_id fehlt']);
        }
        $year = max(2020, min(2100, (int) ($body['year'] ?? gmdate('Y'))));
        $monthRaw = $body['month'] ?? null;
        $month = ($monthRaw !== null && $monthRaw !== '') ? max(1, min(12, (int) $monthRaw)) : null;
        $paymentType = (string) ($body['payment_type'] ?? 'monthly');
        $allowedTypes = ['monthly', 'enrollment', 'exam_fee', 'event', 'gear', 'other'];
        if (!in_array($paymentType, $allowedTypes, true)) {
            $paymentType = 'monthly';
        }
        $status = (string) ($body['status'] ?? 'paid');
        $allowedStatuses = ['pending', 'awaiting_confirmation', 'paid', 'partial', 'overdue', 'waived'];
        if (!in_array($status, $allowedStatuses, true)) {
            $status = 'paid';
        }
        $methodVal = (string) ($body['payment_method'] ?? 'bar');
        $allowedMethods = ['bar', 'ueberweisung', 'karte', 'sepa'];
        if (!in_array($methodVal, $allowedMethods, true)) {
            $methodVal = 'bar';
        }
        $expected = max(0.0, (float) ($body['expected_amount'] ?? 0));
        $amount = $status === 'waived' ? 0.0 : max(0.0, (float) ($body['amount'] ?? $expected));
        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $isPaid = $status === 'paid';

        $gym = SupabaseClient::getTbtGym();
        $profRes = SupabaseClient::request('GET', '/rest/v1/profiles?id=eq.' . rawurlencode($profileId) . '&select=full_name&limit=1');
        $memberName = ($profRes['ok'] && is_array($profRes['data']) && !empty($profRes['data'][0]['full_name']))
            ? (string) $profRes['data'][0]['full_name']
            : 'MITGLIED';

        $payload = [
            'gym_id' => $gym['id'] ?? null,
            'profile_id' => $profileId,
            'year' => $year,
            'month' => $month,
            'payment_type' => $paymentType,
            'expected_amount' => $expected > 0 ? $expected : $amount,
            'amount' => $amount,
            'status' => $status,
            'payment_method' => $methodVal,
            'reference_code' => trim((string) ($body['reference_code'] ?? '')) ?: tbt_generate_ref_code($year, $month, $memberName),
            'due_date' => !empty($body['due_date']) ? (string) $body['due_date'] : null,
            'paid_at' => $isPaid ? $nowIso : (!empty($body['paid_at']) ? (string) $body['paid_at'] : null),
            'received_by' => $isPaid ? $ctx['user']['id'] : null,
            'confirmed_by' => $isPaid ? $ctx['user']['id'] : null,
            'confirmed_at' => $isPaid ? $nowIso : null,
            'notes' => trim((string) ($body['notes'] ?? '')) ?: null,
            'created_by' => $ctx['user']['id'],
            'updated_at' => $nowIso,
        ];

        $existingId = trim((string) ($body['id'] ?? ''));
        if ($existingId !== '') {
            unset($payload['created_by']);
            $res = SupabaseClient::request(
                'PATCH',
                '/rest/v1/member_payments?id=eq.' . rawurlencode($existingId),
                $payload,
                ['Prefer' => 'return=representation']
            );
        } else {
            $res = SupabaseClient::request(
                'POST',
                '/rest/v1/member_payments',
                $payload,
                ['Prefer' => 'return=representation']
            );
        }

        if (!$res['ok']) {
            $msg = is_array($res['data']) ? (string) ($res['data']['message'] ?? 'Speichern fehlgeschlagen') : 'Speichern fehlgeschlagen';
            send_json(500, ['error' => $msg]);
        }
        send_json(200, ['ok' => true, 'payment' => is_array($res['data']) ? ($res['data'][0] ?? null) : null]);
    }

    // Owner: confirm awaiting payment (cash from trainer or bank transfer)
    if (preg_match('#^/api/admin/payments/([0-9a-fA-F-]+)/confirm$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('finance.confirm');
        $paymentId = $m[1];
        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $getRes = SupabaseClient::request('GET', '/rest/v1/member_payments?id=eq.' . rawurlencode($paymentId) . '&limit=1');
        if (!$getRes['ok'] || !is_array($getRes['data']) || empty($getRes['data'][0])) {
            send_json(404, ['error' => 'Zahlung nicht gefunden']);
        }
        $row = $getRes['data'][0];
        if (($row['status'] ?? '') === 'paid') {
            send_json(200, ['ok' => true, 'payment' => $row, 'alreadyPaid' => true]);
        }
        $finalAmount = ((float) ($row['amount'] ?? 0)) > 0 ? (float) $row['amount'] : (float) ($row['expected_amount'] ?? 0);
        $upd = SupabaseClient::request(
            'PATCH',
            '/rest/v1/member_payments?id=eq.' . rawurlencode($paymentId) . '&status=neq.paid',
            [
                'status' => 'paid',
                'amount' => $finalAmount,
                'paid_at' => $row['paid_at'] ?? $nowIso,
                'confirmed_by' => $ctx['user']['id'],
                'confirmed_at' => $nowIso,
                'updated_at' => $nowIso,
            ],
            ['Prefer' => 'return=representation']
        );
        if ($upd['ok'] && is_array($upd['data']) && empty($upd['data'][0])) {
            $reget = SupabaseClient::request('GET', '/rest/v1/member_payments?id=eq.' . rawurlencode($paymentId) . '&limit=1');
            $latest = ($reget['ok'] && !empty($reget['data'][0])) ? $reget['data'][0] : $row;
            send_json(200, ['ok' => true, 'payment' => $latest, 'alreadyPaid' => true]);
        }
        if (!$upd['ok']) {
            send_json(500, ['error' => 'Bestätigung fehlgeschlagen']);
        }
        send_json(200, ['ok' => true]);
    }

    // Owner: reject awaiting payment back to overdue/pending
    if (preg_match('#^/api/admin/payments/([0-9a-fA-F-]+)/reject$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('finance.confirm');
        $paymentId = $m[1];
        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $body = read_json_body();
        $reason = trim((string) ($body['reason'] ?? ''));

        $getRes = SupabaseClient::request('GET', '/rest/v1/member_payments?id=eq.' . rawurlencode($paymentId) . '&limit=1');
        if (!$getRes['ok'] || !is_array($getRes['data']) || empty($getRes['data'][0])) {
            send_json(404, ['error' => 'Zahlung nicht gefunden']);
        }
        $row = $getRes['data'][0];
        if (($row['status'] ?? '') === 'paid') {
            send_json(409, ['error' => 'Bereits bezahlte Zahlung kann nicht abgelehnt werden']);
        }
        $isOverdue = !empty($row['due_date']) && ((string) $row['due_date'] < gmdate('Y-m-d'));
        $prevNotes = trim((string) ($row['notes'] ?? ''));
        $newNotes = $reason !== '' ? trim(($prevNotes !== '' ? $prevNotes . ' | ' : '') . 'Abgelehnt: ' . $reason) : ($prevNotes !== '' ? $prevNotes : null);

        $upd = SupabaseClient::request(
            'PATCH',
            '/rest/v1/member_payments?id=eq.' . rawurlencode($paymentId) . '&status=neq.paid',
            [
                'status' => $isOverdue ? 'overdue' : 'pending',
                'confirmed_by' => null,
                'confirmed_at' => null,
                'notes' => $newNotes,
                'updated_at' => $nowIso,
            ],
            ['Prefer' => 'return=representation']
        );
        if ($upd['ok'] && is_array($upd['data']) && empty($upd['data'][0])) {
            send_json(409, ['error' => 'Bereits bezahlte Zahlung kann nicht abgelehnt werden']);
        }
        if (!$upd['ok']) {
            send_json(500, ['error' => 'Ablehnen fehlgeschlagen']);
        }
        send_json(200, ['ok' => true]);
    }

    // Owner: assign or update member tariff (subscription)
    if ($pathname === '/api/admin/subscriptions' && $method === 'POST') {
        require_owner();
        $body = read_json_body();
        $profileId = trim((string) ($body['profile_id'] ?? ''));
        if ($profileId === '') {
            send_json(400, ['error' => 'profile_id fehlt']);
        }
        $category = (string) ($body['category'] ?? 'adults');
        if (!in_array($category, ['students', 'adults', 'kids'], true)) {
            $category = 'adults';
        }
        $duration = (int) ($body['duration_months'] ?? 1);
        if (!in_array($duration, [1, 3, 6, 12], true)) {
            $duration = 1;
        }
        $price = max(0.0, (float) ($body['price_per_month'] ?? 0));
        $status = (string) ($body['status'] ?? 'active');
        if (!in_array($status, ['active', 'paused', 'cancelled', 'expired'], true)) {
            $status = 'active';
        }
        $methodVal = (string) ($body['payment_method'] ?? 'bar');
        if (!in_array($methodVal, ['bar', 'ueberweisung', 'karte', 'sepa'], true)) {
            $methodVal = 'bar';
        }
        $billingDay = max(1, min(28, (int) ($body['billing_day'] ?? 1)));
        $nowIso = gmdate('Y-m-d\TH:i:s\Z');

        $payload = [
            'profile_id' => $profileId,
            'category' => $category,
            'duration_months' => $duration,
            'price_per_month' => $price,
            'start_date' => !empty($body['start_date']) ? (string) $body['start_date'] : gmdate('Y-m-d'),
            'end_date' => !empty($body['end_date']) ? (string) $body['end_date'] : null,
            'status' => $status,
            'payment_method' => $methodVal,
            'billing_day' => $billingDay,
            'notes' => trim((string) ($body['notes'] ?? '')) ?: null,
            'updated_at' => $nowIso,
        ];

        $existingId = trim((string) ($body['id'] ?? ''));
        if ($existingId !== '') {
            $res = SupabaseClient::request('PATCH', '/rest/v1/subscriptions?id=eq.' . rawurlencode($existingId), $payload, ['Prefer' => 'return=representation']);
        } else {
            $res = SupabaseClient::request('POST', '/rest/v1/subscriptions', $payload, ['Prefer' => 'return=representation']);
        }
        if (!$res['ok']) {
            $msg = is_array($res['data']) ? (string) ($res['data']['message'] ?? 'Tarif konnte nicht gespeichert werden') : 'Tarif konnte nicht gespeichert werden';
            send_json(500, ['error' => $msg]);
        }
        send_json(200, ['ok' => true, 'subscription' => is_array($res['data']) ? ($res['data'][0] ?? null) : null]);
    }

    // Staff (coach/trainer/owner): record cash payment received on the mat
    if ($pathname === '/api/staff/cash-payment' && $method === 'POST') {
        $ctx = require_staff();
        $isOwner = SupabaseClient::isOwner($ctx['profile']);
        $body = read_json_body();
        $profileId = trim((string) ($body['profile_id'] ?? ''));
        $amount = (float) ($body['amount'] ?? 0);
        if ($profileId === '' || $amount <= 0) {
            send_json(400, ['error' => 'Mitglied und Betrag > 0 erforderlich.']);
        }
        $year = (int) ($body['year'] ?? gmdate('Y'));
        $month = (int) ($body['month'] ?? gmdate('n'));
        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $gym = SupabaseClient::getTbtGym();

        $profRes = SupabaseClient::request('GET', '/rest/v1/profiles?id=eq.' . rawurlencode($profileId) . '&select=full_name&limit=1');
        $memberName = ($profRes['ok'] && is_array($profRes['data']) && !empty($profRes['data'][0]['full_name']))
            ? (string) $profRes['data'][0]['full_name']
            : 'MITGLIED';

        $status = $isOwner ? 'paid' : 'awaiting_confirmation';
        $res = SupabaseClient::request('POST', '/rest/v1/member_payments', [
            'gym_id' => $gym['id'] ?? null,
            'profile_id' => $profileId,
            'year' => $year,
            'month' => $month,
            'payment_type' => 'monthly',
            'expected_amount' => $amount,
            'amount' => $amount,
            'status' => $status,
            'payment_method' => 'bar',
            'reference_code' => tbt_generate_ref_code($year, $month, $memberName),
            'paid_at' => $nowIso,
            'received_by' => $ctx['user']['id'],
            'confirmed_by' => $isOwner ? $ctx['user']['id'] : null,
            'confirmed_at' => $isOwner ? $nowIso : null,
            'notes' => trim((string) ($body['notes'] ?? '')) ?: null,
            'created_by' => $ctx['user']['id'],
            'updated_at' => $nowIso,
        ], ['Prefer' => 'return=representation']);

        if (!$res['ok']) {
            $msg = is_array($res['data']) ? (string) ($res['data']['message'] ?? 'Barzahlung konnte nicht gespeichert werden.') : 'Barzahlung konnte nicht gespeichert werden.';
            send_json(500, ['error' => $msg]);
        }
        send_json(201, ['ok' => true, 'status' => $status]);
    }

    // Create a new member (with optional email or phone for kids/members without email) + single-use invite code
    if ($pathname === '/api/admin/members' && $method === 'POST') {
        require_permission('members.create');
        $body = read_json_body();
        $fullName = trim((string) ($body['full_name'] ?? ''));
        $emailRaw = strtolower(trim((string) ($body['email'] ?? '')));
        $phoneRaw = trim((string) ($body['phone'] ?? ''));

        if ($fullName === '') {
            send_json(400, ['error' => 'Name erforderlich']);
        }
        if ($emailRaw === '' && $phoneRaw === '') {
            send_json(400, ['error' => 'Bitte mindestens eine E-Mail-Adresse oder eine Telefonnummer angeben.']);
        }
        if ($emailRaw !== '' && filter_var($emailRaw, FILTER_VALIDATE_EMAIL) === false) {
            send_json(400, ['error' => 'Ungültige E-Mail-Adresse.']);
        }

        $phoneNormalized = null;
        if ($phoneRaw !== '') {
            $digits = preg_replace('/[^\d]/', '', $phoneRaw) ?? '';
            if (strlen($digits) < 6) {
                send_json(400, ['error' => 'Bitte eine gültige Telefonnummer angeben (mind. 6 Ziffern).']);
            }
            $phoneNormalized = $phoneRaw;
        }

        $gym = SupabaseClient::getTbtGym();
        if ($gym === null) {
            send_json(500, ['error' => 'Gym tbt nicht gefunden']);
        }

        $inviteCode = SupabaseClient::generateInviteCode();
        $hasRealEmail = $emailRaw !== '';
        $authEmail = $hasRealEmail
            ? $emailRaw
            : ('member-' . SupabaseClient::uuidv4() . '@' . TBT_INTERNAL_EMAIL_DOMAIN);

        $userMeta = ['full_name' => $fullName];
        if ($phoneNormalized !== null) {
            $userMeta['phone'] = $phoneNormalized;
        }

        $authRes = SupabaseClient::request('POST', '/auth/v1/admin/users', [
            'email' => $authEmail,
            'email_confirm' => true,
            'user_metadata' => $userMeta,
        ]);
        if (!$authRes['ok'] || !is_array($authRes['data']) || empty($authRes['data']['id'])) {
            $msg = is_array($authRes['data']) ? (string) ($authRes['data']['msg'] ?? $authRes['data']['error_description'] ?? 'Auth-User konnte nicht erstellt werden') : 'Auth-User konnte nicht erstellt werden';
            send_json(400, ['error' => $msg]);
        }

        $profileId = (string) $authRes['data']['id'];
        $profileRes = SupabaseClient::request('POST', '/rest/v1/profiles', [
            'id' => $profileId,
            'full_name' => $fullName,
            'email' => $authEmail,
            'phone' => $phoneNormalized,
            'role' => 'member',
            'language' => 'de',
            'gym_id' => $gym['id'],
            'invite_code' => $inviteCode,
        ], ['Prefer' => 'return=representation']);

        if (!$profileRes['ok']) {
            // Rollback auth user so no orphan remains
            SupabaseClient::request('DELETE', '/auth/v1/admin/users/' . rawurlencode($profileId));
            $msg = is_array($profileRes['data']) ? (string) ($profileRes['data']['message'] ?? 'Profil konnte nicht erstellt werden') : 'Profil konnte nicht erstellt werden';
            send_json(500, ['error' => $msg]);
        }

        send_json(201, [
            'ok' => true,
            'profileId' => $profileId,
            'fullName' => $fullName,
            'email' => $hasRealEmail ? $authEmail : null,
            'phone' => $phoneNormalized,
            'inviteCode' => $inviteCode,
            'inviteUrl' => TBT_SITE_URL . '/beitreten?c=' . rawurlencode($inviteCode),
        ]);
    }

    // Regenerate a single-use invite code for an existing member (owner/developer only)
    if (preg_match('#^/api/admin/members/([0-9a-fA-F-]+)/invite$#', $pathname, $m) === 1 && $method === 'POST') {
        require_owner();
        $profileId = $m[1];
        $newCode = SupabaseClient::generateInviteCode();

        $res = SupabaseClient::request(
            'PATCH',
            '/rest/v1/profiles?id=eq.' . rawurlencode($profileId) . '&select=id',
            ['invite_code' => $newCode],
            ['Prefer' => 'return=representation']
        );
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            send_json(404, ['error' => 'Profil nicht gefunden']);
        }

        send_json(200, [
            'ok' => true,
            'inviteCode' => $newCode,
            'inviteUrl' => TBT_SITE_URL . '/beitreten?c=' . rawurlencode($newCode),
        ]);
    }

    // Update member profile fields (full_name, phone, email, role) - owner/developer only
    if (preg_match('#^/api/admin/members/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'PATCH') {
        $ctx = require_permission('members.update');
        $profileId = $m[1];
        $body = read_json_body();

        $gym = SupabaseClient::getTbtGym();
        if ($gym === null) {
            send_json(500, ['error' => 'Gym tbt nicht gefunden']);
        }

        $existingRes = SupabaseClient::request(
            'GET',
            '/rest/v1/profiles?id=eq.' . rawurlencode($profileId) . '&gym_id=eq.' . rawurlencode((string) $gym['id']) . '&select=id,full_name,email,phone,role&limit=1'
        );
        $existing = ($existingRes['ok'] && is_array($existingRes['data']) && !empty($existingRes['data'][0]))
            ? $existingRes['data'][0]
            : null;
        if ($existing === null) {
            send_json(404, ['error' => 'Mitglied nicht gefunden.']);
        }

        $fullName = array_key_exists('full_name', $body)
            ? trim((string) $body['full_name'])
            : (string) ($existing['full_name'] ?? '');
        if ($fullName === '') {
            send_json(400, ['error' => 'Name darf nicht leer sein.']);
        }

        $phone = $existing['phone'] ?? null;
        if (array_key_exists('phone', $body)) {
            $phoneRaw = trim((string) $body['phone']);
            if ($phoneRaw === '') {
                $phone = null;
            } else {
                $digits = preg_replace('/[^\d]/', '', $phoneRaw) ?? '';
                if (strlen($digits) < 6) {
                    send_json(400, ['error' => 'Bitte eine gültige Telefonnummer angeben (mind. 6 Ziffern).']);
                }
                $phone = $phoneRaw;
            }
        }

        $existingEmail = (string) ($existing['email'] ?? '');
        $wasInternalEmail = preg_match('/@(tbt|fbjj)\.internal$/i', $existingEmail) === 1;
        $newEmail = $existingEmail;
        $emailChanged = false;
        if (array_key_exists('email', $body)) {
            $emailRaw = strtolower(trim((string) $body['email']));
            if ($emailRaw === '') {
                if ($phone === null) {
                    send_json(400, ['error' => 'Bitte mindestens eine E-Mail-Adresse oder Telefonnummer angeben.']);
                }
                if (!$wasInternalEmail) {
                    $newEmail = 'member-' . $profileId . '@' . TBT_INTERNAL_EMAIL_DOMAIN;
                    $emailChanged = true;
                }
            } else {
                if (filter_var($emailRaw, FILTER_VALIDATE_EMAIL) === false) {
                    send_json(400, ['error' => 'Ungültige E-Mail-Adresse.']);
                }
                if ($emailRaw !== strtolower($existingEmail)) {
                    $newEmail = $emailRaw;
                    $emailChanged = true;
                }
            }
        }

        $role = (string) ($existing['role'] ?? 'member');
        if (array_key_exists('role', $body)) {
            $reqRole = strtolower(trim((string) $body['role']));
            $allowedRoles = ['member', 'coach', 'trainer', 'owner'];
            if ((string) ($ctx['profile']['role'] ?? '') === 'developer') {
                $allowedRoles[] = 'developer';
            }
            if (!in_array($reqRole, $allowedRoles, true)) {
                send_json(400, ['error' => 'Ungültige Rolle.']);
            }
            if ((string) ($existing['role'] ?? '') === 'developer' && (string) ($ctx['profile']['role'] ?? '') !== 'developer') {
                send_json(403, ['error' => 'Developer-Rolle kann hier nicht geändert werden.']);
            }
            if ($profileId === (string) $ctx['user']['id'] && $reqRole !== (string) ($existing['role'] ?? '')) {
                send_json(400, ['error' => 'Die eigene Rolle kann nicht selbst geändert werden.']);
            }
            $role = $reqRole;
        }

        $authPatch = [
            'user_metadata' => [
                'full_name' => $fullName,
                'phone' => $phone,
            ],
        ];
        if ($emailChanged) {
            $authPatch['email'] = $newEmail;
            $authPatch['email_confirm'] = true;
        }
        $authRes = SupabaseClient::request('PUT', '/auth/v1/admin/users/' . rawurlencode($profileId), $authPatch);
        if (!$authRes['ok']) {
            $msg = is_array($authRes['data']) ? (string) ($authRes['data']['msg'] ?? $authRes['data']['error_description'] ?? 'Auth-Daten konnten nicht aktualisiert werden.') : 'Auth-Daten konnten nicht aktualisiert werden.';
            send_json(400, ['error' => $msg]);
        }

        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/profiles?id=eq.' . rawurlencode($profileId) . '&select=id,full_name,email,phone,role,invite_code,created_at',
            [
                'full_name' => $fullName,
                'email' => $newEmail,
                'phone' => $phone,
                'role' => $role,
            ],
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok'] || !is_array($patchRes['data']) || empty($patchRes['data'][0])) {
            $msg = is_array($patchRes['data']) ? (string) ($patchRes['data']['message'] ?? 'Profil konnte nicht gespeichert werden.') : 'Profil konnte nicht gespeichert werden.';
            send_json(500, ['error' => $msg]);
        }

        send_json(200, [
            'ok' => true,
            'profile' => $patchRes['data'][0],
        ]);
    }

    // Staff: get a member's training history with trainer notes and performance points
    if (preg_match('#^/api/admin/members/([0-9a-fA-F-]+)/history$#', $pathname, $m) === 1 && $method === 'GET') {
        require_permission('attendance.read');
        tbt_run_auto_checkout();
        $nowTs = time();
        $profileId = $m[1];

        $attRes = SupabaseClient::request(
            'GET',
            '/rest/v1/attendances?profile_id=eq.' . rawurlencode($profileId) .
            '&select=id,session_id,checked_in_at,checked_out_at,checkout_reason,status,status_reason,performance_points,performance_note,evaluated_at,class_sessions(id,starts_at,ends_at,mat,location,cancelled,class_types(name))' .
            '&order=checked_in_at.desc&limit=50'
        );
        if (!$attRes['ok']) {
            send_json(500, ['error' => 'Trainingsverlauf konnte nicht geladen werden.']);
        }
        $rows = is_array($attRes['data']) ? $attRes['data'] : [];

        $sessionIds = array_values(array_unique(array_filter(array_map(
            static fn(array $r): string => (string) ($r['session_id'] ?? ''),
            $rows
        ))));
        $sessionNoteBySid = [];
        if (!empty($sessionIds)) {
            $inList = implode(',', array_map('rawurlencode', $sessionIds));
            $notesRes = SupabaseClient::request(
                'GET',
                '/rest/v1/session_notes?session_id=in.(' . $inList . ')&select=session_id,plan,updated_at&order=updated_at.desc'
            );
            if ($notesRes['ok'] && is_array($notesRes['data'])) {
                foreach ($notesRes['data'] as $sn) {
                    $sid = (string) ($sn['session_id'] ?? '');
                    if ($sid !== '' && !isset($sessionNoteBySid[$sid]) && !empty($sn['plan'])) {
                        $sessionNoteBySid[$sid] = (string) $sn['plan'];
                    }
                }
            }
        }

        $totalAttended = 0;
        $totalPoints = 0;
        $history = array_map(static function (array $r) use ($nowTs, $sessionNoteBySid, &$totalAttended, &$totalPoints): array {
            $sid = (string) ($r['session_id'] ?? '');
            $sess = is_array($r['class_sessions'] ?? null) ? $r['class_sessions'] : [];
            $endsAt = isset($sess['ends_at']) ? (string) $sess['ends_at'] : null;
            $co = tbt_compute_attendance_checkout($r, $endsAt, $nowTs);
            $status = (string) ($r['status'] ?? 'confirmed');
            $pts = (int) ($r['performance_points'] ?? 0);
            if ($status !== 'rejected') {
                $totalAttended++;
                $totalPoints += $pts;
            }
            return [
                'id' => (string) ($r['id'] ?? ''),
                'session_id' => $sid,
                'session_name' => (string) ($sess['class_types']['name'] ?? 'Training'),
                'starts_at' => $sess['starts_at'] ?? ($r['checked_in_at'] ?? null),
                'ends_at' => $endsAt,
                'mat' => $sess['mat'] ?? null,
                'location' => $sess['location'] ?? null,
                'checked_in_at' => $r['checked_in_at'] ?? null,
                'checked_out_at' => $co['checked_out_at'],
                'checkout_reason' => $co['checkout_reason'],
                'is_checked_in' => $co['is_checked_in'],
                'status' => $status,
                'status_reason' => $r['status_reason'] ?? null,
                'performance_points' => $pts,
                'performance_note' => $r['performance_note'] ?? null,
                'session_focus' => $sessionNoteBySid[$sid] ?? null,
            ];
        }, $rows);

        send_json(200, [
            'ok' => true,
            'totalAttended' => $totalAttended,
            'totalPoints' => $totalPoints,
            'history' => $history,
        ]);
    }

    // Staff: list training sessions for an arbitrary date range (for calendar history scrolling)
    if ($pathname === '/api/admin/sessions' && $method === 'GET') {
        require_permission('training.read');
        tbt_run_auto_checkout();
        $nowTs = time();
        $gym = SupabaseClient::getTbtGym();
        if ($gym === null) {
            send_json(500, ['error' => 'Gym tbt nicht gefunden']);
        }
        $fromRaw = trim((string) ($_GET['from'] ?? ''));
        $toRaw = trim((string) ($_GET['to'] ?? ''));
        $fromTs = $fromRaw !== '' ? (strtotime($fromRaw) ?: ($nowTs - 90 * 86400)) : ($nowTs - 90 * 86400);
        $toTs = $toRaw !== '' ? (strtotime($toRaw) ?: ($nowTs + 90 * 86400)) : ($nowTs + 90 * 86400);

        $limit = max(1, min(2000, (int) ($_GET['limit'] ?? 400)));
        $offset = max(0, (int) ($_GET['offset'] ?? 0));

        $sessionsRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?starts_at=gte.' . rawurlencode(gmdate('Y-m-d\TH:i:s\Z', $fromTs)) .
            '&starts_at=lte.' . rawurlencode(gmdate('Y-m-d\TH:i:s\Z', $toTs)) .
            '&select=id,starts_at,ends_at,capacity,location,mat,cancelled,recurring_group_id,class_type_id,class_types(name,gym_id)&order=starts_at.asc,id.asc&limit=' . $limit . '&offset=' . $offset
        );
        $rawSessions = ($sessionsRes['ok'] && is_array($sessionsRes['data'])) ? $sessionsRes['data'] : [];
        $sessions = array_values(array_filter(
            $rawSessions,
            static fn(array $s): bool => ($s['class_types']['gym_id'] ?? null) === $gym['id']
        ));

        $sids = array_values(array_filter(array_map(static fn(array $s): string => (string) ($s['id'] ?? ''), $sessions)));
        $countBySession = [];
        $activeCountBySession = [];
        $pendingBySession = [];
        $sessionEndsMap = [];
        foreach ($sessions as $s) {
            $sessionEndsMap[(string) ($s['id'] ?? '')] = isset($s['ends_at']) ? (string) $s['ends_at'] : null;
        }
        if (!empty($sids)) {
            $inList = implode(',', array_map('rawurlencode', $sids));
            $attRes = SupabaseClient::request(
                'GET',
                '/rest/v1/attendances?session_id=in.(' . $inList . ')&select=session_id,checked_in_at,checked_out_at,checkout_reason,status&limit=2000'
            );
            $atts = ($attRes['ok'] && is_array($attRes['data'])) ? $attRes['data'] : [];
            foreach ($atts as $a) {
                $st = (string) ($a['status'] ?? 'confirmed');
                if ($st === 'rejected') {
                    continue;
                }
                $sid = (string) ($a['session_id'] ?? '');
                $countBySession[$sid] = ($countBySession[$sid] ?? 0) + 1;
                $co = tbt_compute_attendance_checkout($a, $sessionEndsMap[$sid] ?? null, $nowTs);
                if ($co['is_checked_in']) {
                    $activeCountBySession[$sid] = ($activeCountBySession[$sid] ?? 0) + 1;
                }
                if ($st === 'pending') {
                    $pendingBySession[$sid] = ($pendingBySession[$sid] ?? 0) + 1;
                }
            }
        }

        $sessionList = array_map(static function (array $s) use ($countBySession, $activeCountBySession, $pendingBySession, $nowTs): array {
            $sid = (string) ($s['id'] ?? '');
            $cancelled = !empty($s['cancelled']);
            $startTs = !empty($s['starts_at']) ? (strtotime((string) $s['starts_at']) ?: 0) : 0;
            $endTs = !empty($s['ends_at']) ? (strtotime((string) $s['ends_at']) ?: $startTs) : $startTs;
            $isEnded = $endTs > 0 && $nowTs >= $endTs;
            $isLive = !$cancelled && $startTs > 0 && $endTs > 0 && $nowTs >= ($startTs - 900) && $nowTs < $endTs;
            return [
                'id' => $sid,
                'class_type_id' => $s['class_type_id'] ?? null,
                'name' => $s['class_types']['name'] ?? 'Training',
                'starts_at' => $s['starts_at'] ?? null,
                'ends_at' => $s['ends_at'] ?? null,
                'capacity' => $s['capacity'] ?? 30,
                'location' => $s['location'] ?? null,
                'mat' => $s['mat'] ?? null,
                'cancelled' => $cancelled,
                'recurring_group_id' => $s['recurring_group_id'] ?? null,
                'checkin_count' => $countBySession[$sid] ?? 0,
                'active_checkin_count' => $activeCountBySession[$sid] ?? 0,
                'pending_count' => $pendingBySession[$sid] ?? 0,
                'is_ended' => $isEnded,
                'is_live' => $isLive,
            ];
        }, $sessions);

        send_json(200, ['ok' => true, 'sessions' => $sessionList]);
    }

    // Create a single training session OR a recurring weekday series (staff only)
    if ($pathname === '/api/admin/sessions' && $method === 'POST') {
        $ctx = require_permission('training.create');
        $body = read_json_body();
        $classTypeId = trim((string) ($body['class_type_id'] ?? ''));
        if ($classTypeId === '') {
            send_json(400, ['error' => 'Gruppe fehlt.']);
        }
        $mat = tbt_clean_short_text(isset($body['mat']) ? (string) $body['mat'] : null, 60);
        $capacity = max(1, min(200, (int) ($body['capacity'] ?? 30)));
        $location = trim((string) ($body['location'] ?? '')) ?: 'Hasnerstraße 76, 1160 Wien';

        $isRecurring = (($body['mode'] ?? '') === 'recurring') || (isset($body['weekdays']) && is_array($body['weekdays']));
        if ($isRecurring) {
            $tz = new DateTimeZone('Europe/Vienna');
            $startDateRaw = trim((string) ($body['start_date'] ?? ''));
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDateRaw)) {
                $startDateRaw = (new DateTimeImmutable('now', $tz))->format('Y-m-d');
            }
            $endDateRaw = trim((string) ($body['end_date'] ?? ''));
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDateRaw)) {
                $endDateRaw = (new DateTimeImmutable($startDateRaw, $tz))->modify('+8 weeks')->format('Y-m-d');
            }
            if ($endDateRaw < $startDateRaw) {
                send_json(400, ['error' => 'Enddatum muss nach dem Startdatum liegen.']);
            }

            $startTimeRaw = trim((string) ($body['start_time'] ?? '18:00'));
            if (!preg_match('/^\d{2}:\d{2}$/', $startTimeRaw)) {
                send_json(400, ['error' => 'Ungültige Startzeit (HH:MM).']);
            }
            $endTimeRaw = trim((string) ($body['end_time'] ?? ''));
            $durationMin = max(15, min(300, (int) ($body['duration_min'] ?? 60)));
            if ($endTimeRaw !== '' && !preg_match('/^\d{2}:\d{2}$/', $endTimeRaw)) {
                send_json(400, ['error' => 'Ungültige Endzeit (HH:MM).']);
            }
            if ($endTimeRaw !== '' && $endTimeRaw <= $startTimeRaw) {
                send_json(400, ['error' => 'Endzeit muss nach der Startzeit liegen.']);
            }

            $rawWeekdays = is_array($body['weekdays'] ?? null) ? $body['weekdays'] : [1, 2, 3, 4, 5];
            $weekdaySet = [];
            foreach ($rawWeekdays as $w) {
                $wi = (int) $w;
                if ($wi >= 0 && $wi <= 6) {
                    $weekdaySet[$wi] = true;
                }
            }
            if (empty($weekdaySet)) {
                send_json(400, ['error' => 'Bitte mindestens einen Wochentag wählen.']);
            }

            $curDay = new DateTimeImmutable($startDateRaw . ' 00:00:00', $tz);
            $lastDay = new DateTimeImmutable($endDateRaw . ' 00:00:00', $tz);
            $maxSpanDays = 185;
            if ((int) $curDay->diff($lastDay)->days > $maxSpanDays) {
                send_json(400, ['error' => 'Maximaler Zeitraum für eine Serie beträgt 6 Monate.']);
            }

            $candidateRows = [];
            $utcTz = new DateTimeZone('UTC');
            while ($curDay <= $lastDay) {
                $dow = (int) $curDay->format('w'); // 0=Sun..6=Sat
                if (isset($weekdaySet[$dow])) {
                    $dateStr = $curDay->format('Y-m-d');
                    $startDt = new DateTimeImmutable("{$dateStr} {$startTimeRaw}:00", $tz);
                    $endDt = $endTimeRaw !== ''
                        ? new DateTimeImmutable("{$dateStr} {$endTimeRaw}:00", $tz)
                        : $startDt->modify("+{$durationMin} minutes");
                    $candidateRows[] = [
                        'starts_at_utc' => $startDt->setTimezone($utcTz)->format('Y-m-d\TH:i:s\Z'),
                        'ends_at_utc' => $endDt->setTimezone($utcTz)->format('Y-m-d\TH:i:s\Z'),
                    ];
                }
                $curDay = $curDay->modify('+1 day');
            }

            if (empty($candidateRows)) {
                send_json(400, ['error' => 'Keine passenden Wochentage im gewählten Zeitraum.']);
            }
            if (count($candidateRows) > 200) {
                send_json(400, ['error' => 'Zu viele Termine auf einmal (max. 200). Bitte Zeitraum kürzen.']);
            }

            // Skip existing sessions with same class_type_id and exact start time
            $rangeStartIso = $candidateRows[0]['starts_at_utc'];
            $rangeEndIso = $candidateRows[count($candidateRows) - 1]['ends_at_utc'];
            $existingRes = SupabaseClient::request(
                'GET',
                '/rest/v1/class_sessions?class_type_id=eq.' . rawurlencode($classTypeId) .
                '&starts_at=gte.' . rawurlencode($rangeStartIso) .
                '&starts_at=lte.' . rawurlencode($rangeEndIso) .
                '&select=starts_at'
            );
            $existingStarts = [];
            if ($existingRes['ok'] && is_array($existingRes['data'])) {
                foreach ($existingRes['data'] as $ex) {
                    $exTs = !empty($ex['starts_at']) ? strtotime((string) $ex['starts_at']) : false;
                    if ($exTs !== false) {
                        $existingStarts[$exTs] = true;
                    }
                }
            }

            $groupId = SupabaseClient::uuidv4();
            $toInsert = [];
            $skippedCount = 0;
            foreach ($candidateRows as $c) {
                $cTs = strtotime($c['starts_at_utc']) ?: 0;
                if (isset($existingStarts[$cTs])) {
                    $skippedCount++;
                    continue;
                }
                $toInsert[] = [
                    'class_type_id' => $classTypeId,
                    'coach_id' => $ctx['user']['id'],
                    'starts_at' => $c['starts_at_utc'],
                    'ends_at' => $c['ends_at_utc'],
                    'capacity' => $capacity,
                    'location' => $location,
                    'mat' => $mat,
                    'recurring_group_id' => $groupId,
                    'cancelled' => false,
                ];
            }

            if (empty($toInsert)) {
                send_json(200, [
                    'ok' => true,
                    'createdCount' => 0,
                    'skippedCount' => $skippedCount,
                    'recurringGroupId' => $groupId,
                    'sessions' => [],
                ]);
            }

            $insRes = SupabaseClient::request('POST', '/rest/v1/class_sessions', $toInsert, ['Prefer' => 'return=representation']);
            if (!$insRes['ok'] || !is_array($insRes['data'])) {
                $msg = is_array($insRes['data']) ? (string) ($insRes['data']['message'] ?? 'Serie konnte nicht erstellt werden.') : 'Serie konnte nicht erstellt werden.';
                send_json(500, ['error' => $msg]);
            }

            send_json(201, [
                'ok' => true,
                'createdCount' => count($insRes['data']),
                'skippedCount' => $skippedCount,
                'recurringGroupId' => $groupId,
                'sessions' => $insRes['data'],
            ]);
        }

        $startsAtRaw = trim((string) ($body['starts_at'] ?? ''));
        if ($startsAtRaw === '') {
            send_json(400, ['error' => 'Startzeit fehlt.']);
        }
        $startTs = strtotime($startsAtRaw);
        if ($startTs === false) {
            send_json(400, ['error' => 'Ungültige Startzeit.']);
        }
        $endAtRaw = trim((string) ($body['ends_at'] ?? ''));
        if ($endAtRaw !== '' && strtotime($endAtRaw) !== false) {
            $endTs = (int) strtotime($endAtRaw);
            if ($endTs <= $startTs) {
                send_json(400, ['error' => 'Endzeit muss nach der Startzeit liegen.']);
            }
        } else {
            $durationMin = max(15, min(300, (int) ($body['duration_min'] ?? 60)));
            $endTs = $startTs + ($durationMin * 60);
        }

        $res = SupabaseClient::request('POST', '/rest/v1/class_sessions', [
            'class_type_id' => $classTypeId,
            'coach_id' => $ctx['user']['id'],
            'starts_at' => gmdate('Y-m-d\TH:i:s\Z', $startTs),
            'ends_at' => gmdate('Y-m-d\TH:i:s\Z', $endTs),
            'capacity' => $capacity,
            'location' => $location,
            'mat' => $mat,
            'cancelled' => false,
        ], ['Prefer' => 'return=representation']);

        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            $msg = is_array($res['data']) ? (string) ($res['data']['message'] ?? 'Session konnte nicht erstellt werden.') : 'Session konnte nicht erstellt werden.';
            send_json(500, ['error' => $msg]);
        }

        send_json(201, $res['data'][0]);
    }

    // Staff: cancel or restore a training session (single, future, or whole series)
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)/cancel$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('training.cancel');
        $sessionId = $m[1];
        $body = read_json_body();
        $scope = trim((string) ($body['scope'] ?? 'single'));

        $curRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId) . '&select=id,starts_at,cancelled,recurring_group_id&limit=1'
        );
        $cur = ($curRes['ok'] && is_array($curRes['data']) && !empty($curRes['data'][0])) ? $curRes['data'][0] : null;
        if ($cur === null) {
            send_json(404, ['error' => 'Session nicht gefunden.']);
        }

        $nextCancelled = array_key_exists('cancelled', $body)
            ? (bool) $body['cancelled']
            : empty($cur['cancelled']);

        $groupId = (string) ($cur['recurring_group_id'] ?? '');
        if ($groupId !== '' && in_array($scope, ['future', 'series'], true)) {
            $filter = '/rest/v1/class_sessions?recurring_group_id=eq.' . rawurlencode($groupId);
            if ($scope === 'future' && !empty($cur['starts_at'])) {
                $filter .= '&starts_at=gte.' . rawurlencode((string) $cur['starts_at']);
            }
            $patchRes = SupabaseClient::request(
                'PATCH',
                $filter,
                ['cancelled' => $nextCancelled],
                ['Prefer' => 'return=representation']
            );
            if (!$patchRes['ok'] || !is_array($patchRes['data'])) {
                send_json(500, ['error' => 'Serie konnte nicht aktualisiert werden.']);
            }
            send_json(200, [
                'ok' => true,
                'cancelled' => $nextCancelled,
                'updatedCount' => count($patchRes['data']),
            ]);
        }

        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId),
            ['cancelled' => $nextCancelled],
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok'] || !is_array($patchRes['data']) || empty($patchRes['data'][0])) {
            send_json(500, ['error' => 'Session-Status konnte nicht aktualisiert werden.']);
        }
        send_json(200, [
            'ok' => true,
            'cancelled' => $nextCancelled,
            'updatedCount' => 1,
            'session' => $patchRes['data'][0],
        ]);
    }

    // Staff: edit a training session or series (time, date, duration, group, mat)
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'PATCH') {
        require_permission('training.update');
        $sessionId = $m[1];
        $body = read_json_body();
        $scope = trim((string) ($body['scope'] ?? 'single'));

        $curRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId) . '&select=id,starts_at,ends_at,class_type_id,mat,cancelled,recurring_group_id&limit=1'
        );
        $cur = ($curRes['ok'] && is_array($curRes['data']) && !empty($curRes['data'][0])) ? $curRes['data'][0] : null;
        if ($cur === null) {
            send_json(404, ['error' => 'Session nicht gefunden.']);
        }

        $classTypeId = array_key_exists('class_type_id', $body)
            ? trim((string) $body['class_type_id'])
            : (string) ($cur['class_type_id'] ?? '');
        if ($classTypeId === '') {
            send_json(400, ['error' => 'Gruppe fehlt.']);
        }
        $mat = array_key_exists('mat', $body)
            ? tbt_clean_short_text(isset($body['mat']) ? (string) $body['mat'] : null, 60)
            : ($cur['mat'] ?? null);
        $durationMin = max(15, min(300, (int) ($body['duration_min'] ?? 60)));

        $groupId = (string) ($cur['recurring_group_id'] ?? '');
        if ($groupId !== '' && in_array($scope, ['future', 'series'], true)) {
            $startTimeRaw = trim((string) ($body['start_time'] ?? ''));
            if ($startTimeRaw !== '' && !preg_match('/^\d{2}:\d{2}$/', $startTimeRaw)) {
                send_json(400, ['error' => 'Ungültige Startzeit (HH:MM).']);
            }
            $filter = '/rest/v1/class_sessions?recurring_group_id=eq.' . rawurlencode($groupId);
            if ($scope === 'future' && !empty($cur['starts_at'])) {
                $filter .= '&starts_at=gte.' . rawurlencode((string) $cur['starts_at']);
            }
            $listRes = SupabaseClient::request('GET', $filter . '&select=id,starts_at,ends_at');
            $rows = ($listRes['ok'] && is_array($listRes['data'])) ? $listRes['data'] : [];
            $tz = new DateTimeZone('Europe/Vienna');
            $utcTz = new DateTimeZone('UTC');
            $updated = 0;
            foreach ($rows as $row) {
                $rid = (string) ($row['id'] ?? '');
                $rStartRaw = (string) ($row['starts_at'] ?? '');
                if ($rid === '' || $rStartRaw === '') {
                    continue;
                }
                $startDt = (new DateTimeImmutable($rStartRaw))->setTimezone($tz);
                if ($startTimeRaw !== '') {
                    $dateStr = $startDt->format('Y-m-d');
                    $startDt = new DateTimeImmutable("{$dateStr} {$startTimeRaw}:00", $tz);
                }
                $endDt = $startDt->modify("+{$durationMin} minutes");
                $pRes = SupabaseClient::request(
                    'PATCH',
                    '/rest/v1/class_sessions?id=eq.' . rawurlencode($rid),
                    [
                        'class_type_id' => $classTypeId,
                        'starts_at' => $startDt->setTimezone($utcTz)->format('Y-m-d\TH:i:s\Z'),
                        'ends_at' => $endDt->setTimezone($utcTz)->format('Y-m-d\TH:i:s\Z'),
                        'mat' => $mat,
                    ]
                );
                if ($pRes['ok']) {
                    $updated++;
                }
            }
            send_json(200, ['ok' => true, 'updatedCount' => $updated]);
        }

        $startsAtRaw = trim((string) ($body['starts_at'] ?? (string) ($cur['starts_at'] ?? '')));
        $startTs = strtotime($startsAtRaw);
        if ($startTs === false) {
            send_json(400, ['error' => 'Ungültige Startzeit.']);
        }
        $endTs = $startTs + ($durationMin * 60);

        $patchData = [
            'class_type_id' => $classTypeId,
            'starts_at' => gmdate('Y-m-d\TH:i:s\Z', $startTs),
            'ends_at' => gmdate('Y-m-d\TH:i:s\Z', $endTs),
            'mat' => $mat,
        ];
        if (array_key_exists('cancelled', $body)) {
            $patchData['cancelled'] = (bool) $body['cancelled'];
        }

        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId),
            $patchData,
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok'] || !is_array($patchRes['data']) || empty($patchRes['data'][0])) {
            send_json(500, ['error' => 'Session konnte nicht gespeichert werden.']);
        }
        send_json(200, ['ok' => true, 'updatedCount' => 1, 'session' => $patchRes['data'][0]]);
    }

    // Staff: delete a single unattended session (or future/all unattended sessions in same recurring series)
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'DELETE') {
        require_permission('training.cancel');
        $sessionId = $m[1];
        $scope = trim((string) ($_GET['scope'] ?? 'single'));

        $curRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId) . '&select=id,starts_at,recurring_group_id&limit=1'
        );
        $cur = ($curRes['ok'] && is_array($curRes['data']) && !empty($curRes['data'][0])) ? $curRes['data'][0] : null;
        if ($cur === null) {
            send_json(404, ['error' => 'Session nicht gefunden.']);
        }

        $groupId = (string) ($cur['recurring_group_id'] ?? '');
        if ($groupId !== '' && in_array($scope, ['future', 'series'], true)) {
            $filter = '/rest/v1/class_sessions?recurring_group_id=eq.' . rawurlencode($groupId);
            if ($scope === 'future' && !empty($cur['starts_at'])) {
                $filter .= '&starts_at=gte.' . rawurlencode((string) $cur['starts_at']);
            }
            $listRes = SupabaseClient::request('GET', $filter . '&select=id');
            $seriesRows = ($listRes['ok'] && is_array($listRes['data'])) ? $listRes['data'] : [];
            $candidateIds = array_values(array_filter(array_map(static fn(array $r): string => (string) ($r['id'] ?? ''), $seriesRows)));
            if (empty($candidateIds)) {
                send_json(200, ['ok' => true, 'deletedCount' => 0, 'skippedAttended' => 0]);
            }
            $inList = implode(',', array_map('rawurlencode', $candidateIds));
            $attRes = SupabaseClient::request(
                'GET',
                '/rest/v1/attendances?session_id=in.(' . $inList . ')&select=session_id'
            );
            $hasAtt = [];
            if ($attRes['ok'] && is_array($attRes['data'])) {
                foreach ($attRes['data'] as $ar) {
                    $hasAtt[(string) ($ar['session_id'] ?? '')] = true;
                }
            }
            $deletableIds = array_values(array_filter($candidateIds, static fn(string $id): bool => !isset($hasAtt[$id])));
            $skippedAttended = count($candidateIds) - count($deletableIds);
            if (!empty($deletableIds)) {
                $delIn = implode(',', array_map('rawurlencode', $deletableIds));
                $delRes = SupabaseClient::request('DELETE', '/rest/v1/class_sessions?id=in.(' . $delIn . ')');
                if (!$delRes['ok']) {
                    send_json(500, ['error' => 'Serie konnte nicht gelöscht werden.']);
                }
            }
            send_json(200, [
                'ok' => true,
                'deletedCount' => count($deletableIds),
                'skippedAttended' => $skippedAttended,
            ]);
        }

        $attCheck = SupabaseClient::request(
            'GET',
            '/rest/v1/attendances?session_id=eq.' . rawurlencode($sessionId) . '&select=id&limit=1'
        );
        if ($attCheck['ok'] && is_array($attCheck['data']) && !empty($attCheck['data'])) {
            send_json(409, ['error' => 'Session hat bereits Anwesenheiten und kann nur abgesagt (nicht gelöscht) werden.']);
        }
        $delRes = SupabaseClient::request('DELETE', '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId));
        if (!$delRes['ok']) {
            send_json(500, ['error' => 'Session konnte nicht gelöscht werden.']);
        }
        send_json(200, ['ok' => true, 'deletedCount' => 1]);
    }

    // Staff: list all checked-in participants for a specific session (with confirmation status, checkout, notes & points)
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)/attendees$#', $pathname, $m) === 1 && $method === 'GET') {
        require_permission('attendance.read');
        tbt_run_auto_checkout();
        $nowTs = time();
        $sessionId = $m[1];
        $gym = SupabaseClient::getTbtGym();

        $sRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId) .
            '&select=id,starts_at,ends_at,cancelled,recurring_group_id,location,mat,capacity,class_types(name,gym_id)&limit=1'
        );
        $session = ($sRes['ok'] && is_array($sRes['data']) && !empty($sRes['data'][0])) ? $sRes['data'][0] : null;
        if ($session === null || ($gym !== null && ($session['class_types']['gym_id'] ?? null) !== $gym['id'])) {
            send_json(404, ['error' => 'Session nicht gefunden.']);
        }

        $sessionEndsAt = isset($session['ends_at']) ? (string) $session['ends_at'] : null;
        $sessionEndTs = $sessionEndsAt ? (strtotime($sessionEndsAt) ?: 0) : 0;
        $sessionIsEnded = $sessionEndTs > 0 && $nowTs >= $sessionEndTs;

        $attRes = SupabaseClient::request(
            'GET',
            '/rest/v1/attendances?session_id=eq.' . rawurlencode($sessionId) .
            '&select=id,profile_id,checked_in_at,checked_in_by,checked_out_at,checkout_reason,status,status_reason,confirmed_at,performance_points,performance_note,evaluated_by,evaluated_at&order=checked_in_at.asc'
        );
        if (!$attRes['ok']) {
            send_json(500, ['error' => 'Teilnehmer konnten nicht geladen werden.']);
        }
        $rows = is_array($attRes['data']) ? $attRes['data'] : [];

        $noteRes = SupabaseClient::request(
            'GET',
            '/rest/v1/session_notes?session_id=eq.' . rawurlencode($sessionId) .
            '&select=id,plan,reflection,author_id,updated_at&order=updated_at.desc&limit=1'
        );
        $sessionNote = ($noteRes['ok'] && is_array($noteRes['data']) && !empty($noteRes['data'][0]))
            ? $noteRes['data'][0]
            : null;

        $profileIds = array_values(array_unique(array_filter(array_map(
            static fn(array $r): string => (string) ($r['profile_id'] ?? ''),
            $rows
        ))));

        $profileMap = [];
        if (!empty($profileIds)) {
            $inList = implode(',', array_map('rawurlencode', $profileIds));
            $pRes = SupabaseClient::request(
                'GET',
                '/rest/v1/profiles?id=in.(' . $inList . ')&select=id,full_name,phone,role'
            );
            if ($pRes['ok'] && is_array($pRes['data'])) {
                foreach ($pRes['data'] as $p) {
                    $profileMap[(string) $p['id']] = $p;
                }
            }
        }

        $plusCount = 0;
        $minusCount = 0;
        $netPoints = 0;
        $confirmedCount = 0;
        $pendingCount = 0;
        $rejectedCount = 0;
        $currentlyCheckedIn = 0;
        $attendees = array_map(static function (array $r) use (
            $profileMap,
            $sessionEndsAt,
            $nowTs,
            &$plusCount,
            &$minusCount,
            &$netPoints,
            &$confirmedCount,
            &$pendingCount,
            &$rejectedCount,
            &$currentlyCheckedIn
        ): array {
            $pid = (string) ($r['profile_id'] ?? '');
            $prof = $profileMap[$pid] ?? [];
            $status = (string) ($r['status'] ?? 'confirmed');
            if ($status === 'pending') {
                $pendingCount++;
            } elseif ($status === 'rejected') {
                $rejectedCount++;
            } else {
                $confirmedCount++;
            }

            $co = tbt_compute_attendance_checkout($r, $sessionEndsAt, $nowTs);
            if ($co['is_checked_in']) {
                $currentlyCheckedIn++;
            }

            $pts = (int) ($r['performance_points'] ?? 0);
            if ($status !== 'rejected') {
                if ($pts > 0) {
                    $plusCount++;
                } elseif ($pts < 0) {
                    $minusCount++;
                }
                $netPoints += $pts;
            }
            return [
                'id' => (string) ($r['id'] ?? ''),
                'profile_id' => $pid,
                'full_name' => (string) ($prof['full_name'] ?? 'Mitglied'),
                'phone' => $prof['phone'] ?? null,
                'role' => (string) ($prof['role'] ?? 'member'),
                'checked_in_at' => $r['checked_in_at'] ?? null,
                'checked_out_at' => $co['checked_out_at'],
                'checkout_reason' => $co['checkout_reason'],
                'is_checked_in' => $co['is_checked_in'],
                'status' => $status,
                'status_reason' => $r['status_reason'] ?? null,
                'confirmed_at' => $r['confirmed_at'] ?? null,
                'performance_points' => $pts,
                'performance_note' => $r['performance_note'] ?? null,
                'evaluated_at' => $r['evaluated_at'] ?? null,
            ];
        }, $rows);

        send_json(200, [
            'session' => [
                'id' => (string) $session['id'],
                'name' => (string) ($session['class_types']['name'] ?? 'Training'),
                'starts_at' => $session['starts_at'] ?? null,
                'ends_at' => $sessionEndsAt,
                'cancelled' => !empty($session['cancelled']),
                'recurring_group_id' => $session['recurring_group_id'] ?? null,
                'is_ended' => $sessionIsEnded,
                'location' => $session['location'] ?? null,
                'mat' => $session['mat'] ?? null,
                'capacity' => $session['capacity'] ?? 30,
            ],
            'sessionNote' => $sessionNote,
            'summary' => [
                'totalCheckedIn' => $confirmedCount + $pendingCount,
                'currentlyCheckedIn' => $currentlyCheckedIn,
                'confirmedCount' => $confirmedCount,
                'pendingCount' => $pendingCount,
                'rejectedCount' => $rejectedCount,
                'plusCount' => $plusCount,
                'minusCount' => $minusCount,
                'netPoints' => $netPoints,
            ],
            'attendees' => $attendees,
        ]);
    }

    // Staff: save session training focus / reflection note
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)/note$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('training.update');
        $sessionId = $m[1];
        $body = read_json_body();
        $plan = array_key_exists('plan', $body)
            ? tbt_clean_short_text($body['plan'] === null ? '' : (string) $body['plan'], 2000)
            : null;
        $reflection = array_key_exists('reflection', $body)
            ? tbt_clean_short_text($body['reflection'] === null ? '' : (string) $body['reflection'], 2000)
            : null;

        $res = SupabaseClient::request(
            'POST',
            '/rest/v1/session_notes?on_conflict=session_id,author_id',
            [
                'session_id' => $sessionId,
                'author_id' => $ctx['user']['id'],
                'plan' => $plan,
                'reflection' => $reflection,
                'updated_at' => gmdate('Y-m-d\TH:i:s\Z'),
            ],
            ['Prefer' => 'resolution=merge-duplicates,return=representation']
        );
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            $msg = is_array($res['data']) ? (string) ($res['data']['message'] ?? 'Notiz konnte nicht gespeichert werden.') : 'Notiz konnte nicht gespeichert werden.';
            send_json(500, ['error' => $msg]);
        }
        send_json(200, ['ok' => true, 'sessionNote' => $res['data'][0]]);
    }

    // Staff: confirm all pending check-ins for a session
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)/confirm-all$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('attendance.correct');
        $sessionId = $m[1];
        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/attendances?session_id=eq.' . rawurlencode($sessionId) . '&status=eq.pending',
            [
                'status' => 'confirmed',
                'status_reason' => null,
                'confirmed_by' => $ctx['user']['id'],
                'confirmed_at' => gmdate('Y-m-d\TH:i:s\Z'),
            ],
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok']) {
            send_json(500, ['error' => 'Bestätigung fehlgeschlagen.']);
        }
        $rows = is_array($patchRes['data']) ? $patchRes['data'] : [];
        send_json(200, ['ok' => true, 'confirmedCount' => count($rows)]);
    }

    // Staff: save customizable mat / training area list in gym_settings.mats
    if ($pathname === '/api/admin/mats' && $method === 'POST') {
        require_permission('training.update');
        $body = read_json_body();
        if (!isset($body['mats']) || !is_array($body['mats'])) {
            send_json(400, ['error' => 'mats-Liste fehlt.']);
        }
        $clean = tbt_sanitize_mats_list($body['mats']);
        $gymId = tbt_resolve_gym_id();
        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=gym_id,mats',
            ['mats' => $clean, 'updated_at' => gmdate('c')],
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok']) {
            $msg = is_array($patchRes['data']) ? (string) ($patchRes['data']['message'] ?? 'Matten konnten nicht gespeichert werden.') : 'Matten konnten nicht gespeichert werden.';
            send_json(500, ['error' => $msg]);
        }
        send_json(200, ['ok' => true, 'mats' => $clean]);
    }

    // Settings · Modules: which public sections of the club site are switched on
    if ($pathname === '/api/admin/modules' && $method === 'GET') {
        require_permission('settings.manage');
        send_json(200, ['ok' => true, 'modules' => tbt_get_all_modules()]);
    }

    if ($pathname === '/api/admin/modules' && $method === 'POST') {
        require_permission('settings.manage');
        $body = read_json_body();
        $moduleKeys = tbt_all_module_keys();
        $changes = [];
        foreach ($moduleKeys as $publicKey => $columnKey) {
            if (!array_key_exists($publicKey, $body)) {
                continue;
            }
            $parsed = filter_var($body[$publicKey], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed === null) {
                send_json(400, ['error' => 'Ungültiger Wert für das Modul.']);
            }
            $changes[$columnKey] = $parsed;
        }
        if ($changes === []) {
            send_json(400, ['error' => 'Modul fehlt.']);
        }
        $gymId = tbt_resolve_gym_id();
        $curRes = SupabaseClient::request(
            'GET',
            '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=data&limit=1'
        );
        if (!$curRes['ok']) {
            send_json(500, ['error' => 'Einstellungen konnten nicht gelesen werden.']);
        }
        $data = (is_array($curRes['data']) && isset($curRes['data'][0]['data']) && is_array($curRes['data'][0]['data']))
            ? $curRes['data'][0]['data']
            : [];
        // Keep every other switch in this JSON bag untouched.
        foreach ($changes as $columnKey => $value) {
            $data[$columnKey] = $value;
        }
        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=gym_id,data',
            ['data' => $data, 'updated_at' => gmdate('c')],
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok']) {
            send_json(500, ['error' => 'Modul konnte nicht gespeichert werden.']);
        }
        $result = [];
        foreach ($moduleKeys as $publicKey => $columnKey) {
            $raw = $data[$columnKey] ?? null;
            $result[$publicKey] = $raw === null
                ? true
                : (filter_var($raw, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? true);
        }
        send_json(200, ['ok' => true, 'modules' => $result]);
    }


    // Settings Â· Club-Daten & Kontakt
    if ($pathname === '/api/admin/club-settings' && $method === 'GET') {
        require_permission('settings.manage');
        send_json(200, [
            'ok' => true,
            'settings' => tbt_get_club_settings(null, true),
            'defaults' => tbt_default_club_settings(),
        ]);
    }

    if ($pathname === '/api/admin/club-settings' && $method === 'POST') {
        require_permission('settings.manage');
        $body = read_json_body();
        $sanitized = tbt_sanitize_club_settings($body);
        if (!tbt_save_club_settings($sanitized)) {
            send_json(500, ['error' => 'Club-Daten konnten nicht gespeichert werden.']);
        }
        send_json(200, [
            'ok' => true,
            'settings' => tbt_get_club_settings(null, true),
        ]);
    }

    // Settings Â· Preise & Tarife + EinschreibegebÃ¼hr
    if ($pathname === '/api/admin/pricing' && $method === 'GET') {
        require_permission('settings.manage');
        $cs = tbt_get_club_settings(null, true);
        send_json(200, [
            'ok' => true,
            'plans' => tbt_get_pricing_plans(null, true),
            'enrollment_fee' => (float) ($cs['enrollment_fee'] ?? 0.0),
            'pricing_info' => (string) ($cs['pricing_info'] ?? ''),
        ]);
    }

    if ($pathname === '/api/admin/pricing' && $method === 'POST') {
        require_permission('settings.manage');
        $body = read_json_body();
        $plans = isset($body['plans']) && is_array($body['plans']) ? $body['plans'] : [];
        $deleteIds = isset($body['delete_ids']) && is_array($body['delete_ids']) ? $body['delete_ids'] : [];
        $enrollmentFee = array_key_exists('enrollment_fee', $body) && is_numeric($body['enrollment_fee'])
            ? (float) $body['enrollment_fee']
            : null;
        $pricingInfo = array_key_exists('pricing_info', $body) ? (string) ($body['pricing_info'] ?? '') : null;
        $result = tbt_save_pricing_plans($plans, $enrollmentFee, $pricingInfo, $deleteIds);
        if (empty($result['ok'])) {
            send_json(400, ['error' => (string) ($result['error'] ?? 'Preise konnten nicht gespeichert werden.')]);
        }
        send_json(200, $result);
    }

    // Staff: update mat assignment on an existing session
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)/mat$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('training.update');
        $sessionId = $m[1];
        $body = read_json_body();
        $mat = tbt_clean_short_text(isset($body['mat']) ? (string) $body['mat'] : null, 60);
        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId),
            ['mat' => $mat],
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok'] || !is_array($patchRes['data']) || empty($patchRes['data'][0])) {
            send_json(500, ['error' => 'Matte konnte nicht gespeichert werden.']);
        }
        send_json(200, ['ok' => true, 'session' => $patchRes['data'][0]]);
    }

    // Staff: manually check in a member to a session (or restore a rejected/checked-out check-in)
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)/checkin$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('attendance.create');
        $sessionId = $m[1];
        $body = read_json_body();
        $profileId = trim((string) ($body['profile_id'] ?? ''));
        if ($profileId === '') {
            send_json(400, ['error' => 'profile_id fehlt.']);
        }

        $sRes = SupabaseClient::request(
            'GET',
            '/rest/v1/class_sessions?id=eq.' . rawurlencode($sessionId) . '&select=id,starts_at,ends_at,cancelled&limit=1'
        );
        $sess = ($sRes['ok'] && is_array($sRes['data']) && !empty($sRes['data'][0])) ? $sRes['data'][0] : null;
        if ($sess === null) {
            send_json(404, ['error' => 'Session nicht gefunden.']);
        }
        if (!empty($sess['cancelled'])) {
            send_json(400, ['error' => 'Diese Session ist abgesagt. Bitte zuerst wieder aktivieren.']);
        }
        $endTs = !empty($sess['ends_at']) ? (strtotime((string) $sess['ends_at']) ?: 0) : 0;
        $isEnded = $endTs > 0 && time() >= $endTs;

        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $checkedOutAt = $isEnded ? (string) $sess['ends_at'] : null;
        $checkoutReason = $isEnded ? 'auto' : null;

        $insRes = SupabaseClient::request('POST', '/rest/v1/attendances', [
            'profile_id' => $profileId,
            'session_id' => $sessionId,
            'checked_in_by' => $ctx['user']['id'],
            'checked_out_at' => $checkedOutAt,
            'checkout_reason' => $checkoutReason,
            'status' => 'confirmed',
            'status_reason' => null,
            'confirmed_by' => $ctx['user']['id'],
            'confirmed_at' => $nowIso,
        ], ['Prefer' => 'return=representation']);

        if (!$insRes['ok']) {
            $code = is_array($insRes['data']) ? (string) ($insRes['data']['code'] ?? '') : '';
            if ($code === '23505') {
                $patchPayload = [
                    'status' => 'confirmed',
                    'status_reason' => null,
                    'confirmed_by' => $ctx['user']['id'],
                    'confirmed_at' => $nowIso,
                    'checked_out_at' => $checkedOutAt,
                    'checkout_reason' => $checkoutReason,
                ];
                if (!$isEnded) {
                    $patchPayload['checked_in_at'] = $nowIso;
                    $patchPayload['checked_in_by'] = $ctx['user']['id'];
                }
                $patchRes = SupabaseClient::request(
                    'PATCH',
                    '/rest/v1/attendances?session_id=eq.' . rawurlencode($sessionId) . '&profile_id=eq.' . rawurlencode($profileId),
                    $patchPayload,
                    ['Prefer' => 'return=representation']
                );
                send_json(200, [
                    'ok' => true,
                    'already' => true,
                    'attendance' => ($patchRes['ok'] && is_array($patchRes['data'])) ? ($patchRes['data'][0] ?? null) : null,
                ]);
            }
            $msg = is_array($insRes['data']) ? (string) ($insRes['data']['message'] ?? 'Check-In fehlgeschlagen.') : 'Check-In fehlgeschlagen.';
            send_json(500, ['error' => $msg]);
        }

        send_json(201, ['ok' => true, 'attendance' => is_array($insRes['data']) ? ($insRes['data'][0] ?? null) : null]);
    }

    // Staff: manually check out a single attendance record
    if (preg_match('#^/api/admin/attendances/([0-9a-fA-F-]+)/checkout$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('attendance.correct');
        $attendanceId = $m[1];
        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/attendances?id=eq.' . rawurlencode($attendanceId),
            [
                'checked_out_at' => $nowIso,
                'checkout_reason' => 'manual',
            ],
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok']) {
            $msg = is_array($patchRes['data']) ? (string) ($patchRes['data']['message'] ?? 'Check-Out fehlgeschlagen.') : 'Check-Out fehlgeschlagen.';
            send_json(500, ['error' => $msg]);
        }
        $rows = is_array($patchRes['data']) ? $patchRes['data'] : [];
        if (empty($rows[0])) {
            send_json(404, ['error' => 'Anwesenheit nicht gefunden.']);
        }
        send_json(200, ['ok' => true, 'attendance' => $rows[0]]);
    }

    // Staff: manually check out all currently checked-in participants for a session
    if (preg_match('#^/api/admin/sessions/([0-9a-fA-F-]+)/checkout-all$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('attendance.correct');
        $sessionId = $m[1];
        $nowIso = gmdate('Y-m-d\TH:i:s\Z');
        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/attendances?session_id=eq.' . rawurlencode($sessionId) . '&checked_out_at=is.null&status=neq.rejected',
            [
                'checked_out_at' => $nowIso,
                'checkout_reason' => 'manual',
            ],
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok']) {
            send_json(500, ['error' => 'Check-Out fehlgeschlagen.']);
        }
        $rows = is_array($patchRes['data']) ? $patchRes['data'] : [];
        send_json(200, ['ok' => true, 'checkedOutCount' => count($rows)]);
    }

    // Staff: confirm or reject an attendance check-in (✓ / ✕)
    if (preg_match('#^/api/admin/attendances/([0-9a-fA-F-]+)/status$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('attendance.correct');
        $attendanceId = $m[1];
        $body = read_json_body();
        $status = trim((string) ($body['status'] ?? ''));
        if (!in_array($status, ['pending', 'confirmed', 'rejected'], true)) {
            send_json(400, ['error' => 'Ungültiger Status (erlaubt: pending, confirmed, rejected).']);
        }

        $patch = [
            'status' => $status,
            'confirmed_by' => $ctx['user']['id'],
            'confirmed_at' => gmdate('Y-m-d\TH:i:s\Z'),
        ];
        if ($status === 'confirmed') {
            $patch['status_reason'] = null;
        }

        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/attendances?id=eq.' . rawurlencode($attendanceId),
            $patch,
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok']) {
            $msg = is_array($patchRes['data']) ? (string) ($patchRes['data']['message'] ?? 'Status konnte nicht aktualisiert werden.') : 'Status konnte nicht aktualisiert werden.';
            send_json(500, ['error' => $msg]);
        }
        $rows = is_array($patchRes['data']) ? $patchRes['data'] : [];
        if (empty($rows[0])) {
            send_json(404, ['error' => 'Anwesenheit nicht gefunden.']);
        }
        send_json(200, ['ok' => true, 'attendance' => $rows[0]]);
    }

    // Staff: adjust performance points (+1 / -1) and optional note on an attendance record
    if (preg_match('#^/api/admin/attendances/([0-9a-fA-F-]+)/points$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('attendance.correct');
        $attendanceId = $m[1];
        $body = read_json_body();
        $delta = isset($body['delta']) ? (int) $body['delta'] : 0;
        if ($delta < -10 || $delta > 10) {
            send_json(400, ['error' => 'Ungültige Punktänderung (erlaubt: -10 bis +10).']);
        }

        $rpcBody = [
            'p_attendance_id' => $attendanceId,
            'p_delta' => $delta,
            'p_actor_id' => $ctx['user']['id'],
        ];
        if (array_key_exists('note', $body)) {
            $rawNote = $body['note'] === null ? '' : trim((string) $body['note']);
            $rpcBody['p_note'] = function_exists('mb_substr') ? mb_substr($rawNote, 0, 300) : substr($rawNote, 0, 300);
        }

        $rpcRes = SupabaseClient::request('POST', '/rest/v1/rpc/adjust_attendance_points', $rpcBody);
        if (!$rpcRes['ok']) {
            $msg = is_array($rpcRes['data']) ? (string) ($rpcRes['data']['message'] ?? 'Punkte konnten nicht gespeichert werden.') : 'Punkte konnten nicht gespeichert werden.';
            send_json(500, ['error' => $msg]);
        }
        $rows = is_array($rpcRes['data']) ? $rpcRes['data'] : [];
        if (empty($rows[0])) {
            send_json(404, ['error' => 'Anwesenheit nicht gefunden.']);
        }

        send_json(200, ['ok' => true, 'attendance' => $rows[0]]);
    }

    // ── Public Blog Endpoints ───────────────────────────────────────────────
    if ($pathname === '/api/blog' && $method === 'GET') {
        $category = trim((string) ($_GET['category'] ?? ''));
        $limit = isset($_GET['limit']) ? max(1, min(50, (int) $_GET['limit'])) : 50;
        $query = '/rest/v1/blog_posts?published=eq.true'
            . '&select=id,slug,title,excerpt,category,tags,cover_image_url,reading_time_min,featured,published_at,created_at'
            . '&order=featured.desc,published_at.desc.nullslast,created_at.desc'
            . '&limit=' . $limit;
        if ($category !== '' && $category !== 'Alle') {
            $query .= '&category=eq.' . rawurlencode($category);
        }
        $res = SupabaseClient::request('GET', $query);
        if (!$res['ok']) {
            send_json(500, ['error' => 'Blog-Artikel konnten nicht geladen werden.']);
        }
        send_json(200, ['posts' => is_array($res['data']) ? $res['data'] : []]);
    }

    if (preg_match('#^/api/blog/([a-zA-Z0-9_-]+)$#', $pathname, $m) === 1 && $method === 'GET') {
        $slug = $m[1];
        $res = SupabaseClient::request(
            'GET',
            '/rest/v1/blog_posts?slug=eq.' . rawurlencode($slug) . '&published=eq.true&select=*&limit=1'
        );
        if (!$res['ok']) {
            send_json(500, ['error' => 'Artikel konnte nicht geladen werden.']);
        }
        $post = (is_array($res['data']) && !empty($res['data'][0])) ? $res['data'][0] : null;
        if ($post === null) {
            send_json(404, ['error' => 'Artikel nicht gefunden.']);
        }
        $relRes = SupabaseClient::request(
            'GET',
            '/rest/v1/blog_posts?published=eq.true&slug=neq.' . rawurlencode($slug)
            . '&select=id,slug,title,excerpt,category,cover_image_url,reading_time_min,published_at,created_at'
            . '&order=published_at.desc.nullslast,created_at.desc&limit=3'
        );
        send_json(200, [
            'post' => $post,
            'related' => ($relRes['ok'] && is_array($relRes['data'])) ? $relRes['data'] : [],
        ]);
    }

    // ── Staff Blog Admin Endpoints ──────────────────────────────────────────
    if ($pathname === '/api/admin/blog' && $method === 'GET') {
        require_permission('communication.create');
        $res = SupabaseClient::request(
            'GET',
            '/rest/v1/blog_posts?select=id,slug,title,excerpt,body,category,tags,cover_image_url,reading_time_min,featured,published,published_at,created_at'
            . '&order=created_at.desc'
        );
        if (!$res['ok']) {
            send_json(500, ['error' => 'Blog-Artikel konnten nicht geladen werden.']);
        }
        send_json(200, ['posts' => is_array($res['data']) ? $res['data'] : []]);
    }

    if ($pathname === '/api/admin/blog' && $method === 'POST') {
        require_permission('communication.create');
        $body = read_json_body();
        $title = trim((string) ($body['title'] ?? ''));
        $content = trim((string) ($body['body'] ?? ''));
        $excerpt = trim((string) ($body['excerpt'] ?? ''));
        $category = trim((string) ($body['category'] ?? 'Philosophie'));
        if ($title === '' || $content === '') {
            send_json(400, ['error' => 'Titel und Artikeltext sind erforderlich.']);
        }
        if ($excerpt === '') {
            $plain = trim((string) preg_replace('/\s+/', ' ', preg_replace('/[#>*_`]+/', '', $content) ?? ''));
            $excerpt = function_exists('mb_substr') ? mb_substr($plain, 0, 180) : substr($plain, 0, 180);
            if (strlen($plain) > 180) {
                $excerpt .= '...';
            }
        }
        $rawSlug = trim((string) ($body['slug'] ?? ''));
        $slug = tbt_unique_blog_slug($rawSlug !== '' ? $rawSlug : $title);
        $published = !empty($body['published']);
        $featured = !empty($body['featured']);
        $readingTime = isset($body['reading_time_min']) && (int) $body['reading_time_min'] > 0
            ? (int) $body['reading_time_min']
            : tbt_estimate_reading_time($content);
        $gymId = tbt_resolve_gym_id();

        if ($featured) {
            SupabaseClient::request('PATCH', '/rest/v1/blog_posts?featured=eq.true', ['featured' => false]);
        }

        $payload = [
            'gym_id' => $gymId,
            'slug' => $slug,
            'title' => $title,
            'excerpt' => $excerpt,
            'body' => $content,
            'category' => $category !== '' ? $category : 'Philosophie',
            'tags' => tbt_parse_tags($body['tags'] ?? []),
            'cover_image_url' => tbt_clean_cover_url(isset($body['cover_image_url']) ? (string) $body['cover_image_url'] : null),
            'reading_time_min' => $readingTime,
            'featured' => $featured,
            'published' => $published,
            'published_at' => $published ? gmdate('c') : null,
        ];

        $insRes = SupabaseClient::request('POST', '/rest/v1/blog_posts', $payload, ['Prefer' => 'return=representation']);
        if (!$insRes['ok']) {
            $msg = is_array($insRes['data']) ? (string) ($insRes['data']['message'] ?? 'Artikel konnte nicht erstellt werden.') : 'Artikel konnte nicht erstellt werden.';
            send_json(500, ['error' => $msg]);
        }
        send_json(201, ['ok' => true, 'post' => is_array($insRes['data']) ? ($insRes['data'][0] ?? null) : null]);
    }

    if (preg_match('#^/api/admin/blog/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'PATCH') {
        require_permission('communication.publish');
        $postId = $m[1];
        $existingRes = SupabaseClient::request('GET', '/rest/v1/blog_posts?id=eq.' . rawurlencode($postId) . '&limit=1');
        $existing = ($existingRes['ok'] && is_array($existingRes['data']) && !empty($existingRes['data'][0])) ? $existingRes['data'][0] : null;
        if ($existing === null) {
            send_json(404, ['error' => 'Artikel nicht gefunden.']);
        }

        $body = read_json_body();
        $patch = [];

        if (array_key_exists('title', $body)) {
            $t = trim((string) $body['title']);
            if ($t === '') {
                send_json(400, ['error' => 'Titel darf nicht leer sein.']);
            }
            $patch['title'] = $t;
        }
        if (array_key_exists('body', $body)) {
            $c = trim((string) $body['body']);
            if ($c === '') {
                send_json(400, ['error' => 'Artikeltext darf nicht leer sein.']);
            }
            $patch['body'] = $c;
            if (!array_key_exists('reading_time_min', $body)) {
                $patch['reading_time_min'] = tbt_estimate_reading_time($c);
            }
        }
        if (array_key_exists('excerpt', $body)) {
            $ex = trim((string) $body['excerpt']);
            if ($ex !== '') {
                $patch['excerpt'] = $ex;
            }
        }
        if (array_key_exists('slug', $body)) {
            $rawS = trim((string) $body['slug']);
            if ($rawS !== '') {
                $patch['slug'] = tbt_unique_blog_slug($rawS, $postId);
            }
        }
        if (array_key_exists('category', $body)) {
            $cat = trim((string) $body['category']);
            if ($cat !== '') {
                $patch['category'] = $cat;
            }
        }
        if (array_key_exists('tags', $body)) {
            $patch['tags'] = tbt_parse_tags($body['tags']);
        }
        if (array_key_exists('cover_image_url', $body)) {
            $patch['cover_image_url'] = tbt_clean_cover_url((string) $body['cover_image_url']);
        }
        if (array_key_exists('reading_time_min', $body) && (int) $body['reading_time_min'] > 0) {
            $patch['reading_time_min'] = (int) $body['reading_time_min'];
        }
        if (array_key_exists('featured', $body)) {
            $isFeat = !empty($body['featured']);
            if ($isFeat) {
                SupabaseClient::request('PATCH', '/rest/v1/blog_posts?featured=eq.true&id=neq.' . rawurlencode($postId), ['featured' => false]);
            }
            $patch['featured'] = $isFeat;
        }
        if (array_key_exists('published', $body)) {
            $isPub = !empty($body['published']);
            $patch['published'] = $isPub;
            if ($isPub && empty($existing['published_at'])) {
                $patch['published_at'] = gmdate('c');
            }
        }

        if (empty($patch)) {
            send_json(400, ['error' => 'Keine Änderungen übergeben.']);
        }

        $updRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/blog_posts?id=eq.' . rawurlencode($postId),
            $patch,
            ['Prefer' => 'return=representation']
        );
        if (!$updRes['ok']) {
            $msg = is_array($updRes['data']) ? (string) ($updRes['data']['message'] ?? 'Artikel konnte nicht aktualisiert werden.') : 'Artikel konnte nicht aktualisiert werden.';
            send_json(500, ['error' => $msg]);
        }
        send_json(200, ['ok' => true, 'post' => is_array($updRes['data']) ? ($updRes['data'][0] ?? null) : null]);
    }

    if (preg_match('#^/api/admin/blog/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'DELETE') {
        require_permission('communication.publish');
        $postId = $m[1];
        $delRes = SupabaseClient::request('DELETE', '/rest/v1/blog_posts?id=eq.' . rawurlencode($postId));
        if (!$delRes['ok']) {
            send_json(500, ['error' => 'Artikel konnte nicht gelöscht werden.']);
        }
        send_json(200, ['ok' => true]);
    }

    // Owner: read theme (fest auf Noir Dunkel) und Admin-Dock-Reihenfolge speichern
    // Read-only role/permission matrix preview for PERM-003 UI (settings.manage)
    if ($pathname === '/api/admin/permissions' && $method === 'GET') {
        $ctx = require_permission('settings.manage');
        send_json(200, [
            'ok' => true,
            'currentRoles' => tbt_profile_roles($ctx['profile']),
            'currentPermissions' => tbt_profile_permissions($ctx['profile']),
            'matrix' => tbt_role_permissions_map(),
        ]);
    }

    if ($pathname === '/api/admin/theme' && $method === 'GET') {
        require_permission('settings.manage');
        send_json(200, [
            'theme' => tbt_get_active_theme(),
            'presets' => array_values(tbt_theme_presets()),
        ]);
    }

    if ($pathname === '/api/admin/theme' && $method === 'POST') {
        require_permission('settings.manage');
        $body = read_json_body();
        $resolved = tbt_resolve_theme($body);
        if (!tbt_save_active_theme($resolved)) {
            send_json(500, ['error' => 'Theme konnte nicht in der Datenbank gespeichert werden.']);
        }
        send_json(200, [
            'ok' => true,
            'theme' => $resolved,
        ]);
    }

    if ($pathname === '/api/programs' && $method === 'GET') {
        send_json(200, ['programs' => tbt_programs_public(tbt_get_active_programs())]);
    }

    if ($pathname === '/api/admin/programs' && $method === 'GET') {
        require_permission('training.read');
        send_json(200, [
            'programs' => tbt_get_active_programs(),
            'defaults' => tbt_default_programs(),
        ]);
    }

    if ($pathname === '/api/admin/programs' && $method === 'POST') {
        require_permission('training.update');
        $body = read_json_body();
        $rawList = $body['programs'] ?? null;
        if (!is_array($rawList) || empty($rawList)) {
            send_json(400, ['error' => 'Mindestens ein Programm erforderlich.']);
        }
        $resolved = tbt_resolve_programs($rawList);
        if (!tbt_save_active_programs($resolved)) {
            send_json(500, ['error' => 'Programme konnten nicht in der Datenbank gespeichert werden.']);
        }
        send_json(200, ['ok' => true, 'programs' => $resolved]);
    }

    if ($pathname === '/api/admin/upload' && $method === 'POST') {
        require_permission('training.update');
        $body = read_json_body();
        $rawB64 = (string) ($body['dataBase64'] ?? '');
        if ($rawB64 === '') {
            send_json(400, ['error' => 'Keine Bilddaten erhalten.']);
        }
        if (preg_match('#^data:image/[a-zA-Z0-9.+-]+;base64,(.+)$#s', $rawB64, $m) === 1) {
            $rawB64 = $m[1];
        }
        if (strlen($rawB64) > 6_500_000) {
            send_json(413, ['error' => 'Bild ist zu groß (max. 4 MB).']);
        }
        $bytes = base64_decode(preg_replace('/\s+/', '', $rawB64) ?? '', true);
        if ($bytes === false || $bytes === '') {
            send_json(400, ['error' => 'Ungültige Bildkodierung.']);
        }
        if (strlen($bytes) > 4_194_304) {
            send_json(413, ['error' => 'Bild ist zu groß (max. 4 MB).']);
        }
        $info = @getimagesizefromstring($bytes);
        $imgType = is_array($info) ? (int) ($info[2] ?? 0) : 0;
        $extMap = [
            IMAGETYPE_JPEG => ['jpg', 'image/jpeg'],
            IMAGETYPE_PNG => ['png', 'image/png'],
            IMAGETYPE_WEBP => ['webp', 'image/webp'],
        ];
        if (!isset($extMap[$imgType])) {
            send_json(400, ['error' => 'Nur JPG, PNG oder WebP Bilder sind erlaubt.']);
        }
        [$ext, $mime] = $extMap[$imgType];
        $folderRaw = strtolower(trim((string) ($body['folder'] ?? 'programs')));
        $folder = in_array($folderRaw, ['programs', 'blog', 'trainers'], true) ? $folderRaw : 'programs';
        $objectPath = $folder . '/' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
        $upload = SupabaseClient::uploadObject('tbt-media', $objectPath, $bytes, $mime);
        if (!$upload['ok']) {
            send_json(500, ['error' => $upload['error']]);
        }
        send_json(200, ['ok' => true, 'url' => $upload['public_url']]);
    }

    if ($pathname === '/api/trainers' && $method === 'GET') {
        send_json(200, ['trainers' => tbt_get_active_trainers()]);
    }

    if ($pathname === '/api/admin/trainers' && $method === 'GET') {
        require_permission('training.read');
        send_json(200, [
            'trainers' => tbt_get_active_trainers(),
            'defaults' => tbt_default_trainers(),
        ]);
    }

    if ($pathname === '/api/admin/trainers' && $method === 'POST') {
        require_permission('training.update');
        $body = read_json_body();
        $rawList = $body['trainers'] ?? null;
        if (!is_array($rawList) || empty($rawList)) {
            send_json(400, ['error' => 'Mindestens ein Trainer-Profil erforderlich.']);
        }
        $resolved = tbt_resolve_trainers($rawList);
        if (!tbt_save_active_trainers($resolved)) {
            send_json(500, ['error' => 'Trainer-Profile konnten nicht in der Datenbank gespeichert werden.']);
        }
        send_json(200, ['ok' => true, 'trainers' => $resolved]);
    }

    // ── Tournament Module (Public, Member & Admin) ──────────────────────────

    // Public: list visible TBT tournaments
    if ($pathname === '/api/tournaments' && $method === 'GET') {
        $list = tbt_get_public_tournaments(30);
        send_json(200, ['tournaments' => $list]);
    }

    // Public: fetch the active/upcoming tournament live board in 1 request
    if ($pathname === '/api/tournaments/live' && $method === 'GET') {
        $list = tbt_get_public_tournaments(30);
        if (empty($list)) {
            send_json(200, ['tournament' => null, 'allTournaments' => []]);
        }
        $chosen = tbt_get_active_home_tournament($list) ?? $list[0];
        $board = tbt_build_tournament_board((string) $chosen['id'], false);
        if ($board === null) {
            send_json(200, ['tournament' => null, 'allTournaments' => $list]);
        }
        $board['allTournaments'] = $list;
        send_json(200, $board);
    }

    // Public: fetch a specific tournament live board by UUID or slug
    if (preg_match('#^/api/tournaments/([a-zA-Z0-9_-]+)$#', $pathname, $m) === 1 && $method === 'GET') {
        $board = tbt_build_tournament_board($m[1], false);
        if ($board === null) {
            send_json(404, ['error' => 'Turnier nicht gefunden.']);
        }
        send_json(200, $board);
    }

    // Public: QR self-registration application (submitted as status='pending' for admin approval)
    if (preg_match('#^/api/tournaments/([a-zA-Z0-9_-]+)/apply$#', $pathname, $m) === 1 && $method === 'POST') {
        tbt_rate_limit('tournament_apply', 15, 600);
        $tournament = tbt_find_tournament($m[1], true);
        if ($tournament === null) {
            send_json(404, ['error' => 'Turnier nicht gefunden.']);
        }
        if (in_array((string) ($tournament['status'] ?? ''), ['completed', 'cancelled'], true)) {
            send_json(400, ['error' => 'Anmeldung für dieses Turnier ist bereits geschlossen.']);
        }
        $tid = (string) $tournament['id'];
        $body = read_json_body();
        // Public endpoint: only scalar JSON values count as text; arrays/objects are treated as missing.
        $txt = static function (array $src, string $key, string $default = ''): string {
            $v = $src[$key] ?? $default;
            return is_scalar($v) ? (string) $v : $default;
        };

        $fullName = tbt_clean_short_text($txt($body, 'full_name'), 80);
        $contact = tbt_clean_short_text($txt($body, 'contact'), 120);
        if ($fullName === null || strlen($fullName) < 2) {
            send_json(400, ['error' => 'Bitte vollständigen Namen eingeben.']);
        }
        if ($contact === null || strlen($contact) < 4) {
            send_json(400, ['error' => 'Bitte Telefonnummer / WhatsApp oder Instagram angeben.']);
        }

        $rawDisc = $body['discipline'] ?? 'grappling';
        $disciplines = [];
        if ($rawDisc === 'both') {
            $disciplines = ['grappling', 'mma_sparring'];
        } elseif (is_array($rawDisc)) {
            foreach ($rawDisc as $dItem) {
                if (in_array((string) $dItem, ['grappling', 'mma_sparring'], true) && !in_array((string) $dItem, $disciplines, true)) {
                    $disciplines[] = (string) $dItem;
                }
            }
        } elseif (in_array((string) $rawDisc, ['grappling', 'mma_sparring'], true)) {
            $disciplines = [(string) $rawDisc];
        }
        if (empty($disciplines)) {
            send_json(400, ['error' => 'Bitte mindestens eine Disziplin wählen.']);
        }

        // Read the optional experience level once with its documented default, then validate.
        $expRaw = $body['experience_level'] ?? 'beginner';
        $exp = (is_scalar($expRaw) && in_array((string) $expRaw, ['beginner', 'advanced'], true))
            ? (string) $expRaw
            : 'beginner';
        $ageGroup = tbt_clean_short_text($txt($body, 'age_group') ?: null, 30);
        $weightCat = tbt_clean_short_text($txt($body, 'weight_category') ?: null, 30);
        $club = tbt_clean_short_text($txt($body, 'club') ?: null, 80);
        $notes = tbt_clean_short_text($txt($body, 'notes') ?: null, 300);
        $hasHeadgear = !empty($body['has_headgear']);
        $hasShinguards = !empty($body['has_shinguards']);

        // Optionally link logged-in member profile
        $profileId = null;
        $bearer = get_bearer_token();
        if ($bearer !== '') {
            $u = SupabaseClient::getUserFromToken($bearer);
            if ($u !== null && !empty($u['id'])) {
                $profileId = (string) $u['id'];
            }
        }

        // Duplicate prevention for same tournament + discipline
        $existingRes = SupabaseClient::request(
            'GET',
            '/rest/v1/tournament_registrations?tournament_id=eq.' . rawurlencode($tid) .
            '&status=neq.denied&select=id,profile_id,guest_name,guest_contact,discipline'
        );
        $existing = ($existingRes['ok'] && is_array($existingRes['data'])) ? $existingRes['data'] : [];
        $normName = function_exists('mb_strtolower') ? mb_strtolower($fullName, 'UTF-8') : strtolower($fullName);
        $normContact = preg_replace('/\s+/', '', strtolower($contact)) ?? strtolower($contact);

        $created = [];
        $skipped = [];
        foreach ($disciplines as $disc) {
            $dup = false;
            foreach ($existing as $ex) {
                if ((string) ($ex['discipline'] ?? '') !== $disc) {
                    continue;
                }
                if ($profileId !== null && (string) ($ex['profile_id'] ?? '') === $profileId) {
                    $dup = true;
                    break;
                }
                $exName = function_exists('mb_strtolower') ? mb_strtolower(trim((string) ($ex['guest_name'] ?? '')), 'UTF-8') : strtolower(trim((string) ($ex['guest_name'] ?? '')));
                $exCont = preg_replace('/\s+/', '', strtolower(trim((string) ($ex['guest_contact'] ?? '')))) ?? '';
                if ($exName === $normName && $exCont === $normContact) {
                    $dup = true;
                    break;
                }
            }
            if ($dup) {
                $skipped[] = $disc;
                continue;
            }

            $payload = [
                'tournament_id' => $tid,
                'profile_id' => $profileId,
                'discipline' => $disc,
                'guest_name' => $profileId === null ? $fullName : null,
                'guest_club' => $club,
                'guest_contact' => $contact,
                'source' => 'app',
                'experience_level' => $exp,
                'age_group' => $ageGroup,
                'weight_category' => $weightCat,
                'weighed_in' => false,
                'has_headgear' => $hasHeadgear,
                'has_shinguards' => $hasShinguards,
                'notes' => $notes,
                'status' => 'pending',
            ];
            $ins = SupabaseClient::request('POST', '/rest/v1/tournament_registrations', $payload, ['Prefer' => 'return=representation']);
            if ($ins['ok'] && is_array($ins['data']) && !empty($ins['data'][0])) {
                $created[] = $ins['data'][0];
            }
        }

        if (empty($created) && !empty($skipped)) {
            send_json(409, ['error' => 'Du bist für diese Disziplin(en) bereits angemeldet.']);
        }
        if (empty($created)) {
            send_json(500, ['error' => 'Anmeldung konnte nicht gespeichert werden.']);
        }

        send_json(201, [
            'ok' => true,
            'status' => 'pending',
            'registrations' => $created,
            'skipped' => $skipped,
        ]);
    }

    // Member: own tournament entries, next fight & ranking summary for /dashboard
    if ($pathname === '/api/me/tournaments' && $method === 'GET') {
        $ctx = require_auth();
        $userId = (string) $ctx['user']['id'];
        $gymId = tbt_resolve_gym_id();
        $tRes = SupabaseClient::request(
            'GET',
            '/rest/v1/tournaments?gym_id=eq.' . rawurlencode($gymId) .
            '&is_public=eq.true&status=in.(approved,live,completed)&select=id,slug,name,date,weigh_in_at,starts_at,status&order=date.desc,created_at.desc&limit=5'
        );
        $tList = ($tRes['ok'] && is_array($tRes['data'])) ? $tRes['data'] : [];
        if (empty($tList)) {
            send_json(200, ['tournament' => null, 'myEntries' => [], 'myMatches' => []]);
        }
        $chosen = $tList[0];
        foreach ($tList as $t) {
            if (($t['status'] ?? '') === 'live') { $chosen = $t; break; }
        }
        $board = tbt_build_tournament_board((string) $chosen['id'], false);
        if ($board === null) {
            send_json(200, ['tournament' => null, 'myEntries' => [], 'myMatches' => []]);
        }
        $myEntryIds = [];
        $myEntries = [];
        foreach ($board['entries'] as $e) {
            if (($e['profile_id'] ?? null) === $userId) {
                $myEntryIds[$e['id']] = true;
                $rankInDiv = null;
                foreach ($board['divisionRankings'] as $dr) {
                    foreach ($dr['rows'] as $row) {
                        if ($row['id'] === $e['id']) {
                            $rankInDiv = $row['rank'];
                        }
                    }
                }
                $e['division_rank'] = $rankInDiv;
                $myEntries[] = $e;
            }
        }
        $myMatches = array_values(array_filter(
            $board['matches'],
            static fn(array $mt): bool => isset($myEntryIds[$mt['red_registration_id']]) || isset($myEntryIds[$mt['blue_registration_id']])
        ));
        // Also fetch member's own pending registrations (not yet shown on public board)
        $pendRes = SupabaseClient::request(
            'GET',
            '/rest/v1/tournament_registrations?tournament_id=eq.' . rawurlencode((string) $chosen['id']) .
            '&profile_id=eq.' . rawurlencode($userId) . '&status=eq.pending'
        );
        if ($pendRes['ok'] && is_array($pendRes['data'])) {
            foreach ($pendRes['data'] as $pr) {
                if (!isset($myEntryIds[$pr['id']])) {
                    $myEntries[] = [
                        'id' => (string) $pr['id'],
                        'discipline' => (string) ($pr['discipline'] ?? 'grappling'),
                        'division_name' => null,
                        'status' => 'pending',
                        'wins' => 0,
                        'draws' => 0,
                        'losses' => 0,
                        'points' => 0,
                        'division_rank' => null,
                    ];
                }
            }
        }
        send_json(200, [
            'tournament' => $board['tournament'],
            'summary' => $board['summary'],
            'liveMatch' => $board['liveMatch'],
            'myEntries' => $myEntries,
            'myMatches' => $myMatches,
        ]);
    }

    // Staff: list all tournaments for TBT gym
    if ($pathname === '/api/admin/tournaments' && $method === 'GET') {
        require_permission('tournaments.manage');
        $gymId = tbt_resolve_gym_id();
        $res = SupabaseClient::request(
            'GET',
            '/rest/v1/tournaments?gym_id=eq.' . rawurlencode($gymId) .
            '&select=id,slug,name,date,weigh_in_at,starts_at,location,description,status,is_public,created_at&order=date.desc,created_at.desc&limit=30'
        );
        send_json(200, ['tournaments' => ($res['ok'] && is_array($res['data'])) ? $res['data'] : []]);
    }

    // Staff: create or update a tournament
    if ($pathname === '/api/admin/tournaments' && $method === 'POST') {
        $ctx = require_permission('tournaments.manage');
        $gymId = tbt_resolve_gym_id();
        $body = read_json_body();
        $tid = trim((string) ($body['id'] ?? ''));

        if ($tid !== '') {
            $patch = [];
            if (isset($body['status']) && in_array((string) $body['status'], ['pending_approval', 'approved', 'live', 'completed', 'cancelled'], true)) {
                $patch['status'] = (string) $body['status'];
            }
            if (isset($body['name'])) {
                $n = tbt_clean_short_text((string) $body['name'], 120);
                if ($n !== null) $patch['name'] = $n;
            }
            if (isset($body['description'])) {
                $patch['description'] = tbt_clean_short_text((string) $body['description'], 1000);
            }
            if (isset($body['location'])) {
                $loc = tbt_clean_short_text((string) $body['location'], 160);
                if ($loc !== null) $patch['location'] = $loc;
            }
            if (empty($patch)) {
                send_json(400, ['error' => 'Keine Änderungen übergeben.']);
            }
            $res = SupabaseClient::request(
                'PATCH',
                '/rest/v1/tournaments?id=eq.' . rawurlencode($tid) . '&gym_id=eq.' . rawurlencode($gymId),
                $patch,
                ['Prefer' => 'return=representation']
            );
            if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
                send_json(500, ['error' => 'Turnier konnte nicht aktualisiert werden.']);
            }
            send_json(200, ['ok' => true, 'tournament' => $res['data'][0]]);
        }

        $name = tbt_clean_short_text((string) ($body['name'] ?? ''), 120);
        $date = trim((string) ($body['date'] ?? ''));
        if ($name === null || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            send_json(400, ['error' => 'Turniername und Datum (YYYY-MM-DD) sind erforderlich.']);
        }
        $slug = tbt_slugify($name . '-' . $date);
        $payload = [
            'gym_id' => $gymId,
            'slug' => $slug,
            'name' => $name,
            'date' => $date,
            'weigh_in_at' => !empty($body['weigh_in_at']) ? (string) $body['weigh_in_at'] : ($date . 'T12:00:00Z'),
            'starts_at' => !empty($body['starts_at']) ? (string) $body['starts_at'] : ($date . 'T13:00:00Z'),
            'location' => tbt_clean_short_text((string) ($body['location'] ?? ''), 160) ?: 'TBT Fight Club · Hasnerstraße 76, 1160 Wien',
            'type' => 'internal',
            'description' => tbt_clean_short_text((string) ($body['description'] ?? ''), 1000),
            'coach_id' => $ctx['user']['id'],
            'status' => 'approved',
            'is_public' => true,
        ];
        $res = SupabaseClient::request('POST', '/rest/v1/tournaments', $payload, ['Prefer' => 'return=representation']);
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            $msg = is_array($res['data']) ? (string) ($res['data']['message'] ?? 'Turnier konnte nicht erstellt werden.') : 'Turnier konnte nicht erstellt werden.';
            send_json(500, ['error' => $msg]);
        }
        send_json(201, ['ok' => true, 'tournament' => $res['data'][0]]);
    }

    // Staff: full admin tournament board
    if (preg_match('#^/api/admin/tournaments/([a-zA-Z0-9_-]+)/board$#', $pathname, $m) === 1 && $method === 'GET') {
        require_permission('tournaments.manage');
        $board = tbt_build_tournament_board($m[1], true);
        if ($board === null) {
            send_json(404, ['error' => 'Turnier nicht gefunden.']);
        }
        send_json(200, $board);
    }

    // Staff: register participant (club member or guest without account)
    if (preg_match('#^/api/admin/tournaments/([0-9a-fA-F-]+)/registrations$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('tournaments.manage');
        $tid = $m[1];
        $body = read_json_body();
        // Only scalar JSON values are accepted for text/id fields; arrays or objects count as absent.
        $txt = static function (array $src, string $key, string $default = ''): string {
            $v = $src[$key] ?? $default;
            return is_scalar($v) ? (string) $v : $default;
        };
        $profileId = trim($txt($body, 'profile_id'));
        $guestName = tbt_clean_short_text($txt($body, 'guest_name') !== '' ? $txt($body, 'guest_name') : null, 80);
        if ($profileId === '' && $guestName === null) {
            send_json(400, ['error' => 'Bitte Mitglied wählen oder Gast-Name eingeben.']);
        }
        // Optional fields: read once with an explicit default, never index the raw body twice.
        $disciplineIn = $txt($body, 'discipline', 'grappling');
        $discipline = in_array($disciplineIn, ['grappling', 'mma_sparring'], true) ? $disciplineIn : 'grappling';
        $expLevelIn = $txt($body, 'experience_level', 'beginner');
        $expLevel = in_array($expLevelIn, ['beginner', 'advanced'], true) ? $expLevelIn : 'beginner';
        $sourceIn = $txt($body, 'source', 'admin');
        $source = in_array($sourceIn, ['app', 'instagram', 'tiktok', 'whatsapp', 'walk_in', 'admin'], true) ? $sourceIn : 'admin';

        $weightRaw = is_scalar($body['actual_weight_kg'] ?? null) ? $body['actual_weight_kg'] : null;
        $weightKg = ($weightRaw !== null && $weightRaw !== '' && is_numeric($weightRaw)) ? round((float) $weightRaw, 2) : null;
        $weighedIn = !empty($body['weighed_in']) || $weightKg !== null;
        $status = $weighedIn ? 'checked_in' : 'approved';
        $statusIn = $txt($body, 'status');
        if (in_array($statusIn, ['pending', 'approved', 'checked_in', 'denied', 'no_show'], true)) {
            $status = $statusIn;
        }

        $payload = [
            'tournament_id' => $tid,
            'profile_id' => $profileId !== '' ? $profileId : null,
            'discipline' => $discipline,
            'division_id' => $txt($body, 'division_id') !== '' ? $txt($body, 'division_id') : null,
            'guest_name' => $profileId === '' ? $guestName : null,
            'guest_club' => tbt_clean_short_text($txt($body, 'guest_club') !== '' ? $txt($body, 'guest_club') : null, 80),
            'guest_contact' => tbt_clean_short_text($txt($body, 'guest_contact') !== '' ? $txt($body, 'guest_contact') : null, 120),
            'source' => $source,
            'experience_level' => $expLevel,
            'age_group' => tbt_clean_short_text($txt($body, 'age_group') !== '' ? $txt($body, 'age_group') : null, 30),
            'actual_weight_kg' => $weightKg,
            'weighed_in' => $weighedIn,
            'weighed_in_at' => $weighedIn ? gmdate('Y-m-d\TH:i:s\Z') : null,
            'weighed_in_by' => $weighedIn ? $ctx['user']['id'] : null,
            'has_headgear' => !empty($body['has_headgear']) && $body['has_headgear'] !== 'false',
            'has_shinguards' => !empty($body['has_shinguards']) && $body['has_shinguards'] !== 'false',
            'notes' => tbt_clean_short_text($txt($body, 'notes') !== '' ? $txt($body, 'notes') : null, 300),
            'status' => $status,
        ];

        $res = SupabaseClient::request('POST', '/rest/v1/tournament_registrations', $payload, ['Prefer' => 'return=representation']);
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            $dbCode = is_array($res['data']) ? (string) ($res['data']['code'] ?? '') : '';
            $httpStatus = (int) ($res['status'] ?? 0);
            if ($dbCode === '23505') {
                send_json(409, ['error' => 'Dieses Mitglied ist in dieser Disziplin bereits eingetragen.', 'code' => 'entry_conflict']);
            }
            if ($dbCode === '23503') {
                // Invalid reference (unknown division/class): user input problem, not a server fault.
                send_json(400, ['error' => 'Die gewählte Klasse ist nicht gültig.', 'code' => 'invalid_reference']);
            }
            // Never forward database text to the browser: log a sanitized summary and answer neutrally.
            error_log('[tbt-tournament] registration insert failed: db_code=' . ($dbCode !== '' ? $dbCode : 'none')
                . ' upstream_status=' . $httpStatus
                . ' tournament_id=' . $tid);
            send_json(500, ['error' => 'Teilnehmer konnte nicht eingetragen werden.', 'code' => 'internal_error']);
        }
        send_json(201, ['ok' => true, 'registration' => $res['data'][0]]);
    }

    // Staff: update weigh-in, gear check, division or status for a registration
    if (preg_match('#^/api/admin/tournament-registrations/([0-9a-fA-F-]+)/weigh-in$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('tournaments.weigh_in');
        $regId = $m[1];
        $body = read_json_body();
        $patch = [];

        if (array_key_exists('actual_weight_kg', $body)) {
            $w = $body['actual_weight_kg'];
            $patch['actual_weight_kg'] = ($w !== null && $w !== '' && is_numeric($w)) ? round((float) $w, 2) : null;
            if ($patch['actual_weight_kg'] !== null) {
                $patch['weighed_in'] = true;
                $patch['weighed_in_at'] = gmdate('Y-m-d\TH:i:s\Z');
                $patch['weighed_in_by'] = $ctx['user']['id'];
            }
        }
        if (array_key_exists('weighed_in', $body)) {
            $patch['weighed_in'] = (bool) $body['weighed_in'];
            $patch['weighed_in_at'] = $patch['weighed_in'] ? gmdate('Y-m-d\TH:i:s\Z') : null;
            $patch['weighed_in_by'] = $patch['weighed_in'] ? $ctx['user']['id'] : null;
        }
        if (array_key_exists('has_headgear', $body)) {
            $patch['has_headgear'] = (bool) $body['has_headgear'];
        }
        if (array_key_exists('has_shinguards', $body)) {
            $patch['has_shinguards'] = (bool) $body['has_shinguards'];
        }
        if (array_key_exists('division_id', $body)) {
            $patch['division_id'] = !empty($body['division_id']) ? (string) $body['division_id'] : null;
        }
        if (isset($body['experience_level']) && in_array((string) $body['experience_level'], ['beginner', 'advanced'], true)) {
            $patch['experience_level'] = (string) $body['experience_level'];
        }
        if (array_key_exists('age_group', $body)) {
            $patch['age_group'] = tbt_clean_short_text($body['age_group'] === null ? '' : (string) $body['age_group'], 30);
        }
        if (array_key_exists('final_placement', $body)) {
            $fp = $body['final_placement'];
            $patch['final_placement'] = ($fp !== null && $fp !== '' && (int) $fp >= 1 && (int) $fp <= 3) ? (int) $fp : null;
        }
        if (isset($body['status']) && in_array((string) $body['status'], ['pending', 'approved', 'checked_in', 'denied', 'no_show'], true)) {
            $patch['status'] = (string) $body['status'];
        } elseif (!empty($patch['weighed_in']) && !isset($body['status'])) {
            $patch['status'] = 'checked_in';
        }

        if (empty($patch)) {
            send_json(400, ['error' => 'Keine Änderungen übergeben.']);
        }
        $res = SupabaseClient::request(
            'PATCH',
            '/rest/v1/tournament_registrations?id=eq.' . rawurlencode($regId),
            $patch,
            ['Prefer' => 'return=representation']
        );
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            send_json(500, ['error' => 'Abwaage konnte nicht gespeichert werden.']);
        }
        send_json(200, ['ok' => true, 'registration' => $res['data'][0]]);
    }

    // Staff: delete a tournament registration
    if (preg_match('#^/api/admin/tournament-registrations/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'DELETE') {
        require_permission('tournaments.manage');
        $res = SupabaseClient::request('DELETE', '/rest/v1/tournament_registrations?id=eq.' . rawurlencode($m[1]));
        if (!$res['ok']) {
            send_json(500, ['error' => 'Teilnehmer konnte nicht entfernt werden.']);
        }
        send_json(200, ['ok' => true]);
    }

    // Staff: create or update division / pool
    if (preg_match('#^/api/admin/tournaments/([0-9a-fA-F-]+)/divisions$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('tournaments.manage');
        $tid = $m[1];
        $body = read_json_body();
        $name = tbt_clean_short_text((string) ($body['name'] ?? ''), 80);
        if ($name === null) {
            send_json(400, ['error' => 'Klassenname fehlt (z. B. Grappling Anfänger -73 kg).']);
        }
        $discipline = in_array((string) ($body['discipline'] ?? 'grappling'), ['grappling', 'mma_sparring'], true)
            ? (string) $body['discipline']
            : 'grappling';
        $exp = in_array((string) ($body['experience_level'] ?? 'all'), ['beginner', 'advanced', 'all'], true)
            ? (string) $body['experience_level']
            : 'all';
        $format = in_array((string) ($body['format'] ?? 'round_robin'), ['round_robin', 'bracket', 'sparring_pool'], true)
            ? (string) $body['format']
            : 'round_robin';

        $divId = trim((string) ($body['id'] ?? ''));
        $payload = [
            'tournament_id' => $tid,
            'name' => $name,
            'discipline' => $discipline,
            'experience_level' => $exp,
            'age_group' => tbt_clean_short_text(isset($body['age_group']) ? (string) $body['age_group'] : null, 30),
            'weight_label' => tbt_clean_short_text(isset($body['weight_label']) ? (string) $body['weight_label'] : null, 30),
            'format' => $format,
            'sort_order' => isset($body['sort_order']) ? (int) $body['sort_order'] : 0,
        ];
        if ($divId !== '') {
            unset($payload['tournament_id']);
            $res = SupabaseClient::request(
                'PATCH',
                '/rest/v1/tournament_divisions?id=eq.' . rawurlencode($divId) . '&tournament_id=eq.' . rawurlencode($tid),
                $payload,
                ['Prefer' => 'return=representation']
            );
        } else {
            $res = SupabaseClient::request('POST', '/rest/v1/tournament_divisions', $payload, ['Prefer' => 'return=representation']);
        }
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            send_json(500, ['error' => 'Klasse konnte nicht gespeichert werden.']);
        }
        send_json($divId !== '' ? 200 : 201, ['ok' => true, 'division' => $res['data'][0]]);
    }

    // Staff: delete division
    if (preg_match('#^/api/admin/tournament-divisions/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'DELETE') {
        require_permission('tournaments.manage');
        $res = SupabaseClient::request('DELETE', '/rest/v1/tournament_divisions?id=eq.' . rawurlencode($m[1]));
        if (!$res['ok']) {
            send_json(500, ['error' => 'Klasse konnte nicht gelöscht werden.']);
        }
        send_json(200, ['ok' => true]);
    }

    // Staff: create match manually OR generate round-robin pool(s)
    if (preg_match('#^/api/admin/tournaments/([0-9a-fA-F-]+)/matches$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('tournaments.manage');
        $tid = $m[1];
        $body = read_json_body();
        $action = (string) ($body['action'] ?? 'create');

        $existingRes = SupabaseClient::request(
            'GET',
            '/rest/v1/tournament_matches?tournament_id=eq.' . rawurlencode($tid) .
            '&select=id,division_id,match_order,red_registration_id,blue_registration_id,status&order=match_order.asc'
        );
        $existingMatches = ($existingRes['ok'] && is_array($existingRes['data'])) ? $existingRes['data'] : [];
        $maxOrder = 0;
        $existingPairSet = [];
        foreach ($existingMatches as $em) {
            $mo = (int) ($em['match_order'] ?? 0);
            if ($mo > $maxOrder) $maxOrder = $mo;
            if (($em['status'] ?? '') !== 'cancelled') {
                $r1 = (string) ($em['red_registration_id'] ?? '');
                $r2 = (string) ($em['blue_registration_id'] ?? '');
                $key = ($r1 < $r2 ? "{$r1}:{$r2}" : "{$r2}:{$r1}") . ':' . ($em['division_id'] ?? '');
                $existingPairSet[$key] = true;
            }
        }

        if ($action === 'generate_pool' || $action === 'generate_all') {
            $targetDivId = trim((string) ($body['division_id'] ?? ''));
            $divQuery = '/rest/v1/tournament_divisions?tournament_id=eq.' . rawurlencode($tid) . '&order=sort_order.asc,created_at.asc';
            if ($action === 'generate_pool' && $targetDivId !== '') {
                $divQuery .= '&id=eq.' . rawurlencode($targetDivId);
            }
            $dRes = SupabaseClient::request('GET', $divQuery);
            $divs = ($dRes['ok'] && is_array($dRes['data'])) ? $dRes['data'] : [];
            if (empty($divs)) {
                send_json(400, ['error' => 'Keine Klasse gefunden.']);
            }

            $rRes = SupabaseClient::request(
                'GET',
                '/rest/v1/tournament_registrations?tournament_id=eq.' . rawurlencode($tid) .
                '&status=in.(checked_in,approved)&select=id,division_id,status,actual_weight_kg&order=actual_weight_kg.asc.nullslast,created_at.asc'
            );
            $regs = ($rRes['ok'] && is_array($rRes['data'])) ? $rRes['data'] : [];

            $roundsByDiv = [];
            $maxRounds = 0;
            foreach ($divs as $d) {
                $did = (string) $d['id'];
                $divRegs = array_values(array_filter(
                    $regs,
                    static fn(array $r): bool => (string) ($r['division_id'] ?? '') === $did
                ));
                $checkedInOnly = array_values(array_filter(
                    $divRegs,
                    static fn(array $r): bool => ($r['status'] ?? '') === 'checked_in'
                ));
                $poolRegs = !empty($checkedInOnly) && count($checkedInOnly) >= 2 ? $checkedInOnly : $divRegs;
                $regIds = array_map(static fn(array $r): string => (string) $r['id'], $poolRegs);
                $pairs = tbt_generate_round_robin_rounds($regIds);
                foreach ($pairs as $p) {
                    $k = ($p['red'] < $p['blue'] ? "{$p['red']}:{$p['blue']}" : "{$p['blue']}:{$p['red']}") . ':' . $did;
                    if (isset($existingPairSet[$k])) {
                        continue;
                    }
                    $roundsByDiv[$did][$p['round']][] = $p;
                    if ($p['round'] > $maxRounds) $maxRounds = $p['round'];
                }
            }

            // Interleave round-by-round across divisions so fighters rest between bouts on 1 mat
            $toInsert = [];
            $order = $maxOrder;
            for ($round = 1; $round <= $maxRounds; $round++) {
                foreach ($divs as $d) {
                    $did = (string) $d['id'];
                    $roundPairs = $roundsByDiv[$did][$round] ?? [];
                    foreach ($roundPairs as $p) {
                        $order++;
                        $toInsert[] = [
                            'tournament_id' => $tid,
                            'division_id' => $did,
                            'match_order' => $order,
                            'round_label' => 'Runde ' . $round,
                            'red_registration_id' => $p['red'],
                            'blue_registration_id' => $p['blue'],
                            'status' => 'scheduled',
                        ];
                    }
                }
            }

            if (empty($toInsert)) {
                send_json(200, ['ok' => true, 'createdCount' => 0, 'message' => 'Alle Paarungen existieren bereits (oder weniger als 2 Starter pro Klasse).']);
            }
            $insRes = SupabaseClient::request('POST', '/rest/v1/tournament_matches', $toInsert, ['Prefer' => 'return=representation']);
            if (!$insRes['ok']) {
                $msg = is_array($insRes['data']) ? (string) ($insRes['data']['message'] ?? 'Paarungen konnten nicht erstellt werden.') : 'Paarungen konnten nicht erstellt werden.';
                send_json(500, ['error' => $msg]);
            }
            $created = is_array($insRes['data']) ? $insRes['data'] : [];
            send_json(201, ['ok' => true, 'createdCount' => count($created)]);
        }

        // Manual single match creation
        $divId = trim((string) ($body['division_id'] ?? ''));
        $redId = trim((string) ($body['red_registration_id'] ?? ''));
        $blueId = trim((string) ($body['blue_registration_id'] ?? ''));
        if ($divId === '' || $redId === '' || $blueId === '' || $redId === $blueId) {
            send_json(400, ['error' => 'Klasse sowie zwei unterschiedliche Kämpfer (Rot & Blau) erforderlich.']);
        }
        $insRes = SupabaseClient::request('POST', '/rest/v1/tournament_matches', [
            'tournament_id' => $tid,
            'division_id' => $divId,
            'match_order' => $maxOrder + 1,
            'round_label' => tbt_clean_short_text(isset($body['round_label']) ? (string) $body['round_label'] : null, 40) ?: 'Kampf',
            'red_registration_id' => $redId,
            'blue_registration_id' => $blueId,
            'status' => 'scheduled',
        ], ['Prefer' => 'return=representation']);
        if (!$insRes['ok'] || !is_array($insRes['data']) || empty($insRes['data'][0])) {
            send_json(500, ['error' => 'Kampf konnte nicht angelegt werden.']);
        }
        send_json(201, ['ok' => true, 'match' => $insRes['data'][0]]);
    }

    // Staff: move scheduled match up or down in Mat-1 queue
    if (preg_match('#^/api/admin/tournament-matches/([0-9a-fA-F-]+)/move$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('tournaments.live');
        $matchId = $m[1];
        $body = read_json_body();
        $dir = (string) ($body['direction'] ?? 'up');
        $curRes = SupabaseClient::request('GET', '/rest/v1/tournament_matches?id=eq.' . rawurlencode($matchId) . '&limit=1');
        $cur = ($curRes['ok'] && is_array($curRes['data']) && !empty($curRes['data'][0])) ? $curRes['data'][0] : null;
        if ($cur === null) {
            send_json(404, ['error' => 'Kampf nicht gefunden.']);
        }
        $tid = (string) $cur['tournament_id'];
        $listRes = SupabaseClient::request(
            'GET',
            '/rest/v1/tournament_matches?tournament_id=eq.' . rawurlencode($tid) .
            '&status=eq.scheduled&select=id,match_order&order=match_order.asc,created_at.asc'
        );
        $list = ($listRes['ok'] && is_array($listRes['data'])) ? $listRes['data'] : [];
        $idx = null;
        foreach ($list as $i => $row) {
            if ((string) $row['id'] === $matchId) {
                $idx = $i;
                break;
            }
        }
        if ($idx === null) {
            send_json(400, ['error' => 'Nur geplante Kämpfe können verschoben werden.']);
        }
        $swapIdx = $dir === 'down' ? $idx + 1 : $idx - 1;
        if (!isset($list[$swapIdx])) {
            send_json(200, ['ok' => true]);
        }
        $other = $list[$swapIdx];
        $curOrder = (int) $cur['match_order'];
        $otherOrder = (int) $other['match_order'];
        if ($curOrder === $otherOrder) {
            $otherOrder = $dir === 'down' ? $curOrder + 1 : max(1, $curOrder - 1);
        }
        SupabaseClient::request('PATCH', '/rest/v1/tournament_matches?id=eq.' . rawurlencode($matchId), ['match_order' => $otherOrder]);
        SupabaseClient::request('PATCH', '/rest/v1/tournament_matches?id=eq.' . rawurlencode((string) $other['id']), ['match_order' => $curOrder]);
        send_json(200, ['ok' => true]);
    }

    // Staff: start match (live), record result (completed), or undo (scheduled)
    if (preg_match('#^/api/admin/tournament-matches/([0-9a-fA-F-]+)/result$#', $pathname, $m) === 1 && $method === 'POST') {
        $ctx = require_permission('tournaments.results');
        $matchId = $m[1];
        $body = read_json_body();
        $curRes = SupabaseClient::request('GET', '/rest/v1/tournament_matches?id=eq.' . rawurlencode($matchId) . '&limit=1');
        $cur = ($curRes['ok'] && is_array($curRes['data']) && !empty($curRes['data'][0])) ? $curRes['data'][0] : null;
        if ($cur === null) {
            send_json(404, ['error' => 'Kampf nicht gefunden.']);
        }
        $tid = (string) $cur['tournament_id'];
        $action = (string) ($body['action'] ?? ($body['status'] ?? 'completed'));

        if ($action === 'start' || $action === 'live') {
            // Ensure only 1 match is live on the single mat at a time
            SupabaseClient::request(
                'PATCH',
                '/rest/v1/tournament_matches?tournament_id=eq.' . rawurlencode($tid) . '&status=eq.live',
                ['status' => 'scheduled']
            );
            $patchRes = SupabaseClient::request(
                'PATCH',
                '/rest/v1/tournament_matches?id=eq.' . rawurlencode($matchId),
                ['status' => 'live', 'started_at' => gmdate('Y-m-d\TH:i:s\Z')],
                ['Prefer' => 'return=representation']
            );
            // Automatically mark tournament as live when first fight starts
            SupabaseClient::request(
                'PATCH',
                '/rest/v1/tournaments?id=eq.' . rawurlencode($tid) . '&status=eq.approved',
                ['status' => 'live']
            );
            send_json(200, ['ok' => true, 'match' => ($patchRes['ok'] && is_array($patchRes['data'])) ? ($patchRes['data'][0] ?? null) : null]);
        }

        if ($action === 'undo' || $action === 'scheduled') {
            $patchRes = SupabaseClient::request(
                'PATCH',
                '/rest/v1/tournament_matches?id=eq.' . rawurlencode($matchId),
                [
                    'status' => 'scheduled',
                    'winner_registration_id' => null,
                    'result_type' => null,
                    'red_score' => 0,
                    'blue_score' => 0,
                    'duration_sec' => null,
                    'completed_at' => null,
                ],
                ['Prefer' => 'return=representation']
            );
            send_json(200, ['ok' => true, 'match' => ($patchRes['ok'] && is_array($patchRes['data'])) ? ($patchRes['data'][0] ?? null) : null]);
        }

        // Complete match with result
        $resultType = trim((string) ($body['result_type'] ?? 'points'));
        if (!in_array($resultType, ['points', 'submission', 'tko', 'decision', 'draw', 'walkover', 'dq'], true)) {
            send_json(400, ['error' => 'Ungültige Ergebnisart.']);
        }
        $winnerId = trim((string) ($body['winner_registration_id'] ?? ''));
        if ($resultType === 'draw') {
            $winnerId = '';
        } elseif ($winnerId === '' || ($winnerId !== $cur['red_registration_id'] && $winnerId !== $cur['blue_registration_id'])) {
            send_json(400, ['error' => 'Bitte Sieger (Rot oder Blau) oder Unentschieden wählen.']);
        }

        $durSec = null;
        if (isset($body['duration_sec']) && $body['duration_sec'] !== '' && is_numeric($body['duration_sec'])) {
            $durSec = max(0, (int) $body['duration_sec']);
        } elseif (!empty($cur['started_at'])) {
            $stTs = strtotime((string) $cur['started_at']);
            if ($stTs !== false) {
                $durSec = max(1, min(3600, time() - $stTs));
            }
        }

        $patch = [
            'status' => 'completed',
            'winner_registration_id' => $winnerId !== '' ? $winnerId : null,
            'result_type' => $resultType,
            'red_score' => max(0, (int) ($body['red_score'] ?? 0)),
            'blue_score' => max(0, (int) ($body['blue_score'] ?? 0)),
            'duration_sec' => $durSec,
            'notes' => tbt_clean_short_text(isset($body['notes']) ? (string) $body['notes'] : null, 300),
            'scored_by' => $ctx['user']['id'],
            'completed_at' => gmdate('Y-m-d\TH:i:s\Z'),
        ];
        $patchRes = SupabaseClient::request(
            'PATCH',
            '/rest/v1/tournament_matches?id=eq.' . rawurlencode($matchId),
            $patch,
            ['Prefer' => 'return=representation']
        );
        if (!$patchRes['ok'] || !is_array($patchRes['data']) || empty($patchRes['data'][0])) {
            send_json(500, ['error' => 'Ergebnis konnte nicht gespeichert werden.']);
        }
        send_json(200, ['ok' => true, 'match' => $patchRes['data'][0]]);
    }

    // Staff: delete match
    if (preg_match('#^/api/admin/tournament-matches/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'DELETE') {
        require_permission('tournaments.manage');
        $res = SupabaseClient::request('DELETE', '/rest/v1/tournament_matches?id=eq.' . rawurlencode($m[1]));
        if (!$res['ok']) {
            send_json(500, ['error' => 'Kampf konnte nicht gelöscht werden.']);
        }
        send_json(200, ['ok' => true]);
    }

    // ── Public Shop API ──────────────────────────────────────────────────────
    if ($pathname === '/api/shop/products' && $method === 'GET') {
        $catalog = tbt_shop_load_catalog(true);
        if (!empty($catalog['failed'])) {
            send_json(502, ['ok' => false, 'error' => 'catalog_unavailable']);
        }
        $publicProducts = [];
        foreach ($catalog['products'] as $p) {
            $pid = (string) $p['id'];
            $publicProducts[] = tbt_shop_public_product($p, $catalog['variantsByProduct'][$pid] ?? []);
        }
        $pubCats = array_map(static fn(array $c): array => [
            'slug' => (string) $c['slug'],
            'name' => (string) $c['name'],
            'nameRu' => (string) ($c['name_ru'] ?? ''),
        ], $catalog['categories']);
        send_json(200, [
            'ok' => true,
            'categories' => $pubCats,
            'products' => $publicProducts,
            'whatsappNumber' => preg_replace('/\D+/', '', TBT_WHATSAPP_NUMBER) ?: '436765712825',
            'shippingOptions' => [
                ['id' => 'pickup', 'label' => 'Abholung im Club (Hasnerstraße 76, 1160 Wien)', 'priceCents' => 0],
                ['id' => 'shipping_standard', 'label' => 'Standard-Versand (AT)', 'priceCents' => 1000],
                ['id' => 'shipping_express', 'label' => 'Express-Versand (AT)', 'priceCents' => 1000],
            ],
        ]);
    }

    if (preg_match('#^/api/shop/products/([a-zA-Z0-9_-]+)/view$#', $pathname, $m) === 1 && $method === 'POST') {
        $gymId = tbt_resolve_gym_id();
        $key = $m[1];
        $filter = tbt_is_uuid($key) ? 'id=eq.' . rawurlencode($key) : 'slug=eq.' . rawurlencode($key);
        $pRes = SupabaseClient::request('GET', '/rest/v1/shop_products?gym_id=eq.' . rawurlencode($gymId) . '&' . $filter . '&select=id,view_count&limit=1');
        if ($pRes['ok'] && is_array($pRes['data']) && !empty($pRes['data'][0])) {
            $prod = $pRes['data'][0];
            $pid = (string) $prod['id'];
            SupabaseClient::request('POST', '/rest/v1/shop_product_views', [
                'gym_id' => $gymId,
                'product_id' => $pid,
            ]);
            SupabaseClient::request('PATCH', '/rest/v1/shop_products?id=eq.' . rawurlencode($pid), [
                'view_count' => (int) ($prod['view_count'] ?? 0) + 1,
            ]);
        }
        send_json(200, ['ok' => true]);
    }

    if ($pathname === '/api/shop/coupon/check' && $method === 'POST') {
        tbt_rate_limit('shop_coupon', 20, 300);
        $body = read_json_body();
        $code = (string) ($body['code'] ?? '');
        $subtotal = max(0, (int) ($body['subtotalCents'] ?? 0));
        $res = tbt_shop_validate_coupon($code, $subtotal);
        if (!$res['ok']) {
            send_json(400, ['error' => $res['error'] ?? 'Ungültiger Rabattcode.']);
        }
        send_json(200, [
            'ok' => true,
            'code' => strtoupper(trim($code)),
            'discountCents' => $res['discountCents'],
        ]);
    }

    if ($pathname === '/api/shop/orders' && $method === 'POST') {
        tbt_rate_limit('shop_order', 10, 600);
        $gymId = tbt_resolve_gym_id();
        $body = read_json_body();
        $rawItems = is_array($body['items'] ?? null) ? $body['items'] : [];
        $customerName = trim((string) ($body['customerName'] ?? ''));
        $customerPhone = trim((string) ($body['customerPhone'] ?? ''));
        $customerEmail = trim((string) ($body['customerEmail'] ?? ''));
        $fulfillment = (string) ($body['fulfillmentMethod'] ?? 'pickup');
        if (!in_array($fulfillment, ['pickup', 'shipping_standard', 'shipping_express'], true)) {
            $fulfillment = 'pickup';
        }
        $shippingAddress = trim((string) ($body['shippingAddress'] ?? ''));
        $couponCode = strtoupper(trim((string) ($body['couponCode'] ?? '')));
        $notes = trim((string) ($body['notes'] ?? ''));
        $paymentMethod = (string) ($body['paymentMethod'] ?? 'cash');
        if (!in_array($paymentMethod, ['cash', 'transfer', 'card_onsite'], true)) {
            $paymentMethod = 'cash';
        }

        if ($customerName === '') {
            send_json(400, ['error' => 'Bitte gib deinen Namen an.']);
        }
        if ($fulfillment !== 'pickup' && $shippingAddress === '') {
            send_json(400, ['error' => 'Bitte gib eine Lieferadresse für den Versand an.']);
        }
        if (empty($rawItems)) {
            send_json(400, ['error' => 'Der Warenkorb ist leer.']);
        }

        $catalog = tbt_shop_load_catalog(true);
        if (!empty($catalog['failed'])) {
            send_json(503, ['error' => 'Der Shop ist gerade nicht verfügbar. Bitte versuche es später erneut.']);
        }
        $productsById = [];
        $productsBySlug = [];
        foreach ($catalog['products'] as $p) {
            $productsById[(string) $p['id']] = $p;
            $productsBySlug[(string) $p['slug']] = $p;
        }

        $orderItems = [];
        $subtotalCents = 0;
        foreach ($rawItems as $row) {
            if (!is_array($row)) {
                continue;
            }
            $qty = max(0, min(99, (int) ($row['qty'] ?? 0)));
            if ($qty <= 0) {
                continue;
            }
            $prodKey = (string) ($row['id'] ?? $row['productId'] ?? '');
            $p = $productsById[$prodKey] ?? $productsBySlug[$prodKey] ?? null;
            if ($p === null) {
                send_json(400, ['error' => 'Ein Artikel im Warenkorb ist nicht mehr verfügbar.']);
            }
            $pid = (string) $p['id'];
            $variants = $catalog['variantsByProduct'][$pid] ?? [];
            $variantId = (string) ($row['variantId'] ?? '');
            $sizeLabel = (string) ($row['size'] ?? '');
            $variant = null;
            foreach ($variants as $v) {
                if ($variantId !== '' && (string) $v['id'] === $variantId) {
                    $variant = $v;
                    break;
                }
                if ($sizeLabel !== '' && (string) $v['size_label'] === $sizeLabel) {
                    $variant = $v;
                    break;
                }
            }
            if ($variant === null) {
                send_json(400, ['error' => 'Größe nicht verfügbar für ' . ($p['name'] ?? 'Artikel')]);
            }
            $manage = array_key_exists('manage_inventory', $variant) ? (bool) $variant['manage_inventory'] : true;
            $allowBackorder = !empty($variant['allow_backorder']);
            $available = max(0, (int) ($variant['stock_qty'] ?? 0) - (int) ($variant['reserved_qty'] ?? 0));
            if ($manage && !$allowBackorder && $available < $qty) {
                send_json(409, [
                    'error' => sprintf(
                        'Nur noch %d Stk. verfügbar für %s (%s).',
                        $available,
                        (string) $p['name'],
                        (string) $variant['size_label']
                    ),
                ]);
            }
            $unitPrice = $variant['price_cents'] !== null ? (int) $variant['price_cents'] : (int) ($p['price_cents'] ?? 0);
            $lineTotal = $unitPrice * $qty;
            $subtotalCents += $lineTotal;
            $orderItems[] = [
                'product_id' => $pid,
                'variant_id' => (string) $variant['id'],
                'product_name' => (string) $p['name'],
                'size_label' => (string) $variant['size_label'],
                'sku' => (string) ($variant['sku'] ?? ''),
                'unit_price_cents' => $unitPrice,
                'quantity' => $qty,
                'line_total_cents' => $lineTotal,
            ];
        }

        if (empty($orderItems)) {
            send_json(400, ['error' => 'Keine gültigen Artikel im Warenkorb.']);
        }

        $discountCents = 0;
        $appliedCoupon = null;
        if ($couponCode !== '') {
            $cCheck = tbt_shop_validate_coupon($couponCode, $subtotalCents);
            if (!$cCheck['ok']) {
                send_json(400, ['error' => $cCheck['error'] ?? 'Rabattcode ungültig.']);
            }
            $discountCents = $cCheck['discountCents'];
            $appliedCoupon = $cCheck['coupon'] ?? null;
        }

        $shippingCents = tbt_shop_shipping_cents($fulfillment);
        $totalCents = max(0, $subtotalCents - $discountCents + $shippingCents);
        $orderNumber = tbt_shop_generate_order_number();

        $orderRes = SupabaseClient::request('POST', '/rest/v1/shop_orders', [
            'gym_id' => $gymId,
            'order_number' => $orderNumber,
            'status' => 'inquiry',
            'customer_name' => $customerName,
            'customer_phone' => $customerPhone,
            'customer_email' => $customerEmail,
            'fulfillment_method' => $fulfillment,
            'shipping_address' => $shippingAddress,
            'shipping_cents' => $shippingCents,
            'discount_code' => $appliedCoupon !== null ? (string) $appliedCoupon['code'] : '',
            'discount_cents' => $discountCents,
            'subtotal_cents' => $subtotalCents,
            'total_cents' => $totalCents,
            'currency' => 'EUR',
            'payment_method' => $paymentMethod,
            'payment_status' => 'unpaid',
            'stock_reserved' => true,
            'notes' => $notes,
        ], ['Prefer' => 'return=representation']);

        if (!$orderRes['ok'] || !is_array($orderRes['data']) || empty($orderRes['data'][0])) {
            send_json(500, ['error' => 'Bestellung konnte nicht gespeichert werden.']);
        }
        $order = $orderRes['data'][0];
        $orderId = (string) $order['id'];

        $itemsPayload = array_map(static function (array $it) use ($orderId): array {
            $it['order_id'] = $orderId;
            return $it;
        }, $orderItems);
        $itemRes = SupabaseClient::request('POST', '/rest/v1/shop_order_items', $itemsPayload, ['Prefer' => 'return=representation']);
        if (!$itemRes['ok']) {
            SupabaseClient::request('DELETE', '/rest/v1/shop_orders?id=eq.' . rawurlencode($orderId));
            send_json(500, ['error' => 'Bestellpositionen konnten nicht gespeichert werden.']);
        }

        // Reserve stock & bump coupon usage
        tbt_shop_apply_stock_change($orderItems, 'reserve');
        if ($appliedCoupon !== null && !empty($appliedCoupon['id'])) {
            SupabaseClient::request('PATCH', '/rest/v1/shop_coupons?id=eq.' . rawurlencode((string) $appliedCoupon['id']), [
                'used_count' => (int) ($appliedCoupon['used_count'] ?? 0) + 1,
            ]);
        }

        $waUrl = tbt_shop_whatsapp_url($order, $orderItems);
        send_json(201, [
            'ok' => true,
            'order' => [
                'id' => $orderId,
                'orderNumber' => $orderNumber,
                'subtotalCents' => $subtotalCents,
                'discountCents' => $discountCents,
                'shippingCents' => $shippingCents,
                'totalCents' => $totalCents,
                'status' => 'inquiry',
                'whatsappUrl' => $waUrl,
            ],
        ]);
    }

    // ── Admin Shop API ───────────────────────────────────────────────────────
    if ($pathname === '/api/admin/shop/overview' && $method === 'GET') {
        require_permission('shop.orders');
        $gymId = tbt_resolve_gym_id();
        $catalog = tbt_shop_load_catalog(false);
        $productsOut = [];
        $totalViews = 0;
        $trackedProducts = 0;
        $lowStockCount = 0;
        foreach ($catalog['products'] as $p) {
            $pid = (string) $p['id'];
            $vars = $catalog['variantsByProduct'][$pid] ?? [];
            $vc = (int) ($p['view_count'] ?? 0);
            $totalViews += $vc;
            if ($vc > 0) {
                $trackedProducts++;
            }
            $totalStock = 0;
            $totalReserved = 0;
            foreach ($vars as $v) {
                $st = (int) ($v['stock_qty'] ?? 0);
                $rs = (int) ($v['reserved_qty'] ?? 0);
                $totalStock += $st;
                $totalReserved += $rs;
                if ((!array_key_exists('manage_inventory', $v) || $v['manage_inventory']) && ($st - $rs) <= 2) {
                    $lowStockCount++;
                }
            }
            $p['variants'] = $vars;
            $p['total_stock'] = $totalStock;
            $p['total_reserved'] = $totalReserved;
            $p['total_available'] = max(0, $totalStock - $totalReserved);
            $productsOut[] = $p;
        }

        $ordRes = SupabaseClient::request(
            'GET',
            '/rest/v1/shop_orders?gym_id=eq.' . rawurlencode($gymId) . '&order=created_at.desc&limit=200'
        );
        $orders = ($ordRes['ok'] && is_array($ordRes['data'])) ? $ordRes['data'] : [];
        $itemsByOrder = [];
        if (!empty($orders)) {
            $oids = array_map(static fn(array $o): string => (string) $o['id'], $orders);
            $inOids = implode(',', array_map('rawurlencode', $oids));
            $oiRes = SupabaseClient::request('GET', '/rest/v1/shop_order_items?order_id=in.(' . $inOids . ')&order=created_at.asc');
            if ($oiRes['ok'] && is_array($oiRes['data'])) {
                foreach ($oiRes['data'] as $oi) {
                    $itemsByOrder[(string) ($oi['order_id'] ?? '')][] = $oi;
                }
            }
        }
        $openInquiries = 0;
        $paidRevenueCents = 0;
        foreach ($orders as &$o) {
            $o['items'] = $itemsByOrder[(string) $o['id']] ?? [];
            $o['whatsapp_url'] = tbt_shop_whatsapp_url($o, $o['items']);
            if (in_array((string) ($o['status'] ?? ''), ['inquiry', 'draft'], true)) {
                $openInquiries++;
            }
            if ((string) ($o['payment_status'] ?? '') === 'paid') {
                $paidRevenueCents += (int) ($o['total_cents'] ?? 0);
            }
        }
        unset($o);

        $cpRes = SupabaseClient::request(
            'GET',
            '/rest/v1/shop_coupons?gym_id=eq.' . rawurlencode($gymId) . '&order=created_at.desc'
        );
        $coupons = ($cpRes['ok'] && is_array($cpRes['data'])) ? $cpRes['data'] : [];

        send_json(200, [
            'ok' => true,
            'categories' => $catalog['categories'],
            'products' => $productsOut,
            'orders' => $orders,
            'coupons' => $coupons,
            'features' => ['catalogTranslations' => tbt_shop_translations_supported()],
            'summary' => [
                'total_views' => $totalViews,
                'tracked_products' => $trackedProducts,
                'product_count' => count($productsOut),
                'open_inquiries' => $openInquiries,
                'order_count' => count($orders),
                'low_stock_count' => $lowStockCount,
                'paid_revenue_cents' => $paidRevenueCents,
            ],
        ]);
    }

    if ($pathname === '/api/admin/shop/upload' && $method === 'POST') {
        require_permission('shop.manage');
        if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
            send_json(400, ['error' => 'Keine Bilddatei erhalten.']);
        }
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            send_json(400, ['error' => 'Upload fehlgeschlagen.']);
        }
        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > 5 * 1024 * 1024) {
            send_json(400, ['error' => 'Bild darf maximal 5 MB groß sein.']);
        }
        $tmpPath = (string) ($file['tmp_name'] ?? '');
        $imgInfo = @getimagesize($tmpPath);
        $allowed = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/gif' => 'gif',
        ];
        $mime = is_array($imgInfo) ? (string) ($imgInfo['mime'] ?? '') : '';
        if (!isset($allowed[$mime])) {
            send_json(400, ['error' => 'Nur JPG, PNG, WebP oder GIF erlaubt.']);
        }
        $ext = $allowed[$mime];
        $dir = __DIR__ . '/assets/images/shop';
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            send_json(500, ['error' => 'Upload-Verzeichnis konnte nicht erstellt werden.']);
        }
        $filename = 'prod-' . date('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
        if (!move_uploaded_file($tmpPath, $dir . '/' . $filename)) {
            send_json(500, ['error' => 'Bild konnte nicht gespeichert werden.']);
        }
        send_json(201, ['ok' => true, 'url' => 'assets/images/shop/' . $filename]);
    }

    if ($pathname === '/api/admin/shop/products' && $method === 'POST') {
        require_permission('shop.manage');
        $gymId = tbt_resolve_gym_id();
        $body = read_json_body();
        $name = trim((string) ($body['name'] ?? ''));
        if ($name === '') {
            send_json(400, ['error' => 'Produktname ist erforderlich.']);
        }
        $slug = tbt_shop_slugify((string) ($body['slug'] ?? $name));
        $costUsd = max(0, (float) ($body['cost_usd'] ?? 0));
        $sampleUsd = max(0, (float) ($body['sample_cost_usd'] ?? 0));
        $marginPct = max(0, (float) ($body['margin_percent'] ?? 0));
        $usdToEur = max(0.01, (float) ($body['usd_to_eur'] ?? 0.92));
        $rounding = (string) ($body['rounding_rule'] ?? 'up_to_5_x.99');
        if (!in_array($rounding, ['none', 'up_to_5_x.99', 'x.90'], true)) {
            $rounding = 'up_to_5_x.99';
        }
        $calcCents = tbt_shop_calc_target_price_cents($costUsd, $marginPct, $usdToEur, $rounding);
        $priceCents = array_key_exists('price_cents', $body) && $body['price_cents'] !== ''
            ? max(0, (int) $body['price_cents'])
            : $calcCents;
        $status = (string) ($body['status'] ?? 'draft');
        if (!in_array($status, ['published', 'draft', 'archived'], true)) {
            $status = 'draft';
        }
        // Optional Russian counterparts of the editorial texts (German stays the source).
        // Without the translation columns the German admin work keeps working, while an
        // explicit translation request is refused instead of being silently dropped.
        $ruFields = [
            'name_ru' => [160, 'Russischer Name'],
            'subtitle_ru' => [200, 'Russischer Untertitel'],
            'description_ru' => [2000, 'Russische Beschreibung'],
            'badge_ru' => [40, 'Russisches Badge'],
        ];
        $ruRequested = tbt_shop_ru_payload_state($body, array_keys($ruFields));
        $translations = tbt_shop_translations_supported();
        if ($ruRequested === 'text' && !$translations) {
            send_json(409, ['error' => 'Russische Übersetzungen sind in dieser Datenbank nicht verfügbar (Migration fehlt). Das Produkt wurde nicht gespeichert.']);
        }
        $ruValues = [];
        foreach ($ruFields as $field => [$maxLen, $label]) {
            $clean = tbt_shop_clean_text($body[$field] ?? '', $maxLen);
            if ($clean === null) {
                send_json(400, ['error' => $label . ' ist zu lang (max. ' . $maxLen . ' Zeichen).']);
            }
            $ruValues[$field] = $clean;
        }
        $ruValues = $translations ? $ruValues : null;
        $images = is_array($body['images'] ?? null) ? array_values(array_filter(array_map('trim', $body['images']))) : [];
        $imageUrl = trim((string) ($body['image_url'] ?? ''));
        if ($imageUrl !== '' && !in_array($imageUrl, $images, true)) {
            array_unshift($images, $imageUrl);
        }
        if ($imageUrl === '' && !empty($images)) {
            $imageUrl = $images[0];
        }

        $res = SupabaseClient::request('POST', '/rest/v1/shop_products', [
            'gym_id' => $gymId,
            'category_slug' => trim((string) ($body['category_slug'] ?? 'gear')) ?: 'gear',
            'slug' => $slug,
            'code' => strtoupper(trim((string) ($body['code'] ?? ''))),
            'name' => $name,
            'subtitle' => trim((string) ($body['subtitle'] ?? '')),
            'description' => trim((string) ($body['description'] ?? '')),
            'price_cents' => $priceCents,
            'currency' => 'EUR',
            'image_url' => $imageUrl,
            'images' => $images,
            'badge' => trim((string) ($body['badge'] ?? '')),
            'badge_type' => trim((string) ($body['badge_type'] ?? '')),
            'status' => $status,
            'sort_order' => (int) ($body['sort_order'] ?? 0),
            'supplier_name' => trim((string) ($body['supplier_name'] ?? '')),
            'source_url' => trim((string) ($body['source_url'] ?? '')),
            'external_id' => trim((string) ($body['external_id'] ?? '')),
            'cost_usd' => $costUsd,
            'sample_cost_usd' => $sampleUsd,
            'margin_percent' => $marginPct,
            'usd_to_eur' => $usdToEur,
            'rounding_rule' => $rounding,
            'calculated_price_cents' => $calcCents,
        ] + ($ruValues ?? []), ['Prefer' => 'return=representation']);

        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            send_json(500, ['error' => 'Produkt konnte nicht angelegt werden (Slug evtl. schon vergeben).']);
        }
        $product = $res['data'][0];
        $pid = (string) $product['id'];

        // Optional starter sizes comma-separated (e.g. "S, M, L, XL")
        if (!empty($body['initial_sizes']) && is_string($body['initial_sizes'])) {
            $sizes = array_values(array_filter(array_map('trim', explode(',', $body['initial_sizes']))));
            $defaultStock = max(0, (int) ($body['initial_stock'] ?? 0));
            $code = $product['code'] !== '' ? $product['code'] : strtoupper(substr($slug, 0, 3));
            $rows = [];
            foreach ($sizes as $idx => $sz) {
                $skuSuffix = strtoupper(preg_replace('/[^A-Za-z0-9]+/', '', $sz) ?? (string) ($idx + 1));
                $rows[] = [
                    'product_id' => $pid,
                    'size_label' => $sz,
                    'sku' => "TBT-{$code}-{$skuSuffix}",
                    'stock_qty' => $defaultStock,
                    'reserved_qty' => 0,
                    'manage_inventory' => true,
                    'allow_backorder' => false,
                    'is_active' => true,
                    'sort_order' => $idx + 1,
                ];
            }
            if (!empty($rows)) {
                SupabaseClient::request('POST', '/rest/v1/shop_variants', $rows);
            }
        }
        send_json(201, ['ok' => true, 'product' => $product]);
    }

    if (preg_match('#^/api/admin/shop/products/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'PATCH') {
        require_permission('shop.manage');
        $gymId = tbt_resolve_gym_id();
        $pid = $m[1];
        $body = read_json_body();
        $patch = ['updated_at' => gmdate('c')];
        $ruFieldLimits = ['name_ru' => [160, 'Russischer Name'], 'subtitle_ru' => [200, 'Russischer Untertitel'], 'description_ru' => [2000, 'Russische Beschreibung'], 'badge_ru' => [40, 'Russisches Badge']];
        $ruRequested = tbt_shop_ru_payload_state($body, array_keys($ruFieldLimits));
        $translations = tbt_shop_translations_supported();
        if ($ruRequested === 'text' && !$translations) {
            send_json(409, ['error' => 'Russische Übersetzungen sind in dieser Datenbank nicht verfügbar (Migration fehlt). Die Änderung wurde nicht gespeichert.']);
        }
        foreach ($ruFieldLimits as $ruField => [$ruMax, $ruLabel]) {
            if (!$translations) {
                continue; // blank RU fields from an old form must not break the German update
            }
            if (!array_key_exists($ruField, $body)) {
                continue; // absent keeps the stored translation
            }
            if ($body[$ruField] !== null && !is_string($body[$ruField])) {
                send_json(400, ['error' => $ruLabel . ' ist ungültig.']);
            }
            // an explicit empty string clears the translation on purpose
            $clean = tbt_shop_clean_text($body[$ruField] ?? '', $ruMax);
            if ($clean === null) {
                send_json(400, ['error' => $ruLabel . ' ist zu lang (max. ' . $ruMax . ' Zeichen).']);
            }
            $patch[$ruField] = $clean;
        }
        $stringFields = ['category_slug', 'slug', 'code', 'name', 'subtitle', 'description', 'image_url', 'badge', 'badge_type', 'supplier_name', 'source_url', 'external_id'];
        foreach ($stringFields as $f) {
            if (array_key_exists($f, $body)) {
                $val = trim((string) $body[$f]);
                if ($f === 'slug') {
                    $val = tbt_shop_slugify($val);
                } elseif ($f === 'code') {
                    $val = strtoupper($val);
                }
                $patch[$f] = $val;
            }
        }
        if (array_key_exists('status', $body) && in_array((string) $body['status'], ['published', 'draft', 'archived'], true)) {
            $patch['status'] = (string) $body['status'];
        }
        if (array_key_exists('price_cents', $body)) {
            $patch['price_cents'] = max(0, (int) $body['price_cents']);
        }
        if (array_key_exists('sort_order', $body)) {
            $patch['sort_order'] = (int) $body['sort_order'];
        }
        if (array_key_exists('images', $body) && is_array($body['images'])) {
            $patch['images'] = array_values(array_filter(array_map('trim', $body['images'])));
        }
        if (array_key_exists('cost_usd', $body)) {
            $patch['cost_usd'] = max(0, (float) $body['cost_usd']);
        }
        if (array_key_exists('sample_cost_usd', $body)) {
            $patch['sample_cost_usd'] = max(0, (float) $body['sample_cost_usd']);
        }
        if (array_key_exists('margin_percent', $body)) {
            $patch['margin_percent'] = max(0, (float) $body['margin_percent']);
        }
        if (array_key_exists('usd_to_eur', $body)) {
            $patch['usd_to_eur'] = max(0.01, (float) $body['usd_to_eur']);
        }
        if (array_key_exists('rounding_rule', $body) && in_array((string) $body['rounding_rule'], ['none', 'up_to_5_x.99', 'x.90'], true)) {
            $patch['rounding_rule'] = (string) $body['rounding_rule'];
        }
        if (isset($patch['cost_usd']) || isset($patch['margin_percent']) || isset($patch['usd_to_eur']) || isset($patch['rounding_rule'])) {
            $curRes = SupabaseClient::request('GET', '/rest/v1/shop_products?id=eq.' . rawurlencode($pid) . '&limit=1');
            $cur = ($curRes['ok'] && !empty($curRes['data'][0])) ? $curRes['data'][0] : [];
            $patch['calculated_price_cents'] = tbt_shop_calc_target_price_cents(
                (float) ($patch['cost_usd'] ?? $cur['cost_usd'] ?? 0),
                (float) ($patch['margin_percent'] ?? $cur['margin_percent'] ?? 0),
                (float) ($patch['usd_to_eur'] ?? $cur['usd_to_eur'] ?? 0.92),
                (string) ($patch['rounding_rule'] ?? $cur['rounding_rule'] ?? 'up_to_5_x.99')
            );
        }

        $res = SupabaseClient::request('PATCH', '/rest/v1/shop_products?id=eq.' . rawurlencode($pid) . '&gym_id=eq.' . rawurlencode($gymId), $patch, ['Prefer' => 'return=representation']);
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            send_json(500, ['error' => 'Produkt konnte nicht aktualisiert werden.']);
        }
        send_json(200, ['ok' => true, 'product' => $res['data'][0]]);
    }

    if (preg_match('#^/api/admin/shop/products/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'DELETE') {
        require_owner();
        $gymId = tbt_resolve_gym_id();
        $res = SupabaseClient::request('DELETE', '/rest/v1/shop_products?id=eq.' . rawurlencode($m[1]) . '&gym_id=eq.' . rawurlencode($gymId));
        if (!$res['ok']) {
            send_json(500, ['error' => 'Produkt konnte nicht gelöscht werden.']);
        }
        send_json(200, ['ok' => true]);
    }

    if (preg_match('#^/api/admin/shop/products/([0-9a-fA-F-]+)/variants$#', $pathname, $m) === 1 && $method === 'POST') {
        require_permission('shop.inventory');
        $pid = $m[1];
        $body = read_json_body();
        $sizeLabel = trim((string) ($body['size_label'] ?? ''));
        if ($sizeLabel === '') {
            send_json(400, ['error' => 'Größenbezeichnung erforderlich.']);
        }
        $payload = [
            'product_id' => $pid,
            'size_label' => $sizeLabel,
            'sku' => strtoupper(trim((string) ($body['sku'] ?? ''))),
            'price_cents' => (array_key_exists('price_cents', $body) && $body['price_cents'] !== '' && $body['price_cents'] !== null)
                ? max(0, (int) $body['price_cents'])
                : null,
            'stock_qty' => max(0, (int) ($body['stock_qty'] ?? 0)),
            'reserved_qty' => max(0, (int) ($body['reserved_qty'] ?? 0)),
            'manage_inventory' => array_key_exists('manage_inventory', $body) ? (bool) $body['manage_inventory'] : true,
            'allow_backorder' => !empty($body['allow_backorder']),
            'is_active' => array_key_exists('is_active', $body) ? (bool) $body['is_active'] : true,
            'sort_order' => (int) ($body['sort_order'] ?? 0),
        ];
        $res = SupabaseClient::request('POST', '/rest/v1/shop_variants', $payload, ['Prefer' => 'return=representation']);
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            send_json(500, ['error' => 'Variante konnte nicht angelegt werden (Größe evtl. schon vorhanden).']);
        }
        send_json(201, ['ok' => true, 'variant' => $res['data'][0]]);
    }

    if (preg_match('#^/api/admin/shop/variants/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'PATCH') {
        require_permission('shop.inventory');
        $vid = $m[1];
        $body = read_json_body();
        $patch = ['updated_at' => gmdate('c')];
        if (array_key_exists('size_label', $body)) {
            $patch['size_label'] = trim((string) $body['size_label']);
        }
        if (array_key_exists('sku', $body)) {
            $patch['sku'] = strtoupper(trim((string) $body['sku']));
        }
        if (array_key_exists('price_cents', $body)) {
            $patch['price_cents'] = ($body['price_cents'] === '' || $body['price_cents'] === null) ? null : max(0, (int) $body['price_cents']);
        }
        if (array_key_exists('stock_qty', $body)) {
            $patch['stock_qty'] = max(0, (int) $body['stock_qty']);
        }
        if (array_key_exists('reserved_qty', $body)) {
            $patch['reserved_qty'] = max(0, (int) $body['reserved_qty']);
        }
        foreach (['manage_inventory', 'allow_backorder', 'is_active'] as $bf) {
            if (array_key_exists($bf, $body)) {
                $patch[$bf] = (bool) $body[$bf];
            }
        }
        $res = SupabaseClient::request('PATCH', '/rest/v1/shop_variants?id=eq.' . rawurlencode($vid), $patch, ['Prefer' => 'return=representation']);
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            send_json(500, ['error' => 'Variante konnte nicht gespeichert werden.']);
        }
        send_json(200, ['ok' => true, 'variant' => $res['data'][0]]);
    }

    if (preg_match('#^/api/admin/shop/variants/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'DELETE') {
        require_permission('shop.inventory');
        $res = SupabaseClient::request('DELETE', '/rest/v1/shop_variants?id=eq.' . rawurlencode($m[1]));
        if (!$res['ok']) {
            send_json(500, ['error' => 'Variante konnte nicht gelöscht werden.']);
        }
        send_json(200, ['ok' => true]);
    }

    if ($pathname === '/api/admin/shop/categories' && $method === 'POST') {
        require_permission('shop.manage');
        $gymId = tbt_resolve_gym_id();
        $body = read_json_body();
        $name = trim((string) ($body['name'] ?? ''));
        if ($name === '') {
            send_json(400, ['error' => 'Kategoriename erforderlich.']);
        }
        $slug = tbt_shop_slugify((string) ($body['slug'] ?? $name));
        $nameRu = tbt_shop_clean_text($body['name_ru'] ?? '', 120);
        if ($nameRu === null) {
            send_json(400, ['error' => 'Russischer Kategoriename ist zu lang (max. 120 Zeichen).']);
        }
        $translations = tbt_shop_translations_supported();
        if (tbt_shop_ru_payload_state($body, ['name_ru']) === 'text' && !$translations) {
            send_json(409, ['error' => 'Russische Übersetzungen sind in dieser Datenbank nicht verfügbar (Migration fehlt). Die Kategorie wurde nicht gespeichert.']);
        }
        $res = SupabaseClient::request('POST', '/rest/v1/shop_categories', [
            'gym_id' => $gymId,
            'slug' => $slug,
            'name' => $name,
            'sort_order' => (int) ($body['sort_order'] ?? 10),
            'is_active' => true,
        ] + ($translations ? ['name_ru' => (string) $nameRu] : []), ['Prefer' => 'return=representation']);
        if (!$res['ok'] || empty($res['data'][0])) {
            send_json(500, ['error' => 'Kategorie konnte nicht erstellt werden.']);
        }
        send_json(201, ['ok' => true, 'category' => $res['data'][0]]);
    }

    if (preg_match('#^/api/admin/shop/categories/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'PATCH') {
        require_permission('shop.manage');
        $gymId = tbt_resolve_gym_id();
        $body = read_json_body();
        $patch = [];
        if (array_key_exists('name', $body)) {
            $name = trim((string) $body['name']);
            if ($name === '') {
                send_json(400, ['error' => 'Kategoriename erforderlich.']);
            }
            $cleanName = tbt_shop_clean_text($name, 120);
            if ($cleanName === null) {
                send_json(400, ['error' => 'Kategoriename ist zu lang (max. 120 Zeichen).']);
            }
            $patch['name'] = $cleanName;
        }
        $translations = tbt_shop_translations_supported();
        if (tbt_shop_ru_payload_state($body, ['name_ru']) === 'text' && !$translations) {
            send_json(409, ['error' => 'Russische Übersetzungen sind in dieser Datenbank nicht verfügbar (Migration fehlt). Die Änderung wurde nicht gespeichert.']);
        }
        if (array_key_exists('name_ru', $body) && $translations) {
            $cleanRu = tbt_shop_clean_text($body['name_ru'] ?? '', 120);
            if ($cleanRu === null) {
                send_json(400, ['error' => 'Russischer Kategoriename ist zu lang (max. 120 Zeichen).']);
            }
            $patch['name_ru'] = $cleanRu;
        }
        if (empty($patch)) {
            send_json(400, ['error' => 'Keine Änderungen übermittelt.']);
        }
        $res = SupabaseClient::request('PATCH', '/rest/v1/shop_categories?id=eq.' . rawurlencode($m[1]) . '&gym_id=eq.' . rawurlencode($gymId), $patch, ['Prefer' => 'return=representation']);
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            send_json(500, ['error' => 'Kategorie konnte nicht aktualisiert werden.']);
        }
        send_json(200, ['ok' => true, 'category' => $res['data'][0]]);
    }

    if ($pathname === '/api/admin/shop/coupons' && $method === 'POST') {
        require_permission('shop.manage');
        $gymId = tbt_resolve_gym_id();
        $body = read_json_body();
        $code = strtoupper(trim((string) ($body['code'] ?? '')));
        if ($code === '') {
            send_json(400, ['error' => 'Rabattcode erforderlich.']);
        }
        $type = ($body['discount_type'] ?? 'percent') === 'fixed' ? 'fixed' : 'percent';
        $val = max(1, (int) ($body['discount_value'] ?? 10));
        if ($type === 'percent') {
            $val = min(100, $val);
        }
        $res = SupabaseClient::request('POST', '/rest/v1/shop_coupons', [
            'gym_id' => $gymId,
            'code' => $code,
            'discount_type' => $type,
            'discount_value' => $val,
            'min_order_cents' => max(0, (int) ($body['min_order_cents'] ?? 0)),
            'max_uses' => (isset($body['max_uses']) && $body['max_uses'] !== '' && $body['max_uses'] !== null) ? max(1, (int) $body['max_uses']) : null,
            'is_active' => true,
            'expires_at' => !empty($body['expires_at']) ? (string) $body['expires_at'] : null,
        ], ['Prefer' => 'return=representation']);
        if (!$res['ok'] || empty($res['data'][0])) {
            send_json(500, ['error' => 'Rabattcode konnte nicht angelegt werden.']);
        }
        send_json(201, ['ok' => true, 'coupon' => $res['data'][0]]);
    }

    if (preg_match('#^/api/admin/shop/coupons/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'PATCH') {
        require_permission('shop.manage');
        $body = read_json_body();
        $patch = [];
        if (array_key_exists('is_active', $body)) {
            $patch['is_active'] = (bool) $body['is_active'];
        }
        $res = SupabaseClient::request('PATCH', '/rest/v1/shop_coupons?id=eq.' . rawurlencode($m[1]), $patch, ['Prefer' => 'return=representation']);
        if (!$res['ok'] || empty($res['data'][0])) {
            send_json(500, ['error' => 'Rabattcode konnte nicht aktualisiert werden.']);
        }
        send_json(200, ['ok' => true, 'coupon' => $res['data'][0]]);
    }

    if (preg_match('#^/api/admin/shop/coupons/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'DELETE') {
        require_permission('shop.manage');
        $res = SupabaseClient::request('DELETE', '/rest/v1/shop_coupons?id=eq.' . rawurlencode($m[1]));
        if (!$res['ok']) {
            send_json(500, ['error' => 'Rabattcode konnte nicht gelöscht werden.']);
        }
        send_json(200, ['ok' => true]);
    }

    if (preg_match('#^/api/admin/shop/orders/([0-9a-fA-F-]+)$#', $pathname, $m) === 1 && $method === 'PATCH') {
        require_permission('shop.orders');
        $oid = $m[1];
        $body = read_json_body();
        $curRes = SupabaseClient::request('GET', '/rest/v1/shop_orders?id=eq.' . rawurlencode($oid) . '&limit=1');
        if (!$curRes['ok'] || empty($curRes['data'][0])) {
            send_json(404, ['error' => 'Bestellung nicht gefunden.']);
        }
        $cur = $curRes['data'][0];
        $patch = ['updated_at' => gmdate('c')];
        $newStatus = isset($body['status']) ? (string) $body['status'] : (string) $cur['status'];
        if (in_array($newStatus, ['inquiry', 'draft', 'confirmed', 'ready', 'fulfilled', 'cancelled'], true)) {
            $patch['status'] = $newStatus;
        }
        if (isset($body['payment_status']) && in_array((string) $body['payment_status'], ['unpaid', 'paid', 'refunded'], true)) {
            $patch['payment_status'] = (string) $body['payment_status'];
        }
        if (array_key_exists('notes', $body)) {
            $patch['notes'] = trim((string) $body['notes']);
        }

        $oldStatus = (string) ($cur['status'] ?? '');
        $wasReserved = !empty($cur['stock_reserved']);
        $oiRes = SupabaseClient::request('GET', '/rest/v1/shop_order_items?order_id=eq.' . rawurlencode($oid));
        $items = ($oiRes['ok'] && is_array($oiRes['data'])) ? $oiRes['data'] : [];

        // Stock state machine
        if ($newStatus === 'cancelled' && $oldStatus !== 'cancelled' && $wasReserved) {
            tbt_shop_apply_stock_change($items, 'release');
            $patch['stock_reserved'] = false;
        } elseif ($newStatus === 'fulfilled' && $oldStatus !== 'fulfilled' && $wasReserved) {
            tbt_shop_apply_stock_change($items, 'fulfill');
            $patch['stock_reserved'] = false;
        } elseif (in_array($newStatus, ['inquiry', 'draft', 'confirmed', 'ready'], true) && !$wasReserved && $oldStatus === 'cancelled') {
            tbt_shop_apply_stock_change($items, 'reserve');
            $patch['stock_reserved'] = true;
        }

        $res = SupabaseClient::request('PATCH', '/rest/v1/shop_orders?id=eq.' . rawurlencode($oid), $patch, ['Prefer' => 'return=representation']);
        if (!$res['ok'] || empty($res['data'][0])) {
            send_json(500, ['error' => 'Bestellung konnte nicht aktualisiert werden.']);
        }
        send_json(200, ['ok' => true, 'order' => $res['data'][0]]);
    }

    send_json(404, ['error' => 'API route not found']);
}

// ── Route dispatch ──────────────────────────────────────────────────────────
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$rawUri = $_SERVER['REQUEST_URI'] ?? '/';
$pathname = parse_url($rawUri, PHP_URL_PATH) ?: '/';
$pathname = $pathname !== '/' ? rtrim($pathname, '/') : '/';

if (str_starts_with($pathname, '/api/')) {
    handle_api($method, $pathname);
}

$pageRoutes = [
    '/' => 'index.html',
    '/blog' => 'blog.html',
    '/login' => 'login.html',
    '/beitreten' => 'beitreten.html',
    '/dashboard' => 'dashboard.html',
    '/scan' => 'scan.html',
    '/admin' => 'admin.html',
    '/admin/dashboard' => 'admin.html',
    '/admin/members' => 'admin.html',
    '/admin/mitglieder' => 'admin.html',
    '/admin/training' => 'admin.html',
    '/admin/checkin' => 'admin.html',
    '/admin/team' => 'admin.html',
    '/admin/finance' => 'admin.html',
    '/admin/shop' => 'admin.html',
    '/admin/tournaments' => 'admin.html',
    '/admin/communication' => 'admin.html',
    '/admin/analytics' => 'admin.html',
    '/admin/settings' => 'admin.html',
    '/turnier' => 'turnier.html',
    '/events' => 'turnier.html',
    '/turnier/anmeldung' => 'turnier-anmeldung.html',
    '/training' => 'training.html',
    '/mitgliedschaft' => 'mitgliedschaft.html',
    '/ueber-uns' => 'ueber-uns.html',
    '/kontakt' => 'kontakt.html',
    '/shop' => 'shop.html',
];

if (isset($pageRoutes[$pathname])) {
    // Shop switch (gym_settings.data->shop_enabled): keep the catalogue data,
    // only the public page is closed until the club reopens it.
    if ($pathname === '/shop' && !tbt_shop_enabled()) {
        header('Location: /', true, 302);
        exit;
    }
    if (in_array($pathname, ['/turnier', '/events', '/turnier/anmeldung'], true) && !tbt_tournaments_enabled()) {
        header('Location: /', true, 302);
        exit;
    }
    serve_html($pageRoutes[$pathname]);
}

if (preg_match('#^/blog/([a-zA-Z0-9_-]+)$#', $pathname, $m) === 1) {
    serve_blog_post_html($m[1]);
}

// Return a real 404 for unknown paths / missing assets
http_response_code(404);
header('Content-Type: text/plain; charset=utf-8');
echo 'Not Found';
