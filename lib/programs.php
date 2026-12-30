<?php
declare(strict_types=1);

/**
 * Editable "Unsere Programme" cards stored in gym_settings.programs.
 */

/**
 * @return array<int, array<string, string>>
 */
function tbt_default_programs(): array
{
    return [
        [
            'id' => 'kids',
            'title' => 'Kinder (4–13 Jahre)',
            'description' => 'Koordination, Disziplin, Selbstvertrauen und erste Grundlagen im Kampfsport in einer sicheren Gruppe.',
            'schedule' => 'Mo–Fr · 18:00 Uhr',
            'price' => '50 € / Mon.',
            'image_url' => 'assets/images/program-kids.jpg',
        ],
        [
            'id' => 'teens',
            'title' => 'Jugendliche (14+)',
            'description' => 'Saubere Technik, Kondition und fokussiertes Gruppentraining mit direkter Begleitung durch den Trainer.',
            'schedule' => 'Mo–Fr · 19:00 Uhr',
            'price' => '60 € / Mon.',
            'image_url' => 'assets/images/illus-teens-bjj.jpg',
        ],
        [
            'id' => 'adults',
            'title' => 'Erwachsene',
            'description' => 'Für Einsteiger und erfahrene Sportler: Technik, Ausdauer und kontrolliertes Sparring im starken Team.',
            'schedule' => 'Mo–Fr · 19:00 Uhr',
            'price' => '60 € / Mon.',
            'image_url' => 'assets/images/program-adults.jpg',
        ],
    ];
}

function tbt_programs_cache_path(): string
{
    return sys_get_temp_dir() . '/tbt_active_programs.json';
}

function tbt_sanitize_program_text(mixed $raw, int $maxLen, string $fallback = ''): string
{
    $str = is_string($raw) ? trim(preg_replace('/\s+/u', ' ', $raw) ?? '') : '';
    if ($str === '') {
        return $fallback;
    }
    if (function_exists('mb_substr')) {
        return mb_substr($str, 0, $maxLen, 'UTF-8');
    }
    return substr($str, 0, $maxLen);
}

function tbt_sanitize_program_image_url(mixed $raw, string $fallback = 'assets/images/hero-gym.jpg'): string
{
    $url = is_string($raw) ? trim($raw) : '';
    if ($url === '') {
        return $fallback;
    }
    if (str_starts_with($url, 'assets/')) {
        $url = '/' . $url;
    }
    if (str_starts_with($url, '/')) {
        if (str_starts_with($url, '//') || preg_match('/[\r\n"\'<>]/', $url)) {
            return $fallback;
        }
        return substr($url, 0, 500);
    }
    if (preg_match('#^https?://#i', $url) && filter_var($url, FILTER_VALIDATE_URL) !== false) {
        return substr($url, 0, 500);
    }
    return $fallback;
}

/**
 * @param mixed $raw
 * @return array<int, array<string, string>>
 */
function tbt_resolve_programs(mixed $raw): array
{
    $defaults = tbt_default_programs();
    if (!is_array($raw) || empty($raw)) {
        return $defaults;
    }

    $out = [];
    $idx = 0;
    foreach ($raw as $item) {
        if (!is_array($item)) {
            continue;
        }
        if (count($out) >= 8) {
            break;
        }
        $def = $defaults[$idx] ?? [
            'id' => 'prog-' . ($idx + 1),
            'title' => 'Neues Programm',
            'description' => 'Trainingsgruppe im TBT Fight Club Wien.',
            'schedule' => 'Mo–Fr · nach Plan',
            'price' => 'Auf Anfrage',
            'image_url' => 'assets/images/hero-gym.jpg',
        ];
        $title = tbt_sanitize_program_text($item['title'] ?? '', 80);
        if ($title === '') {
            continue;
        }
        $rawId = strtolower(trim((string) ($item['id'] ?? '')));
        $cleanId = preg_replace('/[^a-z0-9_-]+/', '-', $rawId) ?? '';
        $cleanId = trim($cleanId, '-');
        if ($cleanId === '') {
            $cleanId = 'prog-' . ($idx + 1);
        }

        $out[] = [
            'id' => substr($cleanId, 0, 40),
            'title' => $title,
            'description' => tbt_sanitize_program_text($item['description'] ?? '', 260, $def['description']),
            'schedule' => tbt_sanitize_program_text($item['schedule'] ?? '', 80, $def['schedule']),
            'price' => tbt_sanitize_program_text($item['price'] ?? '', 40, $def['price']),
            'image_url' => tbt_sanitize_program_image_url($item['image_url'] ?? '', $def['image_url']),
        ];
        $idx++;
    }

    return !empty($out) ? $out : $defaults;
}

