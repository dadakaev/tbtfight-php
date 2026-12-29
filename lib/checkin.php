<?php
declare(strict_types=1);

function tbt_base64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function tbt_base64url_decode(string $data): string|false
{
    $padded = str_pad(strtr($data, '-_', '+/'), (int) (ceil(strlen($data) / 4) * 4), '=');
    return base64_decode($padded, true);
}

function tbt_current_window(): int
{
    return intdiv(time(), TBT_CHECKIN_WINDOW_SECONDS);
}

function tbt_sign_token(string $sessionId, int $window): string
{
    if (TBT_CHECKIN_SECRET === '') {
        throw new RuntimeException('CHECKIN_SECRET ist nicht konfiguriert.');
    }
    $mac = hash_hmac('sha256', "{$sessionId}:{$window}", TBT_CHECKIN_SECRET, true);
    return tbt_base64url_encode($mac);
}

function tbt_generate_checkin_token(string $sessionId): string
{
    $win = tbt_current_window();
    return $sessionId . '.' . $win . '.' . tbt_sign_token($sessionId, $win);
}

function tbt_verify_checkin_token(string $token): ?string
{
    if ($token === '') {
        return null;
    }
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        return null;
    }
    [$sessionId, $winStr, $hmac] = $parts;
    if (!ctype_digit($winStr)) {
        return null;
    }
    $win = (int) $winStr;
    $cur = tbt_current_window();
    if ($win !== $cur && $win !== $cur - 1) {
        return null;
    }

    $expected = tbt_sign_token($sessionId, $win);
    $a = tbt_base64url_decode($hmac);
    $b = tbt_base64url_decode($expected);
    if ($a === false || $b === false || strlen($a) !== strlen($b) || !hash_equals($a, $b)) {
        return null;
    }
    return $sessionId;
}
