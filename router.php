<?php
declare(strict_types=1);

/**
 * Built-in PHP dev server router:
 *   php -S 0.0.0.0:8080 router.php
 */
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$fullPath = __DIR__ . $uri;

if ($uri !== '/' && is_file($fullPath) && !str_ends_with($fullPath, '.php') && !str_starts_with($uri, '/lib/')) {
    return false;
}

require __DIR__ . '/index.php';