/**
 * @return array<int, array<string, string>>
 */
function tbt_get_active_programs(): array
{
    static $memPrograms = null;
    if ($memPrograms !== null) {
        return $memPrograms;
    }

    $cacheFile = tbt_programs_cache_path();
    if (is_file($cacheFile) && (time() - (int) @filemtime($cacheFile)) < 30) {
        $rawCache = @file_get_contents($cacheFile);
        if (is_string($rawCache) && $rawCache !== '') {
            $decoded = json_decode($rawCache, true);
            if (is_array($decoded)) {
                $memPrograms = tbt_resolve_programs($decoded);
                return $memPrograms;
            }
        }
    }

    $gymId = tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=programs&limit=1'
    );
    $rawPrograms = ($res['ok'] && is_array($res['data']) && !empty($res['data'][0]['programs']))
        ? $res['data'][0]['programs']
        : null;

    if (is_array($rawPrograms)) {
        @file_put_contents($cacheFile, json_encode($rawPrograms, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
    $memPrograms = tbt_resolve_programs($rawPrograms);
    return $memPrograms;
}

/**
 * @param array<int, array<string, string>> $programs
 */
function tbt_save_active_programs(array $programs): bool
{
    $resolved = tbt_resolve_programs($programs);
    $gymId = tbt_resolve_gym_id();
    $res = SupabaseClient::request(
        'PATCH',
        '/rest/v1/gym_settings?gym_id=eq.' . rawurlencode($gymId) . '&select=gym_id,programs',
        ['programs' => $resolved, 'updated_at' => gmdate('c')],
        ['Prefer' => 'return=representation']
    );
    if (!$res['ok']) {
        return false;
    }
    @file_put_contents(tbt_programs_cache_path(), json_encode($resolved, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return true;
}

/**
 * @param array<int, array<string, string>> $programs
 */
function tbt_render_programs_html(array $programs): string
{
    $illusMap = [
        'kids' => '/assets/images/illus-kids-bjj.jpg',
        'teens' => '/assets/images/illus-teens-bjj.jpg',
        'adults' => '/assets/images/illus-adults-bjj.jpg',
    ];
    $illusFallback = [
        '/assets/images/illus-kids-bjj.jpg',
        '/assets/images/illus-teens-bjj.jpg',
        '/assets/images/illus-adults-bjj.jpg',
    ];

    $cards = '';
    foreach ($programs as $idx => $prog) {
        $id = strtolower((string) ($prog['id'] ?? ''));
        $illusSrc = $illusMap[$id] ?? $illusFallback[$idx % count($illusFallback)];
        $title = htmlspecialchars($prog['title'], ENT_QUOTES, 'UTF-8');
        $desc = htmlspecialchars($prog['description'], ENT_QUOTES, 'UTF-8');
        $sched = htmlspecialchars($prog['schedule'], ENT_QUOTES, 'UTF-8');
        $price = htmlspecialchars($prog['price'], ENT_QUOTES, 'UTF-8');
        $img = htmlspecialchars(tbt_sanitize_program_image_url($prog['image_url']), ENT_QUOTES, 'UTF-8');
        $alt = htmlspecialchars($prog['title'] . ' beim TBT Fight Club', ENT_QUOTES, 'UTF-8');

        $cards .= <<<HTML
          <article class="prog-card" data-prog-idx="{$idx}">
            <div class="prog-card-media">
              <img src="{$img}" alt="{$alt}" width="800" height="600" loading="lazy" />
            </div>
            <div class="prog-card-body">
              <h3>{$title}</h3>
              <p>{$desc}</p>
              <img class="prog-card-illus" src="{$illusSrc}" alt="" aria-hidden="true" width="320" height="320" loading="lazy" />
              <div class="prog-meta">
                <span class="muted">{$sched}</span>
                <strong>{$price}</strong>
              </div>
            </div>
          </article>

HTML;
    }

    return "<div class=\"grid-3\">\n{$cards}        </div>";
}
