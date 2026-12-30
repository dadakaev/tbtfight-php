<?php
declare(strict_types=1);

/**
 * Automated Unit & Regression Test Suite (no production DB touched).
 * Run: docker run --rm -v /opt/tbtfight/php:/app:ro tbt-php:latest php /app/tests/run_tests.php
 */

putenv('CHECKIN_SECRET=unit-test-secret-do-not-use-in-prod-12345');
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../lib/supabase.php';
require_once __DIR__ . '/../lib/checkin.php';
require_once __DIR__ . '/../lib/theme.php';
require_once __DIR__ . '/../lib/permissions.php';

$pass = 0;
$fail = 0;

function check(string $name, bool $cond, string $detail = ''): void
{
    global $pass, $fail;
    if ($cond) {
        $pass++;
        echo "[PASS] {$name}\n";
    } else {
        $fail++;
        echo "[FAIL] {$name}" . ($detail !== '' ? " — {$detail}" : '') . "\n";
    }
}

// 1. Invite code hardening
$c1 = SupabaseClient::generateInviteCode();
$c2 = SupabaseClient::generateInviteCode();
check('invite code has 8-char suffix', preg_match('/^[A-Z0-9]+-[A-HJ-NP-Z2-9]{8}$/', $c1) === 1, $c1);
check('invite codes are unique', $c1 !== $c2, "{$c1} vs {$c2}");

// 2. Check-in HMAC token verification
$tok = tbt_generate_checkin_token('session-abc-123');
check('valid checkin token verifies', tbt_verify_checkin_token($tok) === 'session-abc-123');
check('tampered checkin token rejected', tbt_verify_checkin_token($tok . 'x') === null);
check('empty checkin token rejected', tbt_verify_checkin_token('') === null);
$expiredWin = tbt_current_window() - 5;
$expiredTok = 'session-abc-123.' . $expiredWin . '.' . tbt_sign_token('session-abc-123', $expiredWin);
check('expired checkin token rejected', tbt_verify_checkin_token($expiredTok) === null);

// 3. Dock default & preservation of existing user configs
$defaultDock = tbt_resolve_admin_dock(null);
check('default dock matches Master Plan', $defaultDock === ['dashboard', 'members', 'checkin', 'training'], json_encode($defaultDock));
$customDock = tbt_resolve_admin_dock(['members', 'checkin', 'payments', 'turnier']);
check('existing custom dock preserved', $customDock === ['members', 'checkin', 'payments', 'turnier'], json_encode($customDock));
$filteredDock = tbt_resolve_admin_dock(['invalid_key', 'shop', 'shop', 'blog', 'trainers', 'settings', 'dashboard']);
check('dock filters invalid/dupes and caps at 5', $filteredDock === ['shop', 'blog', 'trainers', 'settings', 'dashboard'], json_encode($filteredDock));

// 4. Role & granular permission matrix (PERM-001)
$owner = ['role' => 'owner'];
$dev = ['role' => 'developer'];
$trainer = ['role' => 'trainer'];
$coach = ['role' => 'coach'];
$member = ['role' => 'member'];
$multi = ['role' => 'member', 'roles' => ['referee']];

check('owner has finance.read', tbt_has_permission($owner, 'finance.read'));
check('owner has roles.manage', tbt_has_permission($owner, 'roles.manage'));
check('developer has finance.confirm', tbt_has_permission($dev, 'finance.confirm'));
check('trainer has training.create', tbt_has_permission($trainer, 'training.create'));
check('trainer lacks finance.read', !tbt_has_permission($trainer, 'finance.read'));
check('coach lacks members.create', !tbt_has_permission($coach, 'members.create'));
check('coach lacks settings.manage', !tbt_has_permission($coach, 'settings.manage'));
check('member lacks attendance.read', !tbt_has_permission($member, 'attendance.read'));
check('multi-role member+referee has tournaments.live', tbt_has_permission($multi, 'tournaments.live'));
check('multi-role member+referee lacks finance.read', !tbt_has_permission($multi, 'finance.read'));

// 5. Legacy SupabaseClient::isStaff/isOwner compatibility
check('isStaff(trainer) true', SupabaseClient::isStaff($trainer));
check('isOwner(trainer) false', !SupabaseClient::isOwner($trainer));
check('isOwner(owner) true', SupabaseClient::isOwner($owner));
check('isStaff(member) false', !SupabaseClient::isStaff($member));

// 6. Rate-limit logic smoke check (in-memory bucket simulation via index.php file)
$idxSrc = file_get_contents(__DIR__ . '/../index.php') ?: '';
check('index.php rate-limits /api/invite/claim', str_contains($idxSrc, "tbt_rate_limit('invite_claim'"));
check('index.php rate-limits /api/signup', str_contains($idxSrc, "tbt_rate_limit('signup'"));
check('index.php rate-limits /api/shop/orders', str_contains($idxSrc, "tbt_rate_limit('shop_order'"));
check('index.php rate-limits /api/shop/coupon/check', str_contains($idxSrc, "tbt_rate_limit('shop_coupon'"));
check('index.php rate-limits /api/admin/search', str_contains($idxSrc, "tbt_rate_limit('admin_search'"));

