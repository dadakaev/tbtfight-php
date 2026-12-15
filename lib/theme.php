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
            'label' => 'Vintage Original',
            'desc' => 'Wie bisher (Pergament & Fight-Rot)',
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
            'desc' => 'Editorial Monochrom (hell)',
            'bg' => '#F4F4F2',
            'surface' => '#E8E8E5',
            'surfaceAlt' => '#FFFFFF',
            'text' => '#141413',
            'accent' => '#18181B',
            'border' => '#9E9E98',
            'chrome' => '#141413',
            'grayscalePhotos' => true,
        ],
        'mono-dark' => [
            'id' => 'mono-dark',
            'label' => 'Schwarz-Weiß Dunkel',
            'desc' => 'Graphit & Silber Monochrom',
            'bg' => '#111214',
            'surface' => '#1A1C1F',
            'surfaceAlt' => '#23262A',
            'text' => '#F2F2F0',
            'accent' => '#F4F4F5',
            'border' => '#3F4248',
            'chrome' => '#090A0B',
            'grayscalePhotos' => true,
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
 * @return array<string, mixed>
 */
function tbt_resolve_theme(mixed $raw): array
{
    $presets = tbt_theme_presets();
    $base = $presets['vintage'];

    if (!is_array($raw) || empty($raw['preset'])) {
        return $base;
    }

    $presetId = strtolower(trim((string) $raw['preset']));
    if ($presetId !== 'custom' && isset($presets[$presetId])) {
        $base = $presets[$presetId];
    } elseif ($presetId !== 'custom') {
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
    if (is_file($cacheFile) && (time() - (int) @filemtime($cacheFile)) < 30) {
        $rawCache = @file_get_contents($cacheFile);
        if (is_string($rawCache) && $rawCache !== '') {
            $decoded = json_decode($rawCache, true);
            if (is_array($decoded)) {
                $memTheme = tbt_resolve_theme($decoded);
                return $memTheme;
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
    }
    $memTheme = tbt_resolve_theme($rawTheme);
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
    $heroAccent = ($preset === 'mono-light' || $preset === 'mono-dark')
        ? '#E4E4E7'
        : ($isDarkAccent ? tbt_mix_hex($accent, '#FFFFFF', 0.28) : $accent);

    $grayscaleCss = $grayscale
        ? "\n.hero-bg-img, .program-img, .prog-card-media img, .product-media img, .blog-cover-img, .journal-thumb { filter: grayscale(100%) contrast(1.06) !important; }"
        : '';

    $bodyBgImage = $isDarkBg
        ? 'none'
        : 'radial-gradient(ellipse at 20% 0%, rgba(255,255,255,0.28), transparent 60%)';

    return "<style id=\"tbt-custom-theme\">
:root {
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
  --red-text: {$accent};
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
  color: {$accent} !important;
  border-color: {$accent} !important;
  background: {$surfaceAlt} !important;
}
.site-header, .site-header--belt, .site-footer {
  background: {$chrome} !important;
  color: {$chromeText} !important;
  border-color: {$borderStrong} !important;
}
.site-header a, .site-footer a, .footer-links a, .footer-brand strong {
  color: {$chromeText} !important;
}
.main-nav a, .footer-copy, .footer-links strong {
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
.card, .admin-page .card, .price-card, .prog-card, .matchup-board {
  background: {$surface} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.price-card.featured {
  background: {$chrome} !important;
  color: {$chromeText} !important;
}
.price-card.featured .muted, .price-card.featured .price-big span {
  color: {$chromeMuted} !important;
}
.price-card.featured .price-big, .price-card.featured .check-list li {
  color: {$chromeText} !important;
}
.matchup-card, .blog-admin-preview, .admin-page .card-collapse-chevron {
  background: {$bg} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.spotlight {
  background: {$chrome} !important;
  color: {$chromeText} !important;
}
.spotlight h2, .spotlight p {
  color: {$chromeText} !important;
}
.btn-red, .admin-page .btn-red {
  background: {$accent} !important;
  color: {$accentText} !important;
  border-color: {$accentHover} !important;
}
.btn-red:hover, .admin-page .btn-red:hover {
  background: {$accentHover} !important;
}
.btn-ghost {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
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
.login-card .filter-btn,
.admin-page input:not([type=\"checkbox\"]):not([type=\"color\"]),
.admin-page select,
.admin-page textarea {
  background: {$surfaceAlt} !important;
  color: {$text} !important;
  border-color: {$borderStrong} !important;
}
.admin-page .admin-tab-btn {
  background: {$surface} !important;
  color: {$text} !important;
  border-color: {$border} !important;
}
.admin-page .admin-tab-btn.is-active,
.admin-page .members-view-btn.is-active,
.login-card .filter-btn.active {
  background: {$accent} !important;
  color: {$accentText} !important;
  border-color: {$accentHover} !important;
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
.admin-page .pill {
  background: {$surfaceAlt} !important;
  border-color: {$borderStrong} !important;
  color: {$text} !important;
}
.admin-page .pill-red {
  color: {$accent} !important;
  border-color: {$accent} !important;
}
.admin-page .pill-gold {
  color: {$goldSignal} !important;
  border-color: {$goldSignal} !important;
}{$grayscaleCss}
</style>";
}
