<?php
declare(strict_types=1);

/**
 * Curated & customizable site themes stored in gym_settings.theme.
 */

/**
 * @return array<string, array<string, mixed>>
 */
function tbt_theme_presets(): array
{
    return [
        'vintage' => [
            'id' => 'vintage',
            'label' => 'Vintage Hell (Live-Standard)',
            'desc' => 'Bisheriges helles Pergament & Fight-Rot',
            'bg' => '#E8DEC8',
            'surface' => '#DFD3BC',
            'surfaceAlt' => '#F3ECE0',
            'text' => '#24201C',
            'accent' => '#A6261E',
            'border' => '#8C7A5B',
            'chrome' => '#1E1E1E',
            'grayscalePhotos' => false,
        ],
        'mono-light' => [
            'id' => 'mono-light',
            'label' => 'Schwarz-Weiß Hell',
            'desc' => 'Editorial Hell (Farbfotos)',
            'bg' => '#F4F4F2',
            'surface' => '#E8E8E5',
            'surfaceAlt' => '#FFFFFF',
            'text' => '#141413',
            'accent' => '#18181B',
            'border' => '#9E9E98',
            'chrome' => '#141413',
            'grayscalePhotos' => false,
        ],
        'mono-dark' => [
            'id' => 'mono-dark',
            'label' => 'Noir Dunkel (Neues Design)',
            'desc' => 'Mattschwarz mit Farbfotos & roten CTAs',
            'bg' => '#09090B',
            'surface' => '#141416',
            'surfaceAlt' => '#1C1C20',
            'text' => '#FFFFFF',
            'accent' => '#F4F4F5',
            'border' => '#3F3F46',
            'chrome' => '#09090B',
            'grayscalePhotos' => false,
        ],
        'fight-dark' => [
            'id' => 'fight-dark',
            'label' => 'TBT Dunkel & Rot',
            'desc' => 'Dunkles Studio mit rotem Akzent',
            'bg' => '#101114',
            'surface' => '#191B20',
            'surfaceAlt' => '#23262C',
            'text' => '#F3EFE6',
            'accent' => '#B91C2B',
            'border' => '#443E37',
            'chrome' => '#0A0B0D',
            'grayscalePhotos' => false,
        ],
    ];
}

function tbt_normalize_hex(mixed $val, string $fallback): string
{
    $s = strtoupper(trim((string) ($val ?? '')));
    if (preg_match('/^#[0-9A-F]{6}$/', $s) === 1) {
        return $s;
    }
    return strtoupper($fallback);
}

/**
 * @return array{int, int, int}
 */
function tbt_hex_to_rgb(string $hex): array
{
    $h = ltrim($hex, '#');
    if (strlen($h) !== 6) {
        return [36, 32, 28];
    }
    return [
        hexdec(substr($h, 0, 2)),
        hexdec(substr($h, 2, 2)),
        hexdec(substr($h, 4, 2)),
    ];
}

