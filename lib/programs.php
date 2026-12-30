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
            'title_ru' => 'Дети (4–13 лет)',
            'description_ru' => 'Дети развивают координацию, дисциплину и уверенность в себе и осваивают основы единоборств в безопасной обстановке.',
        ],
        [
            'id' => 'teens',
            'title' => 'Jugendliche (14+)',
            'description' => 'Saubere Technik, Kondition und fokussiertes Gruppentraining mit direkter Begleitung durch den Trainer.',
            'schedule' => 'Mo–Fr · 19:00 Uhr',
            'price' => '60 € / Mon.',
            'image_url' => 'assets/images/illus-teens-bjj.jpg',
            'title_ru' => 'Подростки (14+)',
            'description_ru' => 'Чистая техника, выносливость и групповая работа под постоянным руководством тренера.',
        ],
        [
            'id' => 'adults',
            'title' => 'Erwachsene',
            'description' => 'Für Einsteiger und erfahrene Sportler: Technik, Ausdauer und kontrolliertes Sparring im starken Team.',
            'schedule' => 'Mo–Fr · 19:00 Uhr',
            'price' => '60 € / Mon.',
            'image_url' => 'assets/images/program-adults.jpg',
            'title_ru' => 'Взрослые',
            'description_ru' => 'Для новичков и опытных спортсменов: техника, выносливость и контролируемый спарринг в сильной команде.',
        ],
    ];
}

/**
 * Russian weekday abbreviations for the recognised schedule shape "Mo–Fr · 18:00 Uhr".
 */
function tbt_program_weekday_ru(string $token): string
{
    return [
        'Mo' => 'Пн', 'Di' => 'Вт', 'Mi' => 'Ср', 'Do' => 'Чт',
        'Fr' => 'Пт', 'Sa' => 'Сб', 'So' => 'Вс',
    ][$token] ?? $token;
}

/**
 * Localise a schedule only when it matches the known structured shape; anything free-form
 * is returned unchanged so no content is ever lost or guessed.
 */
function tbt_program_schedule_ru(string $schedule): string
{
    $schedule = trim($schedule);
    if ($schedule === '') {
        return '';
    }
    $days = '(Mo|Di|Mi|Do|Fr|Sa|So)';
    if (!preg_match('/^' . $days . '(?:\s*[–-]\s*' . $days . ')?\s*·\s*(\d{1,2}:\d{2})(?:\s*Uhr)?$/u', $schedule, $m)) {
        return $schedule;
    }
    $range = tbt_program_weekday_ru($m[1]);
    if (!empty($m[2])) {
        $range .= '–' . tbt_program_weekday_ru($m[2]);
    }
    return $range . ' · ' . $m[3];
}

/**
 * Localise a monthly fee only when it matches "50 € / Mon." (or the spelled-out variants).
 */
function tbt_program_price_ru(string $price): string
{
    $price = trim($price);
    if ($price === '') {
        return '';
    }
    if (!preg_match('/^(\d+(?:[.,]\d{1,2})?)\s*€\s*\/\s*(Mon\.|Monat|monatlich)$/u', $price, $m)) {
        return $price;
    }
    return $m[1] . ' € в месяц';
}

/**
 * Default program row by its stable id (used to tell "unchanged standard content" from club copy).
 *
 * @return array<string, string>|null
 */
function tbt_program_default_by_id(string $id): ?array
{
    foreach (tbt_default_programs() as $row) {
        if (($row['id'] ?? '') === $id) {
            return $row;
        }
    }
    return null;
}

/**
 * Per-field German/Russian pair of a program.
 *
 * Order: stored translation -> localized default when the German text is the unchanged
 * default -> the stored original (never a foreign default text).
 *
 * @param array<string, mixed> $prog
 * @return array{de: string, ru: string}
 */
function tbt_program_localized_pair(array $prog, string $field): array
{
    $de = trim((string) ($prog[$field] ?? ''));
    $ru = trim((string) ($prog[$field . '_ru'] ?? ''));

    if ($ru !== '') {
        return ['de' => $de, 'ru' => $ru];
    }

    $default = tbt_program_default_by_id((string) ($prog['id'] ?? ''));
    if ($default !== null && $de === trim((string) ($default[$field] ?? ''))) {
        $defaultRu = trim((string) ($default[$field . '_ru'] ?? ''));
        if ($defaultRu !== '') {
            return ['de' => $de, 'ru' => $defaultRu];
        }
    }

    return ['de' => $de, 'ru' => $de];
}

/**
 * German/Russian pair for the two structured fact fields (INLINE data, not free text).
 *
 * @param array<string, mixed> $prog
 * @return array{de: string, ru: string}
 */
