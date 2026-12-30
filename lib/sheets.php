<?php
declare(strict_types=1);

const TBT_WINDOW_EARLY_MINUTES = 15;
const TBT_WINDOW_GRACE_MINUTES = 5;

/**
 * Formats a Unix timestamp in Europe/Vienna timezone.
 */
function tbt_format_vienna(int $ts, string $format = 'H:i'): string
{
    $dt = (new DateTimeImmutable('@' . $ts))->setTimezone(new DateTimeZone('Europe/Vienna'));
    return $dt->format($format);
}

/**
 * Evaluates a single session window against a timestamp.
 *
 * Rules:
 * - Earliest allowed: starts_at - 15 min
 * - On time ("Pünktlich"): starts_at - 15 min through starts_at + 5:59 min
 * - Late ("Zu spät"): after starts_at + 5:59 min until ends_at (or nextSessionStart - 15 min)
 *
 * @param array<string, mixed> $session
 * @return array{
 *   allowed: bool,
 *   status: string,
 *   minutesLate: int,
 *   session: array{id: string, name: string, starts_at: string, ends_at: string, label: string},
 *   openAt: string,
 *   onTimeUntil: string,
 *   reason: string
 * }
 */
function tbt_evaluate_session_window(array $session, int $nowTs, ?int $nextSessionStartTs = null): array
{
    $startTs = strtotime((string) ($session['starts_at'] ?? '')) ?: 0;
    $endTs = strtotime((string) ($session['ends_at'] ?? '')) ?: ($startTs + 3600);
    $name = (string) ($session['class_types']['name'] ?? $session['name'] ?? 'Training');
    $startLabel = tbt_format_vienna($startTs, 'H:i');
    $label = "{$name} ({$startLabel})";

    $windowOpen = $startTs - (TBT_WINDOW_EARLY_MINUTES * 60);
    // Inclusive of the full +5 minute (e.g. 18:05:00 – 18:05:59 is still on time)
    $onTimeEnd = $startTs + (TBT_WINDOW_GRACE_MINUTES * 60) + 59;
    $windowClose = $endTs;
    if ($nextSessionStartTs !== null) {
        $nextOpen = $nextSessionStartTs - (TBT_WINDOW_EARLY_MINUTES * 60);
        if ($nextOpen > $windowOpen && $nextOpen < $windowClose) {
            $windowClose = $nextOpen - 1;
        }
    }

    $openAt = tbt_format_vienna($windowOpen, 'H:i');
    $onTimeUntil = tbt_format_vienna($startTs + (TBT_WINDOW_GRACE_MINUTES * 60), 'H:i');

    $sessionInfo = [
        'id' => (string) ($session['id'] ?? ''),
        'name' => $name,
        'starts_at' => (string) ($session['starts_at'] ?? ''),
        'ends_at' => (string) ($session['ends_at'] ?? ''),
        'label' => $label,
    ];

    if ($nowTs < $windowOpen) {
        return [
            'allowed' => false,
            'status' => 'Außerhalb Trainingszeit',
            'minutesLate' => 0,
            'session' => $sessionInfo,
            'openAt' => $openAt,
            'onTimeUntil' => $onTimeUntil,
            'reason' => "Login erst ab {$openAt} Uhr möglich (15 Min. vor {$label}).",
        ];
    }

    if ($nowTs > $windowClose) {
        return [
            'allowed' => false,
            'status' => 'Außerhalb Trainingszeit',
            'minutesLate' => 0,
            'session' => $sessionInfo,
            'openAt' => $openAt,
            'onTimeUntil' => $onTimeUntil,
            'reason' => "Das Trainingsfenster für {$label} ist bereits beendet.",
        ];
    }

    if ($nowTs <= $onTimeEnd) {
        return [
            'allowed' => true,
            'status' => 'Pünktlich',
            'minutesLate' => 0,
            'session' => $sessionInfo,
            'openAt' => $openAt,
            'onTimeUntil' => $onTimeUntil,
            'reason' => '',
        ];
    }

    $minutesLate = max(1, (int) ceil(($nowTs - $startTs) / 60));
    return [
        'allowed' => true,
        'status' => 'Zu spät',
        'minutesLate' => $minutesLate,
        'session' => $sessionInfo,
        'openAt' => $openAt,
        'onTimeUntil' => $onTimeUntil,
        'reason' => '',
    ];
}

