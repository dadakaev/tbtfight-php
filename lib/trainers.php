<?php
declare(strict_types=1);

/**
 * Editable Founder & Trainer profiles stored in gym_settings.trainers.
 */

/**
 * @return array<int, array<string, mixed>>
 */
function tbt_default_trainers(): array
{
    return [
        [
            'id' => 'bekhan-bachaev',
            'name' => 'Bekhan Bachaev',
            'role' => 'Gründer & Cheftrainer',
            'bio' => 'Persönliche Leitung, klare Struktur in jeder Einheit und echtes sportliches Vorbild. Bei Fragen zu Einstieg, Gruppen, Turnier oder Team-Ausrüstung erreichst du Bekhan direkt telefonisch oder per WhatsApp.',
            'achievements' => [
                'Profi-MMA-Kämpfer (Halbschwergewicht, u. a. Sieger bei GCP 12)',
                '1. Dan Schwarzgurt im Kickboxen',
                'Zertifizierter MMA-, Box-, Kickbox- & BJJ-Trainer',
                'Über 7 Jahre Trainererfahrung (Kinder, Jugend & Erwachsene)',
                'Über 430 betreute Schüler & Athleten',
            ],
            'photo_url' => '/assets/images/bekhan-mentor-corner.jpg',
            'phone' => '+436765712825',
            'instagram' => 'tbt_fight_club',
            'tiktok' => 'tbt.fight.club',
        ],
    ];
}

function tbt_trainers_cache_path(): string
{
    return sys_get_temp_dir() . '/tbt_active_trainers.json';
}

function tbt_sanitize_trainer_text(mixed $raw, int $maxLen, string $fallback = ''): string
{
    $str = is_string($raw) ? trim(preg_replace('/\s+/u', ' ', $raw) ?? '') : '';
    if ($str === '') {
        return $fallback;
    }
    return function_exists('mb_substr') ? mb_substr($str, 0, $maxLen, 'UTF-8') : substr($str, 0, $maxLen);
}

function tbt_sanitize_trainer_photo_url(mixed $raw): string
{
    $url = is_string($raw) ? trim($raw) : '';
    if ($url === '') {
        return '';
    }
    if (str_starts_with($url, 'assets/')) {
        $url = '/' . $url;
    }
    if (str_starts_with($url, '/')) {
        if (str_starts_with($url, '//') || preg_match('/[\r\n"\'<>]/', $url)) {
            return '';
        }
        return substr($url, 0, 500);
    }
    if (preg_match('#^https?://#i', $url) && filter_var($url, FILTER_VALIDATE_URL) !== false) {
        return substr($url, 0, 500);
    }
    return '';
}

/**
 * @param mixed $raw
 * @return array<int, string>
 */
function tbt_sanitize_achievements(mixed $raw): array
{
    $items = [];
    if (is_string($raw)) {
        $items = preg_split('/\r?\n/', $raw) ?: [];
    } elseif (is_array($raw)) {
        $items = $raw;
    }
    $clean = [];
    foreach ($items as $line) {
        $s = tbt_sanitize_trainer_text($line, 120);
        if ($s !== '') {
            $clean[] = $s;
        }
        if (count($clean) >= 8) {
            break;
        }
    }
    return $clean;
}

/**
 * @param mixed $raw
 * @return array<int, array<string, mixed>>
 */
