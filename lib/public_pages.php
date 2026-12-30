<?php
declare(strict_types=1);

/**
 * Public site shell (header, mobile dock, footer) and homepage data helpers.
 *
 * Everything here is public-facing and deliberately separate from the admin panel
 * markup, styles (assets/admin-dock.js, .kab-dock) and event handling.
 */

function tbt_public_e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}

/**
 * Canonical public navigation: used by the header, the mobile menu and the "Mehr" dock entry.
 *
 * @return array<int, array{href: string, key: string, label: string}>
 */
function tbt_public_nav_items(): array
{
    $items = [
        ['href' => '/', 'key' => 'nav.start', 'label' => 'Start'],
        ['href' => '/training', 'key' => 'nav.training', 'label' => 'Training'],
        ['href' => '/mitgliedschaft', 'key' => 'nav.membership', 'label' => 'Mitgliedschaft'],
        ['href' => '/ueber-uns', 'key' => 'nav.about', 'label' => 'Über uns'],
        ['href' => '/turnier', 'key' => 'nav.events', 'label' => 'Turniere'],
        ['href' => '/blog', 'key' => 'nav.blog', 'label' => 'Blog'],
        ['href' => '/shop', 'key' => 'nav.shop', 'label' => 'Shop'],
        ['href' => '/kontakt', 'key' => 'nav.contact', 'label' => 'Kontakt'],
    ];

    $hidden = [];
    if (function_exists('tbt_shop_enabled') && !tbt_shop_enabled()) {
        $hidden[] = '/shop';
    }
    if (function_exists('tbt_tournaments_enabled') && !tbt_tournaments_enabled()) {
        $hidden[] = '/turnier';
    }
    if ($hidden !== []) {
        $items = array_values(array_filter(
            $items,
            static fn(array $item): bool => !in_array($item['href'], $hidden, true)
        ));
    }

    return $items;
}

/**
 * Desktop header shows the most important targets as plain horizontal links.
 *
 * @return array<int, array{href: string, key: string, label: string}>
 */
function tbt_public_primary_nav_items(): array
{
    $wanted = ['/training', '/mitgliedschaft', '/ueber-uns', '/turnier', '/shop'];
    $items = [];
    foreach (tbt_public_nav_items() as $item) {
        if (in_array($item['href'], $wanted, true)) {
            $items[] = $item;
        }
    }
    return $items;
}

/**
 * Active club name (gyms.name) with a stable fallback for the public headline.
 */
function tbt_public_club_name(): string
{
    static $name = null;
    if ($name !== null) {
        return $name;
    }
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/gyms?id=eq.' . rawurlencode(tbt_resolve_gym_id()) . '&select=name&limit=1'
    );
    $raw = ($res['ok'] && is_array($res['data']) && !empty($res['data'][0]['name']))
        ? trim((string) $res['data'][0]['name'])
        : '';
    $name = $raw !== '' ? $raw : 'TBT Fight Club Wien';
    return $name;
}

function tbt_public_logo_svg(string $class = ''): string
{
    $cls = $class !== '' ? ' class="' . tbt_public_e($class) . '"' : '';
    return '<svg' . $cls . ' viewBox="0 0 140 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">'
        . '<path d="M70 4 L83 18 L77 25 L63 25 L57 18 Z" fill="currentColor"/>'
        . '<path fill-rule="evenodd" d="M70 21 C48 21 36 35 36 53 L47 58 L35 58 L35 84 L41 91 L43 86 L49 102 L58 92 L58 72 L64 68 L64 76 L70 84 L76 76 L76 68 L82 72 L82 92 L91 102 L97 86 L99 91 L105 84 L105 58 L93 58 L104 53 C104 35 92 21 70 21 Z M42 62 L63 67 L60 76 L47 71 Z M98 62 L93 71 L80 76 L77 67 Z" fill="currentColor"/>'
        . '<text x="70" y="51" text-anchor="middle" fill="#1E1E1E" font-family="Oswald, sans-serif" font-weight="700" font-size="25" letter-spacing="1">TBT</text>'
        . '<text x="70" y="116" text-anchor="middle" fill="currentColor" font-family="Oswald, sans-serif" font-weight="700" font-size="14" letter-spacing="2.2">FIGHT CLUB</text>'
        . '</svg>';
}