function tbt_program_fact_pair(array $prog, string $field): array
{
    $de = trim((string) ($prog[$field] ?? ''));
    $ru = $field === 'schedule' ? tbt_program_schedule_ru($de) : tbt_program_price_ru($de);
    return ['de' => $de, 'ru' => $ru];
}

/**
 * Attribute markup that makes a German/ Russian pair switchable without a reload.
 */
function tbt_program_text_attr(array $pair): string
{
    $de = htmlspecialchars($pair['de'], ENT_QUOTES, 'UTF-8');
    $ru = htmlspecialchars($pair['ru'], ENT_QUOTES, 'UTF-8');
    if ($pair['ru'] === $pair['de']) {
        return '';
    }
    return ' data-ru="' . $ru . '" data-de="' . $de . '"';
}

/**
 * Public projection of the programme list.
 *
 * Unknown/extra fields are kept in storage (so an editor save never loses them) but must not
 * leak through the public endpoint. Only the fields the public pages render are returned.
 *
 * @param array<int, array<string, mixed>> $programs
 * @return array<int, array<string, mixed>>
 */
function tbt_programs_public(array $programs): array
{
    $fields = ['id', 'title', 'description', 'schedule', 'price', 'image_url', 'title_ru', 'description_ru'];
    $out = [];
    foreach ($programs as $prog) {
        $row = [];
        foreach ($fields as $field) {
            if (array_key_exists($field, $prog)) {
                $row[$field] = $prog[$field];
            }
        }
        $out[] = $row;
    }
    return $out;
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

        $known = ['id', 'title', 'description', 'schedule', 'price', 'image_url', 'title_ru', 'description_ru'];
        $preserved = [];
        foreach ($item as $key => $value) {
            if (!is_string($key) || in_array($key, $known, true) || !preg_match('/^[A-Za-z0-9_]{1,40}$/', $key)) {
                continue;
            }
            if (is_string($value)) {
                $preserved[$key] = mb_substr($value, 0, 500);
            } elseif (is_int($value) || is_float($value) || is_bool($value)) {
                $preserved[$key] = $value;
            }
        }

        $out[] = $preserved + [
            'id' => substr($cleanId, 0, 40),
            'title' => $title,
            'description' => tbt_sanitize_program_text($item['description'] ?? '', 260, $def['description']),
            'schedule' => tbt_sanitize_program_text($item['schedule'] ?? '', 80, $def['schedule']),
            'price' => tbt_sanitize_program_text($item['price'] ?? '', 40, $def['price']),
            'image_url' => tbt_sanitize_program_image_url($item['image_url'] ?? '', $def['image_url']),
            'title_ru' => tbt_sanitize_program_text($item['title_ru'] ?? '', 80),
            'description_ru' => tbt_sanitize_program_text($item['description_ru'] ?? '', 260),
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
        $titlePair = tbt_program_localized_pair($prog, 'title');
        $descPair = tbt_program_localized_pair($prog, 'description');
        $schedPair = tbt_program_fact_pair($prog, 'schedule');
        $pricePair = tbt_program_fact_pair($prog, 'price');
        $title = htmlspecialchars($titlePair['de'], ENT_QUOTES, 'UTF-8');
        $desc = htmlspecialchars($descPair['de'], ENT_QUOTES, 'UTF-8');
        $sched = htmlspecialchars($schedPair['de'], ENT_QUOTES, 'UTF-8');
        $price = htmlspecialchars($pricePair['de'], ENT_QUOTES, 'UTF-8');
        $img = htmlspecialchars(tbt_sanitize_program_image_url($prog['image_url']), ENT_QUOTES, 'UTF-8');
        $alt = htmlspecialchars($titlePair['de'] . ' beim TBT Fight Club', ENT_QUOTES, 'UTF-8');
        $titleAttr = tbt_program_text_attr($titlePair);
        $descAttr = tbt_program_text_attr($descPair);
        $schedAttr = tbt_program_text_attr($schedPair);
        $priceAttr = tbt_program_text_attr($pricePair);

        $cards .= <<<HTML
          <article class="prog-card" data-prog-idx="{$idx}">
            <div class="prog-card-media">
              <img src="{$img}" alt="{$alt}" width="800" height="600" loading="lazy" />
            </div>
            <div class="prog-card-body">
              <h3{$titleAttr}>{$title}</h3>
              <p{$descAttr}>{$desc}</p>
              <img class="prog-card-illus" src="{$illusSrc}" alt="" aria-hidden="true" width="320" height="320" loading="lazy" />
              <div class="prog-meta">
                <span class="muted"{$schedAttr}>{$sched}</span>
                <strong{$priceAttr}>{$price}</strong>
              </div>
            </div>
          </article>

HTML;
    }

    return "<div class=\"grid-3\">\n{$cards}        </div>";
}
