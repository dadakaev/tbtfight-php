<?php
declare(strict_types=1);

/**
 * Simple .env loader (no external dependencies).
 * Existing process environment variables take precedence.
 */
function tbt_load_env(string $path): void
{
    if (!is_file($path) || !is_readable($path)) {
        return;
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        $pos = strpos($line, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($line, 0, $pos));
        $val = trim(substr($line, $pos + 1));
        if ($key === '') {
            continue;
        }
        if ((str_starts_with($val, '"') && str_ends_with($val, '"')) ||
            (str_starts_with($val, "'") && str_ends_with($val, "'"))) {
            $val = substr($val, 1, -1);
        }
        if (getenv($key) === false) {
            putenv("{$key}={$val}");
            $_ENV[$key] = $val;
        }
    }
}

tbt_load_env(__DIR__ . '/.env');
// Fallback to parent Next.js .env.local when running directly inside this repo
tbt_load_env(dirname(__DIR__) . '/.env.local');

function tbt_env(string $key, string $default = ''): string
{
    $val = getenv($key);
    return ($val !== false && $val !== '') ? $val : $default;
}

define('TBT_SUPABASE_URL', rtrim(tbt_env('NEXT_PUBLIC_SUPABASE_URL', tbt_env('SUPABASE_URL', 'https://tbtfight-api.apps.dadakaev.tech')), '/'));
define('TBT_INTERNAL_SUPABASE_URL', rtrim(tbt_env('INTERNAL_SUPABASE_URL', TBT_SUPABASE_URL), '/'));
define('TBT_ANON_KEY', tbt_env('NEXT_PUBLIC_SUPABASE_ANON_KEY', tbt_env('ANON_KEY')));
define('TBT_SERVICE_KEY', tbt_env('SUPABASE_SERVICE_ROLE_KEY', tbt_env('SERVICE_ROLE_KEY')));
define('TBT_CHECKIN_SECRET', tbt_env('CHECKIN_SECRET', 'tbt-dev-secret-change-in-prod'));
define('TBT_SITE_URL', rtrim(tbt_env('NEXT_PUBLIC_SITE_URL', 'https://tbtfight.apps.dadakaev.tech'), '/'));
define('TBT_INVITE_PREFIX', tbt_env('INVITE_CODE_PREFIX', 'TBT'));
define('TBT_INTERNAL_EMAIL_DOMAIN', tbt_env('INTERNAL_EMAIL_DOMAIN', 'tbt.internal'));
define('TBT_WHATSAPP_NUMBER', tbt_env('WHATSAPP_NUMBER', '436765712825'));
define('TBT_CHECKIN_WINDOW_SECONDS', 120);
define('TBT_GOOGLE_SHEETS_WEBHOOK_URL', trim(tbt_env('GOOGLE_SHEETS_WEBHOOK_URL', '')));
define('TBT_GOOGLE_SHEETS_WEBHOOK_SECRET', trim(tbt_env('GOOGLE_SHEETS_WEBHOOK_SECRET', '')));