function tbt_public_icon(string $name): string
{
    $open = '<svg class="pub-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
    $paths = [
        'start' => '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/>',
        'training' => '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 11h18"/>',
        'trial' => '<path d="M5 12h13"/><path d="m13 6 6 6-6 6"/>',
        'events' => '<path d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M7 6H4v2a3 3 0 0 0 3 3"/><path d="M17 6h3v2a3 3 0 0 1-3 3"/><path d="M12 14v4"/><path d="M8.5 20h7"/>',
        'more' => '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
        'account' => '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        'checkin' => '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
        'panel' => '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18"/><path d="M9 9v11"/>',
    ];
    return $open . ($paths[$name] ?? '') . '</svg>';
}

function tbt_public_lang_switch_html(string $extraClass = ''): string
{
    $cls = 'pub-lang' . ($extraClass !== '' ? ' ' . $extraClass : '');
    return '<div class="' . tbt_public_e($cls) . '" role="group" aria-label="Sprache wählen" data-pub-lang-group>'
        . '<button type="button" data-lang-btn="de" aria-label="Deutsch">DE</button>'
        . '<button type="button" data-lang-btn="ru" aria-label="Русский">RU</button>'
        . '</div>';
}

/**
 * @param array<int, array{href: string, key: string, label: string}> $items
 */
function tbt_public_nav_links_html(array $items, string $active, string $class): string
{
    $out = '';
    foreach ($items as $item) {
        $isActive = $item['href'] === $active;
        $aria = $isActive ? ' aria-current="page"' : '';
        $out .= '<a class="' . tbt_public_e($class) . ($isActive ? ' is-active' : '') . '" href="' . tbt_public_e($item['href']) . '" data-i18n="' . tbt_public_e($item['key']) . '"' . $aria . '>'
            . tbt_public_e($item['label']) . '</a>';
    }
    return $out;
}

function tbt_public_header_html(string $active): string
{
    $menuItems = tbt_public_nav_links_html(tbt_public_nav_items(), $active, 'pub-menu__link');
    $primary = tbt_public_nav_links_html(tbt_public_primary_nav_items(), $active, 'pub-header__link');
    $logo = tbt_public_logo_svg('pub-logo__svg');
    $lang = tbt_public_lang_switch_html();

    return '<header class="pub-header" id="pub-header">'
        . '<div class="pub-header__bar">'
        . '<button class="pub-header__icon-btn" type="button" data-pub-menu-toggle aria-expanded="false" aria-controls="pub-menu" aria-label="Menü öffnen">'
        . tbt_public_icon('more') . '<span class="pub-header__icon-label" data-i18n="nav.menu">Menü</span></button>'
        . '<a class="pub-logo" href="/" aria-label="TBT Fight Club Startseite">' . $logo . '</a>'
        . '<div class="pub-header__right">'
        . $lang
        . '<a class="pub-header__icon-btn pub-account" data-pub-account href="/login" aria-label="Anmelden">'
        . tbt_public_icon('account') . '<span class="pub-header__icon-label" data-pub-account-label data-i18n="nav.accountGuest">Anmelden</span></a>'
        . '</div></div>'
        . '<nav class="pub-header__primary" aria-label="Hauptnavigation" data-pub-primary>' . $primary . '</nav>'
        . '</header>'
        . '<div class="pub-menu" id="pub-menu" hidden>'
        . '<div class="pub-menu__panel" role="dialog" aria-modal="true" aria-label="Menü" tabindex="-1">'
        . '<div class="pub-menu__head">'
        . '<span class="pub-menu__title" data-i18n="nav.menuTitle">Menü</span>'
        . '<button class="pub-menu__close" type="button" data-pub-menu-close aria-label="Menü schließen">×</button>'
        . '</div>'
        . tbt_public_lang_switch_html('pub-lang--sheet')
        . '<nav class="pub-menu__nav" aria-label="Hauptnavigation">' . $menuItems . '</nav>'
        . '<a class="pub-menu__account" data-pub-account href="/login" data-pub-account-sheet>'
        . '<span data-pub-account-label data-i18n="nav.accountGuest">Anmelden</span></a>'
        . '<button class="pub-menu__install" type="button" data-pub-install data-i18n="nav.installApp">App installieren</button>'
        . '</div></div>';
}