// 7. Route compatibility check
foreach (['/admin', '/admin/dashboard', '/admin/members', '/admin/mitglieder', '/admin/training', '/admin/checkin', '/admin/team', '/admin/finance', '/admin/shop', '/admin/tournaments', '/admin/communication', '/admin/analytics', '/admin/settings'] as $route) {
    check("route exists: {$route}", str_contains($idxSrc, "'{$route}' => 'admin.html'"));
}

// 8. Login-Methode im Login-Log (Google OAuth vs. Passwort)
require_once __DIR__ . '/../lib/sheets.php';
check('login method oauth normalised', tbt_login_method('oauth') === 'oauth');
check('login method OAuth (case) normalised', tbt_login_method('  OAUTH ') === 'oauth');
check('login method password kept', tbt_login_method('password') === 'password');
check('login method missing falls back to password', tbt_login_method(null) === 'password');
check('login method empty falls back to password', tbt_login_method('') === 'password');
check('login method unknown falls back to password', tbt_login_method('google; drop') === 'password');
check('login method non-string falls back to password', tbt_login_method(['oauth']) === 'password');
check('index.php log-login uses tbt_login_method', str_contains($idxSrc, 'tbt_login_method($loginBody'));

// 9. Design ist fest auf Noir Dunkel (nur ein Preset, keine Farb-Anpassung)
$presets = tbt_theme_presets();
check('only one theme preset exists', array_keys($presets) === ['mono-dark'], implode(',', array_keys($presets)));
$resolved = tbt_resolve_theme(['preset' => 'vintage', 'bg' => '#FFFFFF', 'accent' => '#000000', 'grayscalePhotos' => true, 'adminDock' => ['members', 'checkin']]);
check('resolve theme ignores stored preset and colours',
    $resolved['preset'] === 'mono-dark' && $resolved['bg'] === '#09090B' && $resolved['accent'] === '#F4F4F5' && $resolved['grayscalePhotos'] === false,
    json_encode($resolved));
check('resolve theme keeps admin dock order', $resolved['adminDock'] === ['members', 'checkin'], json_encode($resolved['adminDock'] ?? null));
check('resolve theme without data falls back to mono-dark', tbt_resolve_theme(null)['bg'] === '#09090B');
$themeTag = tbt_build_theme_style_tag(tbt_resolve_theme(null));
check('theme style tag always emitted with Noir Dunkel colours',
    str_contains($themeTag, '--bg: #09090B') && str_contains($themeTag, '#F4F4F5'));

// 10. Kein versteckter Design-Umschalter (?design=…) mehr
check('index.php kennt keinen design-URL-Schalter mehr',
    !str_contains($idxSrc, 'tbt_mobile_style') && !str_contains($idxSrc, 'tbtMobStyle'));
$themeSrc = file_get_contents(__DIR__ . '/../lib/theme.php') ?: '';
check('theme.php hat keinen old-school-Zweig mehr',
    !str_contains($themeSrc, 'tbt_mobile_style_class') && !str_contains($themeSrc, 'tbt-mobile-oldschool'));
$cssMobile = file_get_contents(__DIR__ . '/../assets/mobile-modern.css') ?: '';
$cssStyles = file_get_contents(__DIR__ . '/../assets/styles.css') ?: '';
check('CSS enthält keine old-school-/Switcher-Reste',
    !str_contains($cssMobile, 'tbt-mobile-oldschool')
    && !str_contains($cssMobile, 'mob-style-switch-btn')
    && !str_contains($cssStyles, 'mob-style-switch-btn'));
check('mobile-modern.css bleibt strukturell intakt',
    substr_count($cssMobile, '{') === substr_count($cssMobile, '}'));

// 11. Alle Seiten laden Fonts selbst gehostet
$googlePages = [];
$fontlessPages = [];
foreach (glob(__DIR__ . '/../*.html') ?: [] as $htmlFile) {
    $markup = (string) file_get_contents($htmlFile);
    if (str_contains($markup, 'fonts.googleapis.com') || str_contains($markup, 'fonts.gstatic.com')) {
        $googlePages[] = basename($htmlFile);
    }
    if (!str_contains($markup, '/assets/fonts.css')) {
        $fontlessPages[] = basename($htmlFile);
    }
}
check('keine Seite lädt Fonts von fonts.googleapis.com', $googlePages === [], implode(', ', $googlePages));
check('jede Seite bindet /assets/fonts.css ein', $fontlessPages === [], implode(', ', $fontlessPages));
$fontsCss = (string) file_get_contents(__DIR__ . '/../assets/fonts.css');
check('Inter deckt 400–800 ab (Unterseiten nutzen Inter 800)', str_contains($fontsCss, 'font-weight: 400 800;'));

echo "\nSUMMARY: {$pass} passed, {$fail} failed\n";
exit($fail > 0 ? 1 : 0);