/**
 * Matches the current timestamp against upcoming / active non-cancelled class_sessions.
 *
 * @return array{
 *   allowed: bool,
 *   status: string,
 *   minutesLate: int,
 *   session: array{id: string, name: string, starts_at: string, ends_at: string, label: string}|null,
 *   nextOpenAt: string|null,
 *   nextSessionLabel: string|null,
 *   errorMessage: string
 * }
 */
function tbt_match_training_window(?int $nowTs = null): array
{
    $nowTs = $nowTs ?? time();
    $fromIso = gmdate('Y-m-d\TH:i:s\Z', $nowTs - 6 * 3600);
    $toIso = gmdate('Y-m-d\TH:i:s\Z', $nowTs + 48 * 3600);

    $res = SupabaseClient::request(
        'GET',
        '/rest/v1/class_sessions?cancelled=eq.false'
        . '&starts_at=gte.' . rawurlencode($fromIso)
        . '&starts_at=lte.' . rawurlencode($toIso)
        . '&select=id,starts_at,ends_at,cancelled,class_types(name)'
        . '&order=starts_at.asc&limit=30'
    );

    $sessions = ($res['ok'] && is_array($res['data'])) ? $res['data'] : [];
    if (empty($sessions)) {
        return [
            'allowed' => false,
            'status' => 'Außerhalb Trainingszeit',
            'minutesLate' => 0,
            'session' => null,
            'nextOpenAt' => null,
            'nextSessionLabel' => null,
            'errorMessage' => 'Aktuell steht kein Training an. Login ist erst 15 Minuten vor Trainingsbeginn möglich.',
        ];
    }

    $count = count($sessions);
    $nextSession = null;

    for ($i = 0; $i < $count; $i++) {
        $sess = $sessions[$i];
        $nextStartTs = null;
        if ($i + 1 < $count) {
            $nextStartTs = strtotime((string) ($sessions[$i + 1]['starts_at'] ?? '')) ?: null;
        }
        $eval = tbt_evaluate_session_window($sess, $nowTs, $nextStartTs);
        if ($eval['allowed']) {
            return [
                'allowed' => true,
                'status' => $eval['status'],
                'minutesLate' => $eval['minutesLate'],
                'session' => $eval['session'],
                'nextOpenAt' => null,
                'nextSessionLabel' => null,
                'errorMessage' => '',
            ];
        }
        $startTs = strtotime((string) ($sess['starts_at'] ?? '')) ?: 0;
        if ($nextSession === null && $startTs - (TBT_WINDOW_EARLY_MINUTES * 60) > $nowTs) {
            $nextSession = $eval;
        }
    }

    if ($nextSession !== null) {
        $nextDate = tbt_format_vienna(
            (strtotime($nextSession['session']['starts_at']) ?: $nowTs) - (TBT_WINDOW_EARLY_MINUTES * 60),
            'd.m., H:i'
        );
        return [
            'allowed' => false,
            'status' => 'Außerhalb Trainingszeit',
            'minutesLate' => 0,
            'session' => null,
            'nextOpenAt' => $nextSession['openAt'],
            'nextSessionLabel' => $nextSession['session']['label'],
            'errorMessage' => "Login erst 15 Minuten vor Trainingsbeginn möglich (ab {$nextDate} Uhr für {$nextSession['session']['label']}).",
        ];
    }

    return [
        'allowed' => false,
        'status' => 'Außerhalb Trainingszeit',
        'minutesLate' => 0,
        'session' => null,
        'nextOpenAt' => null,
        'nextSessionLabel' => null,
        'errorMessage' => 'Aktuell läuft kein Training. Login ist erst 15 Minuten vor Trainingsbeginn möglich.',
    ];
}