function tbt_public_dock_html(): string
{
    $item = static function (string $key, string $href, string $icon, string $labelKey, string $label, string $ariaKey, string $aria): string {
        return '<a class="pub-dock__item" href="' . tbt_public_e($href) . '" data-pub-dock="' . tbt_public_e($key) . '"'
            . ' aria-label="' . tbt_public_e($aria) . '" data-pub-aria-key="' . tbt_public_e($ariaKey) . '" data-i18n-aria="' . tbt_public_e($ariaKey) . '">'
            . tbt_public_icon($icon)
            . '<span class="pub-dock__lbl" data-i18n="' . tbt_public_e($labelKey) . '">' . tbt_public_e($label) . '</span></a>';
    };

    return '<nav class="pub-dock" id="pub-dock" aria-label="Schnellzugriff">'
        . $item('start', '/', 'start', 'nav.start', 'Start', 'nav.startAria', 'Startseite')
        . $item('training', '/training', 'training', 'nav.training', 'Training', 'nav.trainingAria', 'Training und Trainingsplan')
        . $item('middle', '/kontakt#probetraining', 'trial', 'dock.trial', 'Probetraining', 'dock.trialAria', 'Probetraining anfragen')
        . ((function_exists('tbt_tournaments_enabled') && !tbt_tournaments_enabled())
            ? ''
            : $item('events', '/turnier', 'events', 'nav.events', 'Turniere', 'nav.eventsAria', 'Turniere und Anmeldung'))
        . '<button class="pub-dock__item" type="button" data-pub-menu-toggle data-pub-dock="more" aria-expanded="false" aria-controls="pub-menu" aria-label="Mehr: Menü öffnen" data-i18n-aria="nav.moreAria">'
        . tbt_public_icon('more')
        . '<span class="pub-dock__lbl" data-i18n="nav.more">Mehr</span></button>'
        . '</nav>';
}

function tbt_public_footer_html(): string
{
    $year = gmdate('Y');
    $links = '';
    foreach (tbt_public_nav_items() as $item) {
        $links .= '<li><a href="' . tbt_public_e($item['href']) . '" data-i18n="' . tbt_public_e($item['key']) . '">' . tbt_public_e($item['label']) . '</a></li>';
    }
    return '<footer class="pub-footer">'
        . '<div class="pub-footer__inner">'
        . '<div class="pub-footer__col pub-footer__brand">'
        . '<p class="pub-footer__name">' . tbt_public_e(tbt_public_club_name()) . '</p>'
        . '<p class="pub-footer__addr">Hasnerstraße 76<br />1160 Wien (U3 / U6)</p>'
        . '<a class="pub-footer__route" href="https://www.google.com/maps/search/?api=1&amp;query=Hasnerstra%C3%9Fe%2076%2C%201160%20Wien" target="_blank" rel="noopener" data-i18n="home.route">Route planen</a>'
        . '</div>'
        . '<ul class="pub-footer__links">' . $links . '</ul>'
        . '<ul class="pub-footer__contact">'
        . '<li><a href="tel:+436765712825">+43 676 571 28 25</a></li>'
        . '<li><a href="https://wa.me/436765712825" target="_blank" rel="noopener">WhatsApp</a></li>'
        . '<li><a href="https://www.instagram.com/tbt_fight_club/" target="_blank" rel="noopener">Instagram @tbt_fight_club</a></li>'
        . '<li><a href="https://www.tiktok.com/@tbt.fight.club" target="_blank" rel="noopener">TikTok @tbt.fight.club</a></li>'
        . '<li>info@tbtfightclub.at</li>'
        . '</ul>'
        . '<p class="pub-footer__legal">© ' . $year . ' ' . tbt_public_e(tbt_public_club_name()) . ' · <span data-i18n="footer.payment">Barzahlung oder Überweisung / Karte im Club</span></p>'
        . '</div></footer>';
}

/* -------------------------------------------------------------------------
 * Schedule ("Heute im Club")
 * ---------------------------------------------------------------------- */

/**
 * Upcoming, non-cancelled club sessions in Europe/Vienna.
 *
 * @return array<int, array{id: string, title: string, starts: DateTimeImmutable, ends: DateTimeImmutable, place: string}>
 */