function tbt_resolve_trainers(mixed $raw): array
{
    $defaults = tbt_default_trainers();
    if (!is_array($raw) || empty($raw)) {
        return $defaults;
    }

    $out = [];
    $idx = 0;
    foreach ($raw as $item) {
        if (!is_array($item) || count($out) >= 12) {
            continue;
        }
        $name = tbt_sanitize_trainer_text($item['name'] ?? '', 80);
        if ($name === '') {
            continue;
        }
        $def = $defaults[$idx] ?? [
            'id' => 'trainer-' . ($idx + 1),
            'name' => $name,
            'role' => 'Trainer',
            'bio' => '',
            'achievements' => [],
            'photo_url' => '',
            'phone' => '',
            'instagram' => '',
            'tiktok' => '',
        ];
        $rawId = strtolower(trim((string) ($item['id'] ?? '')));
        $cleanId = preg_replace('/[^a-z0-9_-]+/', '-', $rawId) ?? '';
        $cleanId = trim($cleanId, '-');
        if ($cleanId === '') {
            $cleanId = 'trainer-' . ($idx + 1);
        }

        $ig = tbt_sanitize_trainer_text($item['instagram'] ?? '', 60);
        $ig = ltrim($ig, '@');
        $ig = preg_replace('/[^a-zA-Z0-9._]/', '', $ig) ?? '';

        $tt = tbt_sanitize_trainer_text($item['tiktok'] ?? '', 60);
        $tt = ltrim($tt, '@');
        $tt = preg_replace('/[^a-zA-Z0-9._]/', '', $tt) ?? '';

        $phone = tbt_sanitize_trainer_text($item['phone'] ?? '', 30);
        $phone = preg_replace('/[^0-9+\s()-]/', '', $phone) ?? '';

        $out[] = [
            'id' => substr($cleanId, 0, 48),
            'name' => $name,
            'role' => tbt_sanitize_trainer_text($item['role'] ?? '', 80, $def['role']),
            'bio' => tbt_sanitize_trainer_text($item['bio'] ?? '', 420),
            'achievements' => tbt_sanitize_achievements($item['achievements'] ?? []),
            'photo_url' => tbt_sanitize_trainer_photo_url($item['photo_url'] ?? ''),
            'phone' => $phone,
            'instagram' => $ig,
            'tiktok' => $tt,
        ];
        $idx++;
    }

    return !empty($out) ? $out : $defaults;
}

/**
 * @return array<int, array<string, mixed>>
 */