/**
 * Normalised login method for the login log: only "password" and "oauth" are
 * known, everything else (missing, empty, unknown) falls back to "password".
 *
 * @param mixed $raw
 */
function tbt_login_method(mixed $raw): string
{
    $method = is_string($raw) ? strtolower(trim($raw)) : '';
    return in_array($method, ['password', 'oauth'], true) ? $method : 'password';
}

/**
 * Logs a login, registration, or QR check-in event to Google Sheets via Apps Script Web App webhook.
 * Best-effort: never throws or interrupts the user request.
 *
 * @param array<string, mixed> $user
 * @param array<string, mixed>|null $profile
 * @param array<string, mixed>|null $trainingWindow
 */
function tbt_log_login_to_sheet(
    string $event,
    string $method,
    array $user,
    ?array $profile = null,
    ?array $trainingWindow = null
): void {
    $url = defined('TBT_GOOGLE_SHEETS_WEBHOOK_URL') ? trim((string) TBT_GOOGLE_SHEETS_WEBHOOK_URL) : '';
    if ($url === '') {
        return;
    }

    $window = $trainingWindow ?? tbt_match_training_window();

    $secret = defined('TBT_GOOGLE_SHEETS_WEBHOOK_SECRET') ? trim((string) TBT_GOOGLE_SHEETS_WEBHOOK_SECRET) : '';
    $tz = new DateTimeZone('Europe/Vienna');
    $now = new DateTimeImmutable('now', $tz);

    if (is_array($profile) && !empty($profile['full_name'])) {
        $fullName = (string) $profile['full_name'];
    } elseif (isset($user['user_metadata']) && is_array($user['user_metadata']) && !empty($user['user_metadata']['full_name'])) {
        $fullName = (string) $user['user_metadata']['full_name'];
    } elseif (!empty($user['email'])) {
        $fullName = explode('@', (string) $user['email'])[0];
    } else {
        $fullName = 'Unbekannt';
    }

    $email = is_array($profile) && !empty($profile['email'])
        ? (string) $profile['email']
        : (string) ($user['email'] ?? '');

    $role = is_array($profile) && !empty($profile['role'])
        ? (string) $profile['role']
        : '';

    $trainingLabel = is_array($window['session'] ?? null)
        ? (string) ($window['session']['label'] ?? '')
        : '';

    $payload = [
        'event' => $event,
        'method' => $method,
        'timestamp' => $now->format('d.m.Y, H:i:s'),
        'isoTimestamp' => gmdate('c'),
        'userId' => (string) ($user['id'] ?? ''),
        'fullName' => $fullName,
        'email' => $email,
        'role' => $role,
        'training' => $trainingLabel,
        'status' => (string) ($window['status'] ?? ''),
        'minutesLate' => (int) ($window['minutesLate'] ?? 0),
    ];
    if ($secret !== '') {
        $payload['secret'] = $secret;
    }

    $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return;
    }

    try {
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            if ($ch === false) {
                return;
            }
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => $json,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_MAXREDIRS => 3,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 3,
                CURLOPT_TIMEOUT => 5,
            ]);
            curl_exec($ch);
            $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            if ($httpCode >= 400) {
                error_log('[tbt-sheets] webhook failed with HTTP ' . $httpCode);
            }
            curl_close($ch);
            return;
        }

        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Content-Type: application/json\r\n",
                'content' => $json,
                'timeout' => 5,
                'follow_location' => 1,
                'ignore_errors' => true,
            ],
        ]);
        @file_get_contents($url, false, $ctx);
    } catch (Throwable $e) {
        error_log('[tbt-sheets] webhook error: ' . $e->getMessage());
    }
}