function tbt_public_sessions_state(int $limit = 8, ?DateTimeImmutable $now = null): array
{
    $tz = new DateTimeZone('Europe/Vienna');
    $utc = new DateTimeZone('UTC');
    $now = $now ?? new DateTimeImmutable('now', $tz);
    $from = $now->setTimezone($utc)->format('Y-m-d\TH:i:s\Z');

    $res = SupabaseClient::request(
        'GET',
        // Only columns the live schema really has: no gym_id (single-gym deployment) and no
        // class_sessions.name (PostgREST 400 / 42703). The course name comes from the join.
        '/rest/v1/class_sessions?cancelled=eq.false&ends_at=gte.' . rawurlencode($from) .
        '&order=starts_at.asc&limit=' . max(1, $limit) .
        '&select=id,starts_at,ends_at,location,mat,class_types(name)'
    );
    if (!($res['ok'] ?? false) || !is_array($res['data'] ?? null)) {
        // Failed request (source down, timeout, invalid payload) is not the same as "nothing scheduled".
        return ['status' => 'error', 'items' => []];
    }

    $out = [];
    foreach ($res['data'] as $row) {
        try {
            $starts = (new DateTimeImmutable((string) $row['starts_at']))->setTimezone($tz);
            $ends = (new DateTimeImmutable((string) $row['ends_at']))->setTimezone($tz);
        } catch (Throwable) {
            continue;
        }
        if ($ends <= $now) {
            continue;
        }
        $title = trim((string) ($row['class_types']['name'] ?? ''));
        if ($title === '') {
            $title = 'Training';
        }
        $place = trim((string) ($row['mat'] ?? ''));
        if ($place === '') {
            $place = trim((string) ($row['location'] ?? ''));
        }
        $out[] = [
            'id' => (string) ($row['id'] ?? ''),
            'title' => $title,
            'starts' => $starts,
            'ends' => $ends,
            'place' => $place,
        ];
    }
    return ['status' => 'ok', 'items' => $out];
}

/**
 * Upcoming, non-cancelled club sessions (empty list when the source fails).
 *
 * @return array<int, array{id: string, title: string, starts: DateTimeImmutable, ends: DateTimeImmutable, place: string}>
 */
function tbt_public_upcoming_sessions(int $limit = 6, ?DateTimeImmutable $now = null): array
{
    $state = tbt_public_sessions_state($limit, $now);
    return $state['items'];
}

/**
 * "Heute im Club" block for the homepage: today's remaining sessions, otherwise
 * the next training day, otherwise an understandable empty state.
 */
function tbt_public_today_html(?DateTimeImmutable $now = null, ?array $state = null): string
{
    $tz = new DateTimeZone('Europe/Vienna');
    $now = $now ?? new DateTimeImmutable('now', $tz);
    $todayKey = $now->format('Y-m-d');

    $state = $state ?? tbt_public_sessions_state(8, $now);
    $sessions = $state['items'] ?? [];

    $today = [];
    $nextDay = null;
    foreach ($sessions as $s) {
        $key = $s['starts']->format('Y-m-d');
        if ($key === $todayKey) {
            $today[] = $s;
        } elseif ($nextDay === null) {
            $nextDay = $key;
        }
    }

    $planLink = '<a class="pub-link" href="/training#plan" data-i18n="home.openPlan">Ganzer Trainingsplan</a>';

    if (($state['status'] ?? 'ok') !== 'ok') {
        // Never claim there is no training when the schedule simply could not be loaded.
        return '<div class="pub-today__empty pub-today__empty--error">'
            . '<p class="pub-today__empty-text" data-i18n="home.todayError">Die Trainingszeiten konnten gerade nicht geladen werden.</p>'
            . $planLink
            . '</div>';
    }

    if (empty($sessions)) {
        return '<div class="pub-today__empty">'
            . '<p class="pub-today__empty-text" data-i18n="home.todayEmpty">Derzeit sind keine Termine veröffentlicht.</p>'
            . $planLink
            . '</div>';
    }

    $rows = '';
    if (!empty($today)) {
        $heading = '<h2 class="pub-h2" data-i18n="home.today">Heute im Club</h2>';
        $shown = array_slice($today, 0, 3);
        $withDate = false;
    } else {
        $coming = array_values(array_filter($sessions, static fn (array $s): bool => $s['starts']->format('Y-m-d') === $nextDay));
        $dayLabel = tbt_public_weekday_label($coming[0]['starts'], 'long');
        $dateLabel = $coming[0]['starts']->format('d.m.Y');
        $heading = '<h2 class="pub-h2" data-i18n="home.nextTraining">Nächstes Training</h2>'
            . '<p class="pub-today__when"><strong>' . $dayLabel . ', ' . $dateLabel . '</strong></p>';
        $shown = array_slice($coming, 0, 3);
        $withDate = true;
    }
    // The heading already names one day; repeat the date only inside rows of a different day.
    if ($withDate) {
        $shownDays = array_values(array_unique(array_map(
            static fn (array $s): string => $s['starts']->format('Y-m-d'),
            $shown
        )));
        $withDate = count($shownDays) > 1;
    }

    // One identical location for every listed session is stated once below the list.
    $places = array_values(array_unique(array_map(static fn (array $s): string => $s['place'], $shown)));
    $sharedPlace = (count($places) === 1 && $places[0] !== '') ? $places[0] : '';
    foreach ($shown as $s) {
        $rows .= tbt_public_session_row_html($s, $withDate, $sharedPlace === '');
    }
    $placeLine = $sharedPlace !== ''
        ? '<p class="pub-today__place">' . tbt_public_e($sharedPlace) . '</p>'
        : '';

    return $heading . '<ul class="pub-today__list">' . $rows . '</ul>' . $placeLine . $planLink;
}