function tbt_get_active_trainers(): array
{
    static $memTrainers = null;
    if ($memTrainers !== null) {
        return $memTrainers;
    }

    $cacheFile = tbt_trainers_cache_path();
    if (is_file($cacheFile) && (time() - (int) @filemtime($cacheFile)) < 30) {
        $rawCache = @file_get_contents($cacheFile);
        if (is_string($rawCache) && $rawCache !== '') {
            $decoded = json_decode($rawCache, true);
            if (is_array($decoded)) {
                $memTrainers = tbt_resolve_trainers($decoded);
                return $memTrainers;
            }
        }
    }

    $gymId = tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=trainers&limit=1'
    );
    $rawTrainers = ($res['ok'] && is_array($res['data']) && !empty($res['data'][0]['trainers']))
        ? $res['data'][0]['trainers']
        : null;

    if (is_array($rawTrainers)) {
        @file_put_contents($cacheFile, json_encode($rawTrainers, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
    $memTrainers = tbt_resolve_trainers($rawTrainers);
    return $memTrainers;
}

/**
 * @param array<int, array<string, mixed>> $trainers
 */
function tbt_save_active_trainers(array $trainers): bool
{
    $resolved = tbt_resolve_trainers($trainers);
    $gymId = tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'PATCH',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=gym_id,trainers',
        ['trainers' => $resolved, 'updated_at' => gmdate('c')],
        ['Prefer' => 'return=representation']
    );
    if (!$res['ok']) {
        return false;
    }
    @file_put_contents(tbt_trainers_cache_path(), json_encode($resolved, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return true;
}

function tbt_trainer_initials(string $name): string
{
    $parts = preg_split('/\s+/u', trim($name)) ?: [];
    $init = '';
    foreach ($parts as $p) {
        if ($p !== '') {
            $init .= function_exists('mb_substr') ? mb_substr($p, 0, 1, 'UTF-8') : substr($p, 0, 1);
        }
        if (strlen($init) >= 2) {
            break;
        }
    }
    return strtoupper($init !== '' ? $init : 'TB');
}

function tbt_format_tel_href(string $phone): string
{
    $digits = preg_replace('/[^0-9+]/', '', $phone) ?? '';
    return $digits !== '' ? 'tel:' . $digits : '';
}

function tbt_format_phone_display(string $phone): string
{
    $clean = trim($phone);
    if ($clean === '+436765712825') {
        return '0676 571 28 25';
    }
    return $clean;
}

/**
 * @param array<int, array<string, mixed>> $trainers
 */
function tbt_render_trainers_html(array $trainers): string
{
    $resolved = tbt_resolve_trainers($trainers);
    $lead = $resolved[0];
    $others = array_slice($resolved, 1);

    $leadRole = htmlspecialchars((string) $lead['role'], ENT_QUOTES, 'UTF-8');
    $leadName = htmlspecialchars((string) $lead['name'], ENT_QUOTES, 'UTF-8');
    $leadBio = htmlspecialchars((string) $lead['bio'], ENT_QUOTES, 'UTF-8');
    $leadPhoto = tbt_sanitize_trainer_photo_url($lead['photo_url'] ?? '');

    if ($leadPhoto !== '') {
        $photoEsc = htmlspecialchars($leadPhoto, ENT_QUOTES, 'UTF-8');
        $visualHtml = <<<HTML
        <div class="spotlight-visual spotlight-portrait">
          <img src="{$photoEsc}" alt="{$leadName} – {$leadRole}" width="480" height="540" loading="lazy" />
        </div>
HTML;
    } else {
        $init = htmlspecialchars(tbt_trainer_initials((string) $lead['name']), ENT_QUOTES, 'UTF-8');
        $visualHtml = <<<HTML
        <div class="spotlight-visual spotlight-star" aria-hidden="true">
          <svg class="star-badge-svg" viewBox="0 0 220 210" xmlns="http://www.w3.org/2000/svg">
            <polygon points="110,6 140,74 214,80 158,128 175,200 110,162 45,200 62,128 6,80 80,74" fill="var(--accent-blue, #36495E)" stroke="var(--text-light, #E8DEC8)" stroke-width="5" stroke-linejoin="miter"/>
            <polygon points="110,20 134,78 197,84 149,124 163,185 110,152 57,185 71,124 23,84 86,78" fill="none" stroke="var(--text-light, #E8DEC8)" stroke-width="1.5" stroke-dasharray="5,4"/>
            <text x="110" y="106" text-anchor="middle" fill="var(--text-light, #E8DEC8)" font-family="Oswald, sans-serif" font-weight="700" font-size="52" letter-spacing="2">{$init}</text>
            <text x="110" y="132" text-anchor="middle" fill="var(--text-light, #E8DEC8)" font-family="Oswald, sans-serif" font-weight="600" font-size="14" letter-spacing="3">FOUNDER</text>
          </svg>
        </div>
HTML;
    }

    $leadAchHtml = '';
    if (!empty($lead['achievements']) && is_array($lead['achievements'])) {
        $items = '';
        foreach ($lead['achievements'] as $ach) {
            $rawAch = trim((string) $ach);
            $mainPart = $rawAch;
            $subPart = '';
            if (preg_match('/^(.+?)\s*\(([^)]+)\)\s*$/u', $rawAch, $m) === 1) {
                $mainPart = trim($m[1]);
                $subPart = str_replace(', u. a. ', ' · ', trim($m[2]));
            } elseif (preg_match('/^(.+?)\s+im\s+(.+)$/iu', $rawAch, $m) === 1) {
                $mainPart = trim($m[1]);
                $subPart = trim($m[2]);
            } elseif (preg_match('/^Zertifizierter\s+(.+?)-Trainer$/iu', $rawAch, $m) === 1) {
                $mainPart = 'Zertifizierter Trainer';
                $subPart = str_replace('-', '', trim($m[1]));
            }
            $mainEsc = htmlspecialchars($mainPart, ENT_QUOTES, 'UTF-8');
            $subEsc = htmlspecialchars($subPart, ENT_QUOTES, 'UTF-8');
            $items .= '<li><span class="ach-raw">' . htmlspecialchars($rawAch, ENT_QUOTES, 'UTF-8') . '</span>'
                . '<span class="ach-card-copy"><strong>' . $mainEsc . '</strong>'
                . ($subEsc !== '' ? '<small>' . $subEsc . '</small>' : '')
                . '</span></li>';
        }
        $leadAchHtml = "\n          <ul class=\"spotlight-achievements\" aria-label=\"Errungenschaften\">{$items}</ul>";
    }

    $ctaParts = [];
    if (!empty($lead['phone'])) {
        $telHref = htmlspecialchars(tbt_format_tel_href((string) $lead['phone']), ENT_QUOTES, 'UTF-8');
        $telLabel = htmlspecialchars(tbt_format_phone_display((string) $lead['phone']), ENT_QUOTES, 'UTF-8');
        if ($telHref !== '') {
            $ctaParts[] = "<a class=\"btn btn-red\" href=\"{$telHref}\">{$telLabel}</a>";
        }
    }
    if (!empty($lead['instagram'])) {
        $igClean = rawurlencode((string) $lead['instagram']);
        $igLabel = '@' . htmlspecialchars((string) $lead['instagram'], ENT_QUOTES, 'UTF-8');
        $ctaParts[] = "<a class=\"btn btn-outline-white\" href=\"https://www.instagram.com/{$igClean}/\" target=\"_blank\" rel=\"noopener\">{$igLabel}</a>";
    }
    if (!empty($lead['tiktok'])) {
        $ttClean = rawurlencode((string) $lead['tiktok']);
        $ttLabel = 'TikTok @' . htmlspecialchars((string) $lead['tiktok'], ENT_QUOTES, 'UTF-8');
        $ctaParts[] = "<a class=\"btn btn-outline-white\" href=\"https://www.tiktok.com/@{$ttClean}\" target=\"_blank\" rel=\"noopener\">{$ttLabel}</a>";
    }
    $leadCtaHtml = !empty($ctaParts) ? "\n          <div class=\"hero-cta\">\n            " . implode("\n            ", $ctaParts) . "\n          </div>" : '';

    $teamHtml = '';
    if (!empty($others)) {
        $cards = '';
        foreach ($others as $t) {
            $tName = htmlspecialchars((string) $t['name'], ENT_QUOTES, 'UTF-8');
            $tRole = htmlspecialchars((string) $t['role'], ENT_QUOTES, 'UTF-8');
            $tBio = htmlspecialchars((string) $t['bio'], ENT_QUOTES, 'UTF-8');
            $tPhoto = tbt_sanitize_trainer_photo_url($t['photo_url'] ?? '');

            if ($tPhoto !== '') {
                $tPhotoEsc = htmlspecialchars($tPhoto, ENT_QUOTES, 'UTF-8');
                $media = "<div class=\"trainer-team-media\"><img src=\"{$tPhotoEsc}\" alt=\"{$tName} – {$tRole}\" width=\"420\" height=\"320\" loading=\"lazy\" /></div>";
            } else {
                $tInit = htmlspecialchars(tbt_trainer_initials((string) $t['name']), ENT_QUOTES, 'UTF-8');
                $media = "<div class=\"trainer-team-media trainer-team-fallback\" aria-hidden=\"true\"><span>{$tInit}</span></div>";
            }

            $achHtml = '';
            if (!empty($t['achievements']) && is_array($t['achievements'])) {
                $lis = '';
                foreach ($t['achievements'] as $ach) {
                    $lis .= '<li>' . htmlspecialchars((string) $ach, ENT_QUOTES, 'UTF-8') . '</li>';
                }
                $achHtml = "<ul class=\"trainer-achievements\">{$lis}</ul>";
            }

            $links = [];
            if (!empty($t['phone'])) {
                $tel = htmlspecialchars(tbt_format_tel_href((string) $t['phone']), ENT_QUOTES, 'UTF-8');
                $telLbl = htmlspecialchars(tbt_format_phone_display((string) $t['phone']), ENT_QUOTES, 'UTF-8');
                if ($tel !== '') {
                    $links[] = "<a href=\"{$tel}\">{$telLbl}</a>";
                }
            }
            if (!empty($t['instagram'])) {
                $igU = rawurlencode((string) $t['instagram']);
                $igL = '@' . htmlspecialchars((string) $t['instagram'], ENT_QUOTES, 'UTF-8');
                $links[] = "<a href=\"https://www.instagram.com/{$igU}/\" target=\"_blank\" rel=\"noopener\">{$igL}</a>";
            }
            if (!empty($t['tiktok'])) {
                $ttU = rawurlencode((string) $t['tiktok']);
                $ttL = 'TikTok @' . htmlspecialchars((string) $t['tiktok'], ENT_QUOTES, 'UTF-8');
                $links[] = "<a href=\"https://www.tiktok.com/@{$ttU}\" target=\"_blank\" rel=\"noopener\">{$ttL}</a>";
            }
            $linksHtml = !empty($links) ? '<div class="trainer-team-links">' . implode(' · ', $links) . '</div>' : '';

            $bioHtml = $tBio !== '' ? "<p class=\"trainer-team-bio\">{$tBio}</p>" : '';

            $cards .= <<<HTML
          <article class="trainer-team-card">
            {$media}
            <div class="trainer-team-body">
              <span class="trainer-team-role">{$tRole}</span>
              <h4>{$tName}</h4>
              {$bioHtml}
              {$achHtml}
              {$linksHtml}
            </div>
          </article>

HTML;
        }

        $teamHtml = <<<HTML

      <div class="container trainer-team-wrap">
        <div class="trainer-team-head">
          <h3>Unser Trainerteam</h3>
        </div>
        <div class="trainer-team-grid">
{$cards}        </div>
      </div>
HTML;
    }

    return <<<HTML
<div class="container spotlight-grid">
{$visualHtml}
        <div class="spotlight-copy">
          <span class="spotlight-label">{$leadRole}</span>
          <h2>{$leadName}</h2>
          <div class="mob-trainer-chips" aria-hidden="true">
            <span>Persönliche Leitung</span>
            <span>Klare Struktur</span>
            <span>Sportliches Vorbild</span>
          </div>
          <p class="mob-trainer-intro">Dein Ansprechpartner für Einstieg, Training &amp; Ausrüstung:</p>
          <p class="spotlight-bio">{$leadBio}</p>{$leadAchHtml}{$leadCtaHtml}
        </div>
      </div>
      <div class="container trainer-moments-wrap" aria-label="Eindrücke: Trainer, Wettkampf &amp; Nachwuchs">
        <div class="trainer-moments-head">
          <span class="trainer-moments-kicker">Praxis statt Theorie</span>
          <h3>Trainer · Kämpfer · Vorbild auf der Matte</h3>
        </div>
        <div class="trainer-moments-grid">
          <figure class="trainer-moment-card">
            <img src="/assets/images/bekhan-mentor-corner.jpg" alt="Bekhan Bachaev im Gespräch mit einem jungen Kämpfer in der Ringecke" width="512" height="512" loading="lazy" />
            <figcaption>
              <strong>Mentor in der Ecke</strong>
              <span>Fokus &amp; Vertrauen vor dem Kampf</span>
            </figcaption>
          </figure>
          <figure class="trainer-moment-card">
            <img src="/assets/images/bekhan-kids-champion.jpg" alt="Bekhan Bachaev mit Nachwuchsathlet und Turnierpokal" width="640" height="403" loading="lazy" />
            <figcaption>
              <strong>Nachwuchs-Förderung</strong>
              <span>Kinder &amp; Jugend zum Sieg begleitet</span>
            </figcaption>
          </figure>
          <figure class="trainer-moment-card">
            <img src="/assets/images/bekhan-gcp-cage.jpg" alt="Bekhan Bachaev im Profi-MMA-Kampf bei German Cage Pioneer" width="455" height="512" loading="lazy" />
            <figcaption>
              <strong>Profi-MMA (GCP)</strong>
              <span>Echte Kampferfahrung im Käfig</span>
            </figcaption>
          </figure>
          <figure class="trainer-moment-card">
            <img src="/assets/images/bekhan-grappling-diplom.jpg" alt="Bekhan Bachaev – 1. Platz Absolute bei Kings of Jungle Submission Only" width="403" height="512" loading="lazy" />
            <figcaption>
              <strong>1. Platz Grappling</strong>
              <span>Kings of Jungle · Submission Only</span>
            </figcaption>
          </figure>
        </div>
      </div>{$teamHtml}
HTML;
}