function tbt_relative_luminance(string $hex): float
{
    [$r, $g, $b] = tbt_hex_to_rgb($hex);
    $conv = static function (int $c): float {
        $s = $c / 255.0;
        return $s <= 0.03928 ? ($s / 12.92) : pow(($s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * $conv($r) + 0.7152 * $conv($g) + 0.0722 * $conv($b);
}

function tbt_is_dark_hex(string $hex): bool
{
    return tbt_relative_luminance($hex) < 0.36;
}

function tbt_mix_hex(string $hexA, string $hexB, float $t): string
{
    $t = max(0.0, min(1.0, $t));
    [$r1, $g1, $b1] = tbt_hex_to_rgb($hexA);
    [$r2, $g2, $b2] = tbt_hex_to_rgb($hexB);
    $r = (int) round($r1 + ($r2 - $r1) * $t);
    $g = (int) round($g1 + ($g2 - $g1) * $t);
    $b = (int) round($b1 + ($b2 - $b1) * $t);
    return sprintf('#%02X%02X%02X', $r, $g, $b);
}

/**
 * @param mixed $raw
 * @return array<int, string>
 */
function tbt_resolve_admin_dock(mixed $raw): array
{
    $allowed = ['dashboard', 'members', 'checkin', 'training', 'payments', 'turnier', 'blog', 'shop', 'trainers', 'analytics', 'settings'];
    $defaultDock = ['dashboard', 'members', 'checkin', 'training'];
    if (!is_array($raw) || empty($raw)) {
        return $defaultDock;
    }
    $out = [];
    foreach ($raw as $item) {
        $key = strtolower(trim((string) $item));
        if (in_array($key, $allowed, true) && !in_array($key, $out, true)) {
            $out[] = $key;
        }
        if (count($out) >= 5) {
            break;
        }
    }
    return !empty($out) ? $out : $defaultDock;
}

/**
 * @param mixed $raw
 * @return array<string, mixed>
 */
function tbt_resolve_theme(mixed $raw): array
{
    $presets = tbt_theme_presets();
    $base = $presets['vintage'];

    // Single unified mobile design (modern) — prevents dual-style flashing
    $mobileStyle = 'modern';
    $adminDock = tbt_resolve_admin_dock(is_array($raw) ? ($raw['adminDock'] ?? null) : null);

    if (!is_array($raw) || empty($raw['preset'])) {
        $base['mobileStyle'] = $mobileStyle;
        $base['adminDock'] = $adminDock;
        return $base;
    }

    $presetId = strtolower(trim((string) $raw['preset']));
    if ($presetId !== 'custom' && isset($presets[$presetId])) {
        $base = $presets[$presetId];
    } elseif ($presetId !== 'custom') {
        $base['mobileStyle'] = $mobileStyle;
        $base['adminDock'] = $adminDock;
        return $base;
    } else {
        $base['id'] = 'custom';
        $base['label'] = 'Benutzerdefiniert';
    }

    $bg = tbt_normalize_hex($raw['bg'] ?? null, (string) $base['bg']);
    $surface = tbt_normalize_hex($raw['surface'] ?? null, (string) $base['surface']);
    $surfaceAlt = tbt_normalize_hex($raw['surfaceAlt'] ?? null, (string) $base['surfaceAlt']);
    $text = tbt_normalize_hex($raw['text'] ?? null, (string) $base['text']);
    $accent = tbt_normalize_hex($raw['accent'] ?? null, (string) $base['accent']);
    $border = tbt_normalize_hex($raw['border'] ?? null, (string) $base['border']);
    $chrome = tbt_normalize_hex($raw['chrome'] ?? null, (string) $base['chrome']);
    $grayscalePhotos = array_key_exists('grayscalePhotos', $raw)
        ? (bool) $raw['grayscalePhotos']
        : (bool) $base['grayscalePhotos'];

    $isPresetUnchanged = ($presetId !== 'custom')
        && $bg === strtoupper((string) $base['bg'])
        && $surface === strtoupper((string) $base['surface'])
        && $surfaceAlt === strtoupper((string) $base['surfaceAlt'])
        && $text === strtoupper((string) $base['text'])
        && $accent === strtoupper((string) $base['accent'])
        && $border === strtoupper((string) $base['border'])
        && $chrome === strtoupper((string) $base['chrome'])
        && $grayscalePhotos === (bool) $base['grayscalePhotos'];

    return [
        'preset' => $isPresetUnchanged ? $presetId : ($presetId === 'vintage' ? 'custom' : $presetId),
        'mobileStyle' => $mobileStyle,
        'adminDock' => $adminDock,
        'bg' => $bg,
        'surface' => $surface,
        'surfaceAlt' => $surfaceAlt,
        'text' => $text,
        'accent' => $accent,
        'border' => $border,
        'chrome' => $chrome,
        'grayscalePhotos' => $grayscalePhotos,
        'customized' => !$isPresetUnchanged,
    ];
}

function tbt_mobile_style_class(array $theme): string
{
    return (($theme['mobileStyle'] ?? 'modern') === 'old-school')
        ? 'tbt-mobile-oldschool'
        : 'tbt-mobile-modern';
}

function tbt_theme_cache_path(): string
{
    return sys_get_temp_dir() . '/tbt_theme_cache_v1.json';
}

/**
 * @return array<string, mixed>
 */
function tbt_get_active_theme(): array
{
    static $memTheme = null;
    if ($memTheme !== null) {
        return $memTheme;
    }

    $cacheFile = tbt_theme_cache_path();
    $staleCache = null;
    if (is_file($cacheFile)) {
        $rawCache = @file_get_contents($cacheFile);
        if (is_string($rawCache) && $rawCache !== '') {
            $decoded = json_decode($rawCache, true);
            if (is_array($decoded)) {
                $staleCache = $decoded;
                if ((time() - (int) @filemtime($cacheFile)) < 60) {
                    $memTheme = tbt_resolve_theme($decoded);
                    return $memTheme;
                }
            }
        }
    }

    $gymId = tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=theme&limit=1'
    );
    $rawTheme = ($res['ok'] && is_array($res['data']) && !empty($res['data'][0]['theme']))
        ? $res['data'][0]['theme']
        : null;

    if (is_array($rawTheme)) {
        @file_put_contents($cacheFile, json_encode($rawTheme, JSON_UNESCAPED_SLASHES));
        $memTheme = tbt_resolve_theme($rawTheme);
        return $memTheme;
    }

    // Never flash back to vintage default if we have a last-known-good cached theme
    $memTheme = tbt_resolve_theme($staleCache);
    return $memTheme;
}

/**
 * @param array<string, mixed> $theme
 */
function tbt_save_active_theme(array $theme): bool
{
    $gymId = tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'PATCH',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=gym_id,theme',
        ['theme' => $theme, 'updated_at' => gmdate('c')],
        ['Prefer' => 'return=representation']
    );
    if (!$res['ok']) {
        return false;
    }
    @file_put_contents(tbt_theme_cache_path(), json_encode($theme, JSON_UNESCAPED_SLASHES));
    return true;
}

/**
 * @param array<string, mixed> $theme
 */
function tbt_build_theme_style_tag(array $theme): string
{
    $preset = (string) ($theme['preset'] ?? 'vintage');
    $grayscale = !empty($theme['grayscalePhotos']);
    if ($preset === 'vintage' && empty($theme['customized']) && !$grayscale) {
        return '';
    }

    $bg = tbt_normalize_hex($theme['bg'] ?? null, '#E8DEC8');
    $surface = tbt_normalize_hex($theme['surface'] ?? null, '#DFD3BC');
    $surfaceAlt = tbt_normalize_hex($theme['surfaceAlt'] ?? null, '#F3ECE0');
    $text = tbt_normalize_hex($theme['text'] ?? null, '#24201C');
    $accent = tbt_normalize_hex($theme['accent'] ?? null, '#A6261E');
    $border = tbt_normalize_hex($theme['border'] ?? null, '#8C7A5B');
    $chrome = tbt_normalize_hex($theme['chrome'] ?? null, '#1E1E1E');

    $isDarkBg = tbt_is_dark_hex($bg);
    $isDarkAccent = tbt_is_dark_hex($accent);
    $isDarkChrome = tbt_is_dark_hex($chrome);

    $muted = tbt_mix_hex($text, $bg, 0.34);
    $accentHover = $isDarkAccent ? tbt_mix_hex($accent, '#FFFFFF', 0.14) : tbt_mix_hex($accent, '#000000', 0.16);
    $accentText = $isDarkAccent ? '#F8F8F6' : '#111111';
    $accentDot = $isDarkAccent ? '#FFFFFF' : '#B91C2B';
    $chromeText = $isDarkChrome ? '#F2F2EE' : '#141413';
    $chromeMuted = $isDarkChrome ? '#B8B8B2' : '#4A4A46';
    $surfaceEven = tbt_mix_hex($surfaceAlt, $surface, 0.45);
    $surfaceHover = tbt_mix_hex($surfaceAlt, $surface, 0.72);
    $borderStrong = $isDarkBg ? tbt_mix_hex($border, '#FFFFFF', 0.18) : tbt_mix_hex($border, '#000000', 0.25);
    $secondaryBand = ($preset === 'mono-light' || $preset === 'mono-dark')
        ? ($isDarkBg ? '#2B2E33' : '#2E2E2C')
        : ($isDarkBg ? '#263445' : '#36495E');
    $goldSignal = ($preset === 'mono-light' || $preset === 'mono-dark')
        ? $text
        : ($isDarkBg ? '#D4B05A' : '#6B5118');
    $progPriceColor = ($isDarkBg && tbt_relative_luminance($accent) < 0.22)
        ? tbt_mix_hex($accent, '#FFFFFF', 0.48)
        : $accent;
    $redTextSignal = $isDarkBg
        ? ($preset === 'mono-dark' ? '#FCA5A5' : (tbt_relative_luminance($accent) < 0.28 ? tbt_mix_hex($accent, '#FFFFFF', 0.52) : $accent))
        : (tbt_relative_luminance($accent) > 0.35 ? '#A6261E' : $accent);
    $greenSignal = $isDarkBg ? '#6EE7B7' : '#0F5C29';
    $blueSignal = $isDarkBg ? '#93C5FD' : '#1D4ED8';
    $badgeActiveBg = $accentText;
    $badgeActiveColor = $isDarkAccent ? $accent : '#111111';
    $heroAccent = ($preset === 'mono-light' || $preset === 'mono-dark')
        ? '#FFFFFF'
        : ($isDarkAccent ? tbt_mix_hex($accent, '#FFFFFF', 0.28) : $accent);

    $isMono = ($preset === 'mono-light' || $preset === 'mono-dark');
    $stampBg = $isMono ? 'rgba(255,255,255,0.96)' : 'rgba(232,222,200,0.92)';
    $stampInk = $isMono ? '#111113' : $accent;
    $stampText = $isMono ? '#FFFFFF' : $bg;

    $grayscaleCss = $grayscale
        ? "\n.hero-photo-card img, .hero-bg-img, .program-img, .prog-card-media img, .product-media img, .blog-cover-img, .journal-thumb { filter: grayscale(100%) contrast(1.1) brightness(0.84) !important; }"
        : "\n.hero-photo-card img { filter: contrast(1.04) brightness(0.9) !important; }\n.prog-card-media img, .product-media img, .blog-cover-img, .journal-thumb { filter: none !important; }";

    $monoNoirCss = ($preset === 'mono-dark')
        ? "\n.site-header, .site-header--belt { border-bottom: 1px solid rgba(255,255,255,0.22) !important; box-shadow: 0 2px 10px rgba(0,0,0,0.45) !important; }
.header-belt-buckle { border: 1.5px solid rgba(255,255,255,0.82) !important; }
.menu-toggle, .icon-btn, .cart-btn { background: #141416 !important; border: 1px solid rgba(255,255,255,0.34) !important; color: #FFFFFF !important; border-radius: 4px !important; }
.cart-count { background: #FFFFFF !important; color: #111111 !important; border-radius: 3px !important; }
.hero-label { background: rgba(17,17,19,0.92) !important; color: #FFFFFF !important; border: 1px solid rgba(255,255,255,0.45) !important; border-radius: 4px !important; }
.hero-label::before, .hero-label::after { color: #FFFFFF !important; }
.hero-photo-card { border: 2px solid rgba(255,255,255,0.88) !important; outline: none !important; border-radius: 6px !important; box-shadow: 0 12px 28px rgba(0,0,0,0.6) !important; }
.hero-photo-overlay--main { background: linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.52) 55%, rgba(0,0,0,0.2) 100%) !important; }
.hero-vs { background: rgba(17,17,19,0.92) !important; color: #FFFFFF !important; border: 1.5px solid rgba(255,255,255,0.82) !important; }
.live-status-bar { background: rgba(14,14,16,0.92) !important; border: 1px solid rgba(255,255,255,0.28) !important; color: #F4F4F2 !important; backdrop-filter: blur(10px); }
.live-status-bar .live-dot { background: #B91C2B !important; }
.btn-red, .admin-page .btn-red, .site-header a.btn-red, .login-submit-btn { background: #B91C2B !important; color: #FFFFFF !important; border-color: #841D17 !important; }
.btn-red:hover, .admin-page .btn-red:hover, .site-header a.btn-red:hover, .login-submit-btn:hover { background: #991623 !important; }
.product-card .btn-red { background: #F4F4F5 !important; color: #111111 !important; border-color: #626267 !important; }
.product-card .btn-red:hover { background: #B91C2B !important; color: #FFFFFF !important; border-color: #841D17 !important; }"
        : '';

    $whiteBtnBg = $isDarkBg ? '#F4F4F5' : $bg;
    $whiteBtnText = $isDarkBg ? '#111111' : $text;
    $darkBtnBg = $isDarkBg ? '#F4F4F5' : '#1E1E1E';
    $darkBtnText = $isDarkBg ? '#111111' : '#FFFFFF';
    $darkBtnHover = $isDarkBg ? '#FFFFFF' : '#2E2E2C';

    $bodyBgImage = $isDarkBg
        ? 'none'
        : 'radial-gradient(ellipse at 20% 0%, rgba(255,255,255,0.28), transparent 60%)';

    return "<style id=\"tbt-custom-theme\">
:root {
  --stamp-bg: {$stampBg};
  --stamp-ink: {$stampInk};
  --stamp-text: {$stampText};
  --bg-parchment: {$bg};
  --bg-card: {$surface};
  --bg-card-soft: {$surface};
  --accent-red: {$accent};
  --accent-red-dark: {$accentHover};
  --accent-blue: {$secondaryBand};
  --bg-dark-steel: {$chrome};
  --bg-footer: {$chrome};
  --text-primary: {$text};
  --text-muted: {$muted};
  --text-light: #F4F4F2;
  --border-ink: {$border};
  --bg: {$bg};
  --surface: {$surfaceAlt};
  --surface-2: {$surface};
  --text: {$text};
  --muted: {$muted};
  --border: {$border};
  --border-strong: {$borderStrong};
  --red: {$accent};
  --red-hover: {$accentHover};
  --red-text: {$redTextSignal};
  --on-accent: {$accentText};
  --gold: {$goldSignal};
  --gold-light: {$goldSignal};
}
html, body {
  background-color: {$bg} !important;
  background-image: {$bodyBgImage} !important;
  color: {$text} !important;
}
.hero-photo-overlay--main h1,
.hero-photo-overlay--main .hero-sub {
  color: #F4F4F2 !important;
}
.hero-photo-overlay--main h1 .accent-red {
  color: {$heroAccent} !important;
}
.prog-card-body h3 {
  background: {$secondaryBand} !important;
  color: #F4F4F2 !important;
}
.prog-meta strong {
  color: {$progPriceColor} !important;
  border-color: {$progPriceColor} !important;
  background: {$surfaceAlt} !important;
}
.site-header, .site-header--belt, .site-footer {
  background: {$chrome} !important;
  color: {$chromeText} !important;
  border-color: {$borderStrong} !important;
}
.site-header a:not(.btn):not(.header-belt-buckle), .site-footer a, .footer-links a, .footer-brand strong, .site-footer h4, .site-footer strong {
  color: {$chromeText} !important;
}
.main-nav a, .footer-copy, .footer-links strong, .site-footer, .site-footer p, .site-footer li, .footer-bottom, .footer-bottom span {
  color: {$chromeMuted} !important;
}
.header-belt-buckle {
  background: {$chrome} !important;
  border-color: {$border} !important;
  color: {$chromeText} !important;
}
.admin-nav-ticket, .login-back-ticket, .login-list-btn {
  background: {$chrome} !important;
  color: {$chromeText} !important;
  border-color: {$border} !important;
}
.section-surface {
  background: {$surface} !important;
  border-color: {$border} !important;
}
.card, .admin-page .card, .price-card, .prog-card, .matchup-board, .product-card, .vintage-divider-ribbon {
  background: {$surface} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.price-card::before, .price-card::after {
  background: {$surface} !important;
  border-color: {$borderStrong} !important;
}
.price-card.featured {
  background: {$chrome} !important;
  color: {$chromeText} !important;
  border-color: {$borderStrong} !important;
  border-top-color: {$accent} !important;
  outline-color: {$border} !important;
}
.price-card.featured .small, .price-card.featured .muted, .price-card.featured .price-big span {
  color: {$chromeMuted} !important;
}
.price-card.featured .price-big, .price-card.featured .check-list li {
  color: {$chromeText} !important;
}
.matchup-card, .blog-admin-preview, .admin-page .card-collapse-chevron, .blog-empty-box, .blog-card, .blog-entry-card, .journal-lead, .journal-side-item, .journal-side-promo, .product-tag, .blog-tag-chip {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.blog-featured-banner {
  background: {$surface} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.blog-hero {
  border-bottom-color: {$borderStrong} !important;
}
.blog-hero-eyebrow, .journal-read-more, .article-body a, .article-back-link:hover, .blog-entry-card h3 a:hover {
  color: {$progPriceColor} !important;
}
.blog-hero-lead, .blog-meta-line, .blog-featured-copy p, .blog-entry-card p, .journal-lead-body p, .journal-side-item p, .journal-side-promo p, .article-excerpt {
  color: {$muted} !important;
}
.blog-entry-card h3, .blog-entry-card h3 a, .blog-featured-copy h2, .article-header h1, .article-back-link, .article-body, .article-body h2, .article-body h3 {
  color: {$text} !important;
}
.journal-lead:hover, .journal-side-item:hover, .blog-entry-card:hover {
  background: {$surfaceHover} !important;
  border-color: {$accent} !important;
}
.article-body blockquote {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-left-color: {$accent} !important;
}
.article-body blockquote p {
  color: {$text} !important;
}
.article-share-bar, .article-header, .article-body h2, .blog-rule {
  border-color: {$borderStrong} !important;
}
.article-cta-box {
  background: {$chrome} !important;
  color: {$chromeText} !important;
  border-color: {$borderStrong} !important;
  border-left-color: {$accent} !important;
}
.article-cta-box h2 {
  color: {$chromeText} !important;
}
.article-cta-box p {
  color: {$chromeMuted} !important;
}
.cart-drawer {
  background: {$bg} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.cart-head, .cart-foot, .cart-row {
  border-color: {$borderStrong} !important;
}
.icon-close, .cart-qty button {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border: 1px solid {$borderStrong} !important;
}
.spotlight {
  --spotlight-bg: {$chrome};
  --spotlight-label-dot: {$accentDot};
  background: {$chrome} !important;
  color: {$chromeText} !important;
}
.spotlight h2, .spotlight h4, .spotlight .trainer-team-heading, .spotlight p, .spotlight .spotlight-achievements li, .spotlight .trainer-achievements li, .spotlight .trainer-team-links a {
  color: {$chromeText} !important;
}
.spotlight-label, .trainer-team-role, .matchup-bar-red, .blog-cat-stamp {
  background: {$accent} !important;
  color: {$accentText} !important;
}
.spotlight-achievements li::before, .trainer-achievements li::before {
  color: {$accent} !important;
}
.matchup-bar-blue {
  background: {$secondaryBand} !important;
  color: #F4F4F2 !important;
}
.btn-red, .admin-page .btn-red, .site-header a.btn-red {
  background: {$accent} !important;
  color: {$accentText} !important;
  border-color: {$accentHover} !important;
}
.btn-red:hover, .admin-page .btn-red:hover {
  background: {$accentHover} !important;
}
.btn-white {
  background: {$whiteBtnBg} !important;
  color: {$whiteBtnText} !important;
  border-color: {$borderStrong} !important;
}
.btn-dark, .btn-gold {
  background: {$darkBtnBg} !important;
  color: {$darkBtnText} !important;
  border: 2px solid {$borderStrong} !important;
}
.btn-dark:hover, .btn-gold:hover {
  background: {$darkBtnHover} !important;
}
.btn-ghost {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.filter-btn,
.blog-filter-btn {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.blog-filter-btn:hover {
  border-color: {$accent} !important;
}
.filter-btn.active,
.blog-filter-btn.is-active,
.blog-filter-btn[aria-pressed=\"true\"],
.mobile-lang-switch button.active,
.lang-switch button.active {
  background: {$accent} !important;
  color: {$accentText} !important;
  border-color: {$accentHover} !important;
}
.mobile-lang-switch button {
  background: {$chrome} !important;
  color: {$chromeMuted} !important;
}
.admin-page main::before {
  border-color: {$borderStrong} !important;
  outline-color: {$accent} !important;
}
.admin-page .page-title::before,
.admin-page .page-title::after {
  color: {$accent} !important;
}
.admin-page .card-accent-red {
  border-top-color: {$accent} !important;
}
.admin-page .card-accent-gold {
  border-top-color: {$goldSignal} !important;
}
.admin-page .admin-kpi-tile,
.admin-page .members-view-toggle,
.admin-page .members-filters-drawer,
.admin-page .checklist-session-bar,
.admin-page .blog-editor-toolbar button,
.admin-page .att-pts-btn,
.admin-page .att-score,
.admin-page .prog-admin-card,
.login-card .filter-btn,
.login-input,
.product-controls select,
.admin-page input:not([type=\"checkbox\"]):not([type=\"color\"]),
.admin-page select,
.admin-page textarea {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.login-input::placeholder,
.admin-page input::placeholder,
.admin-page textarea::placeholder {
  color: {$muted} !important;
  opacity: 1 !important;
}
.admin-page .admin-tab-btn {
  background: {$surface} !important;
  color: {$text} !important;
  border-color: {$border} !important;
}
.admin-page .admin-tab-btn.is-active,
.admin-page .members-view-btn.is-active,
.login-card .filter-btn.active,
.mobile-lang-switch button.active,
.lang-switch button.active {
  background: {$accent} !important;
  color: {$accentText} !important;
  border-color: {$accentHover} !important;
}
.mobile-lang-switch button {
  background: {$chrome} !important;
  color: {$chromeMuted} !important;
}
.admin-page .members-view-btn {
  color: {$text} !important;
  border-right-color: {$border} !important;
}
.admin-page .mcl-list,
.admin-page .mcl-row,
.admin-page .schedule-wrap.is-excel-mode,
.admin-page .schedule-wrap.is-excel-mode .members-responsive-table td {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$border} !important;
}
.admin-page .mcl-row:nth-child(even),
.admin-page .schedule-wrap.is-excel-mode .members-responsive-table tbody tr:nth-child(even) td {
  background: {$surfaceEven} !important;
}
.admin-page .mcl-row.is-expanded,
.admin-page .mcl-details,
.admin-page .schedule-wrap.is-excel-mode .members-responsive-table tbody tr:hover td {
  background: {$surfaceHover} !important;
}
.admin-page .schedule-wrap.is-excel-mode .members-responsive-table th,
.admin-page .schedule-wrap.is-excel-mode .members-responsive-table tfoot td,
.admin-page .schedule-wrap.is-excel-mode .members-responsive-table td.excel-rownum-cell {
  background: {$surface} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.admin-page .mcl-check-btn {
  background: {$surfaceAlt} !important;
  border-color: {$borderStrong} !important;
  color: {$text} !important;
}
.admin-page .mcl-check-btn.is-checked {
  background: {$accent} !important;
  border-color: {$accentHover} !important;
  color: {$accentText} !important;
}
.admin-page .mcl-open-tag {
  background: {$accent} !important;
  color: {$accentText} !important;
}
.admin-page .members-responsive-table tr {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.pill,
.admin-page .pill {
  background: {$surfaceAlt} !important;
  border-color: {$borderStrong} !important;
  color: {$text} !important;
}
.pill-red,
.admin-page .pill-red {
  background: {$surfaceAlt} !important;
  color: {$redTextSignal} !important;
  border-color: {$redTextSignal} !important;
}
.pill-gold,
.admin-page .pill-gold {
  background: {$surfaceAlt} !important;
  color: {$goldSignal} !important;
  border-color: {$goldSignal} !important;
}
.pill-green,
.admin-page .pill-green {
  background: {$surfaceAlt} !important;
  color: {$greenSignal} !important;
  border-color: {$greenSignal} !important;
}
.admin-page .admin-tab-badge {
  background: {$darkBtnBg} !important;
  color: {$darkBtnText} !important;
}
.admin-page .admin-tab-btn.is-active .admin-tab-badge {
  background: {$badgeActiveBg} !important;
  color: {$badgeActiveColor} !important;
}
.att-status-btn,
.tourn-gear-btn,
.tourn-pick-btn,
.tourn-corner-box,
.tourn-podium-card,
.tourn-pin-btn {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.att-status-btn.is-confirm,
.tourn-gear-btn.is-ok {
  color: {$greenSignal} !important;
  border-color: {$greenSignal} !important;
}
.att-status-btn.is-confirm.is-active {
  background: {$greenSignal} !important;
  color: #111111 !important;
  border-color: {$greenSignal} !important;
}
.att-status-btn.is-reject,
.tourn-gear-btn.is-warn {
  color: {$redTextSignal} !important;
  border-color: {$redTextSignal} !important;
}
.att-status-btn.is-reject.is-active {
  background: #B91C2B !important;
  color: #FFFFFF !important;
  border-color: #B91C2B !important;
}
.tourn-corner-box.is-red { border-left-color: {$redTextSignal} !important; }
.tourn-corner-box.is-blue { border-left-color: {$blueSignal} !important; }
.tourn-corner-tag.is-red { color: {$redTextSignal} !important; }
.tourn-corner-tag.is-blue { color: {$blueSignal} !important; }
.tourn-pick-btn.is-selected {
  border-color: {$redTextSignal} !important;
  color: {$redTextSignal} !important;
}
.tourn-pick-btn.is-selected-blue {
  border-color: {$blueSignal} !important;
  color: {$blueSignal} !important;
}
.tourn-pick-btn.is-selected-gold,
.tourn-pin-btn.is-pinned {
  border-color: {$goldSignal} !important;
  color: {$goldSignal} !important;
}
.flat-list-row.att-row-pending {
  border-left-color: {$redTextSignal} !important;
  background: {$surfaceHover} !important;
}
.inline-status {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.inline-status.is-error {
  color: {$redTextSignal} !important;
  border-color: {$redTextSignal} !important;
}
.inline-status.is-ok {
  color: {$greenSignal} !important;
  border-color: {$greenSignal} !important;
}
.tourn-page .tourn-header {
  background: {$chrome} !important;
  border-bottom-color: {$borderStrong} !important;
}
.tourn-page .tourn-logo-link,
.tourn-page .tourn-header .menu-toggle {
  color: {$chromeText} !important;
  background: transparent !important;
  border-color: {$borderStrong} !important;
}
.tourn-page .tourn-account-pill {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.tourn-page .tourn-card {
  background: {$surface} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.tourn-page .tourn-status-badge.is-planned {
  background: {$surfaceAlt} !important;
  color: {$greenSignal} !important;
  border-color: {$greenSignal} !important;
}
.tourn-page .tourn-status-badge.is-live {
  background: {$surfaceAlt} !important;
  color: {$redTextSignal} !important;
  border-color: {$redTextSignal} !important;
}
.tourn-page .tourn-status-badge.is-done {
  background: {$surfaceAlt} !important;
  color: {$goldSignal} !important;
  border-color: {$goldSignal} !important;
}
.tourn-page .tourn-stat-bar,
.tourn-page .tourn-mat-pill,
.tourn-page .tourn-info-banner,
.tourn-page .tourn-search-input,
.tourn-page .tourn-seg {
  border-color: {$borderStrong} !important;
}
.tourn-page .tourn-search-input,
.tourn-page .tourn-seg,
.tourn-page .tourn-info-banner {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
}
.tourn-page .tourn-info-banner,
.tourn-page .tourn-seg-btn {
  color: {$muted} !important;
}
.tourn-page .tourn-seg-btn.is-active {
  background: {$surfaceHover} !important;
  color: {$text} !important;
}
.tourn-page .tourn-search-input::placeholder {
  color: {$muted} !important;
  opacity: 1 !important;
}
.tourn-page .tourn-cta-btn {
  background: #B91C2B !important;
  color: #FFFFFF !important;
  border-color: #991623 !important;
}
@media (max-width: 768px) {
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) {
    background-color: {$bg} !important;
    background-image: none !important;
    color: {$text} !important;
    --mob-bg: {$bg};
    --mob-surface: {$surface};
    --mob-surface-alt: {$surfaceAlt};
    --mob-text: {$text};
    --mob-muted: {$muted};
    --mob-border: {$borderStrong};
    --mob-chrome: {$chrome};
    --mob-chrome-text: {$chromeText};
  }
}
{$monoNoirCss}{$grayscaleCss}
@media (max-width: 768px) {
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .site-header--belt {
    background: {$chrome} !important;
    border-top: none !important;
    border-bottom: 1px solid {$borderStrong} !important;
    box-shadow: none !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .header-belt-buckle {
    background: transparent !important;
    border: none !important;
    box-shadow: none !important;
    border-radius: 0 !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .menu-toggle {
    background: transparent !important;
    border: none !important;
    color: {$chromeText} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .icon-btn,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .cart-btn {
    background: {$surface} !important;
    border: 1px solid {$borderStrong} !important;
    border-radius: 10px !important;
    color: {$text} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .hero-label {
    background: {$surface} !important;
    border: 1px solid {$borderStrong} !important;
    border-radius: 10px !important;
    color: {$text} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .hero-label::before {
    color: {$text} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .hero-photo-card {
    border: 1px solid {$borderStrong} !important;
    border-radius: 16px !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #trainer.spotlight {
    background: transparent !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #trainer .spotlight-grid {
    background: {$surface} !important;
    border-color: {$borderStrong} !important;
    color: {$text} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #trainer .spotlight-label {
    background: {$surfaceAlt} !important;
    border: 1px solid {$borderStrong} !important;
    color: {$text} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #trainer .hero-cta .btn-red {
    background: #B91C2B !important;
    color: #FFFFFF !important;
    border-color: #991623 !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #trainer .hero-cta .btn-outline-white {
    background: {$surfaceAlt} !important;
    border-color: {$borderStrong} !important;
    color: {$text} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #journal .blog-cat-stamp {
    background: {$surfaceAlt} !important;
    color: {$muted} !important;
    border-color: {$borderStrong} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise.section-surface,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #probetraining.section-surface {
    background: transparent !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise .price-card,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise .price-card.featured,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #probetraining .container,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .mob-news-card,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) .mob-plan-card {
    background: {$surface} !important;
    border-color: {$borderStrong} !important;
    color: {$text} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise .price-card.featured .price-big,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise .price-card.featured .check-list li {
    color: {$text} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise .price-card.featured .small,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise .price-card.featured .muted,
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise .price-card.featured .price-big span {
    color: {$muted} !important;
  }
  body.tbt-mobile-modern:not(.tourn-page):not(.admin-page) #preise .price-card .btn {
    background: #B91C2B !important;
    color: #FFFFFF !important;
    border-color: #991623 !important;
  }
}
.kab-dock,
.kab-dock-sheet {
  background: {$surface} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.kab-dock-item {
  color: {$muted} !important;
}
.kab-dock-item.is-active {
  background: {$surfaceHover} !important;
  color: {$text} !important;
  box-shadow: inset 0 -2px 0 {$goldSignal};
}
.kab-dock-sheet-btn {
  color: {$text} !important;
}
.kab-dock-sheet-btn:hover,
.kab-dock-sheet-btn.is-active {
  background: {$surfaceHover} !important;
}
.kab-dock-sheet-sep {
  background: {$borderStrong} !important;
}
@media (max-width: 768px) {
  body.admin-page.tbt-mobile-modern main::before {
    display: none !important;
  }
  body.admin-page.tbt-mobile-modern .site-header--belt {
    background: {$chrome} !important;
    border-top: none !important;
    border-bottom: 2px solid #B91C2B !important;
    box-shadow: none !important;
  }
  body.admin-page.tbt-mobile-modern .header-belt-grid {
    height: 54px !important;
  }
  body.admin-page.tbt-mobile-modern .header-belt-buckle {
    margin-bottom: -8px !important;
    padding: 4px 12px 6px !important;
    border-radius: 0 0 18px 18px !important;
  }
  body.admin-page.tbt-mobile-modern .spartan-logo-svg {
    width: 44px !important;
    height: 38px !important;
  }
  body.admin-page.tbt-mobile-modern .login-list-btn {
    border-radius: 10px !important;
    width: 38px !important;
    height: 38px !important;
    min-width: 38px !important;
    min-height: 38px !important;
  }
  body.admin-page.tbt-mobile-modern .login-back-ticket {
    border-radius: 10px !important;
    background: rgba(185, 28, 43, 0.22) !important;
    border: 1px solid rgba(248, 113, 113, 0.45) !important;
    color: {$text} !important;
    font-family: 'Inter', sans-serif !important;
    font-size: 0.78rem !important;
    padding: 6px 12px !important;
  }
  body.admin-page.tbt-mobile-modern .container {
    width: calc(100% - 20px) !important;
  }
  body.admin-page.tbt-mobile-modern .card {
    border-radius: 16px !important;
    border: 1px solid {$borderStrong} !important;
    outline: none !important;
    box-shadow: none !important;
    padding: 16px 14px !important;
  }
  body.admin-page.tbt-mobile-modern .card h3 {
    font-family: 'Inter', sans-serif !important;
    font-weight: 800 !important;
    text-transform: none !important;
    letter-spacing: -0.01em !important;
  }
  body.admin-page.tbt-mobile-modern .admin-kpi-tile {
    flex-direction: row !important;
    align-items: center !important;
    justify-content: space-between !important;
    border-radius: 14px !important;
    padding: 12px 13px !important;
    min-height: 66px !important;
  }
  body.admin-page.tbt-mobile-modern .kpi-mob-icon {
    display: block !important;
    width: 22px;
    height: 22px;
    color: {$muted};
    flex-shrink: 0;
  }
  body.admin-page.tbt-mobile-modern .kpi-mob-icon.is-green {
    color: {$greenSignal};
  }
  body.admin-page.tbt-mobile-modern .kpi-mob-icon.is-red {
    color: {$redTextSignal};
  }
  body.admin-page.tbt-mobile-modern .admin-kpi-label {
    font-family: 'Inter', sans-serif !important;
    font-size: 0.7rem !important;
  }
  body.admin-page.tbt-mobile-modern .admin-kpi-val {
    font-family: 'Inter', sans-serif !important;
    font-size: 1.3rem !important;
    font-weight: 800 !important;
  }
  body.admin-page.tbt-mobile-modern .pill {
    border-radius: 999px !important;
    font-family: 'Inter', sans-serif !important;
    text-transform: none !important;
    letter-spacing: 0 !important;
    padding: 4px 10px !important;
    border-width: 1px !important;
  }
  body.admin-page.tbt-mobile-modern #pay-kpi-collected {
    color: {$greenSignal} !important;
    border-color: {$greenSignal} !important;
  }
  body.admin-page.tbt-mobile-modern .pay-bento-form {
    padding: 12px;
    border-radius: 14px;
    border: 1px solid {$borderStrong};
    background: {$surfaceAlt};
  }
  body.admin-page.tbt-mobile-modern .pay-bento-title {
    display: block !important;
    font-size: 0.9rem;
    font-weight: 700;
    margin: 0;
    color: {$text};
  }
  body.admin-page.tbt-mobile-modern label {
    font-family: 'Inter', sans-serif !important;
    text-transform: none !important;
    letter-spacing: 0 !important;
    font-size: 0.76rem !important;
    color: {$muted} !important;
  }
  body.admin-page.tbt-mobile-modern input:not([type='checkbox']):not([type='color']),
  body.admin-page.tbt-mobile-modern select,
  body.admin-page.tbt-mobile-modern textarea {
    border-radius: 10px !important;
    border: 1px solid {$borderStrong} !important;
    font-size: 16px !important;
  }
  body.admin-page.tbt-mobile-modern .btn {
    border-radius: 10px !important;
    font-family: 'Inter', sans-serif !important;
    text-transform: none !important;
    letter-spacing: 0 !important;
    outline: none !important;
  }
  body.admin-page.tbt-mobile-modern .btn-red {
    background: #B91C2B !important;
    color: #FFFFFF !important;
    border-color: #991623 !important;
    box-shadow: none !important;
  }
  body.admin-page.tbt-mobile-modern .members-view-toggle {
    border-radius: 10px !important;
    padding: 3px !important;
  }
  body.admin-page.tbt-mobile-modern .members-view-btn {
    border-radius: 8px !important;
    border-right: none !important;
    font-family: 'Inter', sans-serif !important;
    text-transform: none !important;
  }
  body.admin-page.tbt-mobile-modern .checklist-session-bar {
    border-radius: 14px !important;
    border: 1px solid {$borderStrong} !important;
    border-left: 3px solid #B91C2B !important;
    padding: 12px 14px !important;
  }
  body.admin-page.tbt-mobile-modern .checklist-session-link {
    display: inline-flex;
    align-items: center;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid #B91C2B;
    color: {$redTextSignal} !important;
    text-decoration: none !important;
    font-size: 0.78rem;
    font-weight: 700;
    white-space: nowrap;
  }
  body.admin-page.tbt-mobile-modern .mcl-list {
    background: transparent !important;
    border: none !important;
    display: grid;
    gap: 10px;
  }
  body.admin-page.tbt-mobile-modern .mcl-row {
    border-radius: 14px !important;
    border: 1px solid {$borderStrong} !important;
    margin: 0 !important;
  }
  body.admin-page.tbt-mobile-modern .mcl-check-btn {
    position: relative !important;
    width: 42px !important;
    min-width: 42px !important;
    height: 42px !important;
    min-height: 42px !important;
    border-radius: 50% !important;
    border: 1px solid {$borderStrong} !important;
    background: {$surface} !important;
  }
  body.admin-page.tbt-mobile-modern .mcl-legacy-mark {
    display: none !important;
  }
  body.admin-page.tbt-mobile-modern .mcl-initials {
    display: inline-flex !important;
    font-size: 0.85rem;
    font-weight: 800;
    color: {$text};
  }
  body.admin-page.tbt-mobile-modern .mcl-mob-dot {
    display: inline-flex !important;
    align-items: center;
    justify-content: center;
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    font-size: 0.6rem;
    font-weight: 900;
    background: {$borderStrong};
    color: {$bg};
    border: 1.5px solid {$surfaceAlt};
  }
  body.admin-page.tbt-mobile-modern .mcl-mob-dot.is-on {
    background: {$greenSignal};
    color: #111111;
  }
}
</style>";
}