function tbt_public_session_row_html(array $session, bool $withDate, bool $withPlace = true): string
{
    $time = $session['starts']->format('H:i') . ' – ' . $session['ends']->format('H:i');
    // The weekday label is trusted markup (it carries its own data-i18n span), the location
    // is user data — escape only that part, never the joined string.
    $meta = [];
    if ($withDate) {
        $meta[] = tbt_public_weekday_label($session['starts'], 'short') . ', ' . $session['starts']->format('d.m.');
    }
    if ($withPlace && $session['place'] !== '') {
        $meta[] = tbt_public_e($session['place']);
    }
    return '<li class="pub-today__row">'
        . '<span class="pub-today__time">' . tbt_public_e($time) . '</span>'
        . '<span class="pub-today__body"><strong class="pub-today__name">' . tbt_public_course_name_html($session['title']) . '</strong>'
        . (empty($meta) ? '' : '<span class="pub-today__meta">' . implode(' · ', $meta) . '</span>')
        . '</span></li>';
}

/**
 * Escapes a free course name and keeps short parenthesised age ranges together.
 */
function tbt_public_course_name_html(string $title): string
{
    $escaped = tbt_public_e($title);
    return (string) preg_replace('/\(([^()]{1,14})\)/u', '<span class="pub-nowrap">($1)</span>', $escaped);
}

/**
 * Localised weekday label: German text plus the i18n key for RU.
 */
function tbt_public_weekday_label(DateTimeImmutable $when, string $style = 'short'): string
{
    $mapShort = ['Mo' => 'weekday.mon', 'Di' => 'weekday.tue', 'Mi' => 'weekday.wed', 'Do' => 'weekday.thu', 'Fr' => 'weekday.fri', 'Sa' => 'weekday.sat', 'So' => 'weekday.sun'];
    $mapLong = ['Mo' => 'weekday.monLong', 'Di' => 'weekday.tueLong', 'Mi' => 'weekday.wedLong', 'Do' => 'weekday.thuLong', 'Fr' => 'weekday.friLong', 'Sa' => 'weekday.satLong', 'So' => 'weekday.sunLong'];
    $short = $when->format('D');
    $deShort = ['Mon' => 'Mo', 'Tue' => 'Di', 'Wed' => 'Mi', 'Thu' => 'Do', 'Fri' => 'Fr', 'Sat' => 'Sa', 'Sun' => 'So'][$short] ?? '';
    $key = ($style === 'long' ? $mapLong : $mapShort)[$deShort] ?? '';
    if ($key === '') {
        return '';
    }
    return '<span data-i18n="' . $key . '">' . tbt_public_e($deShort) . '</span>';
}

/**
 * WebP-Varianten (…-640.webp, …-960.webp …) zu einem Bildpfad als srcset.
 * Liefert einen leeren String, wenn keine Varianten im Dateisystem liegen.
 */
function tbt_public_webp_srcset(string $src): string
{
    $path = '/' . ltrim($src, '/');
    if (!str_starts_with($path, '/assets/images/')) {
        return '';
    }
    $base = (string) preg_replace('/\.[a-z0-9]+$/i', '', $path);
    $parts = [];
    foreach ([400, 512, 600, 640, 768, 800, 960, 1024, 1344] as $w) {
        $file = __DIR__ . '/..' . $base . '-' . $w . '.webp';
        if (is_file($file)) {
            $parts[] = $base . '-' . $w . '.webp?v=' . (int) (@filemtime($file) ?: 1) . ' ' . $w . 'w';
        }
    }
    return implode(', ', $parts);
}

/**
 * Compact program tiles for the homepage (2x2 on mobile, one row on wide screens).
 *
 * @param array<int, array<string, string>> $programs
 */
function tbt_public_render_program_tiles_html(array $programs): string
{
    if (empty($programs)) {
        return '';
    }
    $shown = array_slice($programs, 0, 4);
    $out = '<div class="pub-tiles pub-tiles--c' . count($shown) . '">';
    foreach ($shown as $idx => $prog) {
        $pair = tbt_program_localized_pair($prog, 'title');
        $title = $pair['de'];
        $img = tbt_sanitize_program_image_url($prog['image_url'] ?? '');
        // The first row sits inside the initial viewport on phones, so it must not wait for a scroll.
        $loading = $idx < 2 ? 'eager' : 'lazy';
        $altAttr = $pair['ru'] !== $pair['de']
            ? ' data-ru-alt="' . tbt_public_e($pair['ru']) . '"'
            : '';
        $imgHtml = '<img src="' . tbt_public_e($img) . '" alt="' . tbt_public_e($title) . '"' . $altAttr . ' width="400" height="300" loading="' . $loading . '" decoding="async" />';
        $srcset = tbt_public_webp_srcset($img);
        if ($srcset !== '') {
            // Auf dem Handy ist die Kachel ~47vw breit: 400w reicht für 2x, statt 1152 px zu laden.
            $imgHtml = '<picture>'
                . '<source type="image/webp" srcset="' . tbt_public_e($srcset) . '" sizes="(max-width: 640px) 47vw, (max-width: 960px) 31vw, 380px" />'
                . $imgHtml
                . '</picture>';
        }
        $out .= '<a class="pub-tile" href="/training#prog-' . tbt_public_e((string) ($prog['id'] ?? '')) . '">'
            . $imgHtml
            . '<span class="pub-tile__title"' . tbt_program_text_attr($pair) . '>' . tbt_public_e($title) . '</span>'
            . '</a>';
    }
    return $out . '</div>';
}

/**
 * Compact membership overview built from the same source as the detail page.
 *
 * @param array<int, array<string, string>> $programs
 */
function tbt_public_render_price_rows_html(array $programs, int $max = 3): string
{
    if (empty($programs)) {
        return '<p class="pub-muted" data-i18n="price.ask">Aktuell sind keine Beiträge veröffentlicht — frag uns direkt.</p>';
    }
    $out = '<ul class="pub-price-list">';
    foreach (array_slice($programs, 0, $max) as $prog) {
        $titlePair = tbt_program_localized_pair($prog, 'title');
        $schedPair = tbt_program_fact_pair($prog, 'schedule');
        $pricePair = tbt_program_fact_pair($prog, 'price');
        $title = $titlePair['de'];
        $price = $pricePair['de'];
        $schedule = $schedPair['de'];
        $out .= '<li class="pub-price-row">'
            . '<span class="pub-price-row__name"' . tbt_program_text_attr($titlePair) . '>' . tbt_public_e($title) . '</span>'
            . ($schedule !== '' ? '<span class="pub-price-row__cond"' . tbt_program_text_attr($schedPair) . '>' . tbt_public_e($schedule) . '</span>' : '')
            . '<strong class="pub-price-row__amount"' . tbt_program_text_attr($pricePair) . '>' . tbt_public_e($price) . '</strong>'
            . '</li>';
    }
    return $out . '</ul>';
}

/**
 * Detail rendering of all programs for /training (age groups, times, prices).
 *
 * @param array<int, array<string, string>> $programs
 */
function tbt_public_render_program_details_html(array $programs): string
{
    if (empty($programs)) {
        return '';
    }
    $out = '';
    foreach ($programs as $prog) {
        $id = (string) ($prog['id'] ?? '');
        $titlePair = tbt_program_localized_pair($prog, 'title');
        $descPair = tbt_program_localized_pair($prog, 'description');
        $schedPair = tbt_program_fact_pair($prog, 'schedule');
        $pricePair = tbt_program_fact_pair($prog, 'price');
        $title = $titlePair['de'];
        $desc = $descPair['de'];
        $sched = $schedPair['de'];
        $price = $pricePair['de'];
        $img = tbt_sanitize_program_image_url($prog['image_url'] ?? '');
        $altAttr = $titlePair['ru'] !== $titlePair['de']
            ? ' data-ru-alt="' . tbt_public_e($titlePair['ru']) . '"'
            : '';
        $out .= '<article class="pub-prog" id="prog-' . tbt_public_e($id) . '">'
            . '<img class="pub-prog__img" src="' . tbt_public_e($img) . '" alt="' . tbt_public_e($title) . '"' . $altAttr . ' width="480" height="360" loading="lazy" decoding="async" />'
            . '<h3 class="pub-h3"' . tbt_program_text_attr($titlePair) . '>' . tbt_public_e($title) . '</h3>'
            . ($desc !== '' ? '<p class="pub-text"' . tbt_program_text_attr($descPair) . '>' . tbt_public_e($desc) . '</p>' : '')
            . '<dl class="pub-prog__facts">'
            . ($sched !== '' ? '<div><dt data-i18n="programs.when">Wann</dt><dd' . tbt_program_text_attr($schedPair) . '>' . tbt_public_e($sched) . '</dd></div>' : '')
            . ($price !== '' ? '<div><dt data-i18n="programs.price">Beitrag</dt><dd' . tbt_program_text_attr($pricePair) . '>' . tbt_public_e($price) . '</dd></div>' : '')
            . '</dl>'
            . '<a class="pub-link" href="/kontakt#probetraining" data-i18n="home.ctaTrial">Probetraining anfragen</a>'
            . '</article>';
    }
    return $out;
}

/**
 * One compact line with the latest published blog post (or nothing).
 */
function tbt_public_render_blog_line_html(): string
{
    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/blog_posts?gym_id=eq.' . rawurlencode(tbt_resolve_gym_id()) .
        '&published=eq.true&order=published_at.desc&limit=1&select=title,slug,published_at'
    );
    if (!($res['ok'] ?? false) || !is_array($res['data'] ?? null) || empty($res['data'][0])) {
        return '';
    }
    $post = $res['data'][0];
    $title = trim((string) ($post['title'] ?? ''));
    $slug = trim((string) ($post['slug'] ?? ''));
    if ($title === '' || $slug === '') {
        return '';
    }
    return '<a class="pub-blogline" href="/blog/' . tbt_public_e($slug) . '">'
        . '<span class="pub-blogline__eyebrow" data-i18n="home.blogLine">Neu im Blog</span>'
        . '<span class="pub-blogline__title">' . tbt_public_e($title) . '</span>'
        . '<span class="pub-blogline__arrow" aria-hidden="true">→</span>'
        . '</a>';
}

/**
 * Compact tournament hint (live or upcoming) — a single line, no big card.
 */
function tbt_public_render_tournament_line_html(?array $tournament = null): string
{
    $tournament = $tournament ?? tbt_get_active_home_tournament();
    if ($tournament === null) {
        return '';
    }
    $status = (string) ($tournament['status'] ?? '');
    if ($status !== 'live' && $status !== 'approved') {
        return '';
    }
    $isLive = $status === 'live';
    $name = trim((string) ($tournament['name'] ?? ''));
    $date = tbt_format_tournament_date($tournament, false);
    // Only the fixed prefix is translated; the tournament name stays as entered.
    $labelKey = $isLive ? 'home.tournamentLive' : 'home.tournamentUpcoming';
    $labelDe = $isLive ? 'Turnier läuft:' : 'Turnier';
    $labelTail = $isLive
        ? ' ' . ($name !== '' ? $name : 'TBT Fight Club')
        : ($name !== '' ? ' ' . $name : '') . ($date !== '' ? ' · ' . $date : '');
    $href = $isLive ? '/turnier' : '/turnier/anmeldung';
    return '<a class="pub-hint" href="' . tbt_public_e($href) . '">'
        . '<span class="pub-hint__dot" aria-hidden="true"></span>'
        . '<span class="pub-hint__text"><span data-i18n="' . tbt_public_e($labelKey) . '">' . tbt_public_e($labelDe) . '</span>'
        . tbt_public_e($labelTail) . '</span>'
        . ($isLive ? '<span class="pub-hint__badge" data-i18n="home.live">LIVE</span>' : '')
        . '</a>';
}

/**
 * Replace a marker pair in the page HTML with rendered content.
 */
function tbt_public_inject_marker(string $html, string $marker, string $content): string
{
    $start = '<!-- ' . $marker . '_START -->';
    $end = '<!-- ' . $marker . '_END -->';
    $startPos = strpos($html, $start);
    $endPos = strpos($html, $end);
    if ($startPos === false || $endPos === false || $endPos < $startPos) {
        return $html;
    }
    return substr($html, 0, $startPos + strlen($start)) . $content . substr($html, $endPos);
}

/**
 * Week plan for /training: upcoming sessions grouped by day (Europe/Vienna).
 */
function tbt_public_week_plan_html(?DateTimeImmutable $now = null): string
{
    $tz = new DateTimeZone('Europe/Vienna');
    $now = $now ?? new DateTimeImmutable('now', $tz);
    $sessions = tbt_public_upcoming_sessions(40, $now);
    if (empty($sessions)) {
        return '<p class="pub-today__empty-text" data-i18n="page.training.empty">Für die nächsten 14 Tage sind keine Termine veröffentlicht.</p>';
    }
    $groups = [];
    foreach ($sessions as $s) {
        $start = $s['starts'];
        if ($start > $now->modify('+14 days')) {
            continue;
        }
        $groups[$start->format('Y-m-d')][] = $s;
    }
    if (empty($groups)) {
        return '<p class="pub-today__empty-text" data-i18n="page.training.empty">Für die nächsten 14 Tage sind keine Termine veröffentlicht.</p>';
    }
    $out = '';
    foreach ($groups as $day => $list) {
        $first = $list[0]['starts'];
        $label = tbt_public_weekday_label($first, 'long') . ', ' . $first->format('d.m.Y');
        $out .= '<h3 class="pub-h3 pub-plan__day">' . $label . '</h3><ul class="pub-plan">';
        foreach ($list as $s) {
            $out .= '<li class="pub-plan__row">'
                . '<span class="pub-plan__when">' . tbt_public_e($s['starts']->format('H:i') . '–' . $s['ends']->format('H:i')) . '</span>'
                . '<span class="pub-plan__what"><strong>' . tbt_public_e($s['title']) . '</strong>'
                . ($s['place'] !== '' ? '<span class="pub-today__meta">' . tbt_public_e($s['place']) . '</span>' : '')
                . '</span></li>';
        }
        $out .= '</ul>';
    }
    return $out;
}

/**
 * Trainer profiles for /ueber-uns (same source as the admin-managed team).
 *
 * @param array<int, array<string, mixed>> $trainers
 */
function tbt_public_trainers_html(array $trainers): string
{
    if (empty($trainers)) {
        return '<p class="pub-muted" data-i18n="page.about.trainersEmpty">Trainerprofile werden gerade ergänzt.</p>';
    }
    $out = '<div class="pub-trainers">';
    foreach ($trainers as $t) {
        $name = (string) ($t['name'] ?? '');
        if ($name === '') {
            continue;
        }
        $role = (string) ($t['role'] ?? '');
        $bio = (string) ($t['bio'] ?? '');
        $photo = (string) ($t['photo_url'] ?? '');
        $out .= '<article class="pub-trainer">'
            . ($photo !== '' ? '<img src="' . tbt_public_e($photo) . '" alt="' . tbt_public_e($name) . '" width="192" height="192" loading="lazy" decoding="async" />' : '')
            . '<div><strong>' . tbt_public_e($name) . '</strong>'
            . ($role !== '' ? '<div class="pub-muted">' . tbt_public_e($role) . '</div>' : '')
            . ($bio !== '' ? '<p class="pub-text">' . tbt_public_e($bio) . '</p>' : '')
            . '</div></article>';
    }
    return $out . '</div>';
}
