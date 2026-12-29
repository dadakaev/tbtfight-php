<?php
declare(strict_types=1);

/**
 * Lightweight Supabase Auth & PostgREST client using cURL.
 */
final class SupabaseClient
{
    /**
     * Perform an HTTP request against the Supabase instance.
     *
     * @param array<string, mixed>|null $jsonBody
     * @param array<string, string>     $extraHeaders
     * @return array{ok: bool, status: int, data: mixed, headers: array<string, string>, raw: string}
     */
    public static function request(
        string $method,
        string $path,
        ?array $jsonBody = null,
        array $extraHeaders = [],
        bool $useServiceRole = true,
        ?string $bearerOverride = null
    ): array {
        $url = TBT_INTERNAL_SUPABASE_URL . $path;
        $key = $useServiceRole ? TBT_SERVICE_KEY : TBT_ANON_KEY;
        $authToken = $bearerOverride ?? $key;

        $headers = [
            'apikey: ' . $key,
            'Authorization: Bearer ' . $authToken,
            'Content-Type: application/json',
        ];
        foreach ($extraHeaders as $hKey => $hVal) {
            $headers[] = "{$hKey}: {$hVal}";
        }

        $ch = curl_init($url);
        $respHeaders = [];
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => strtoupper($method),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$respHeaders): int {
                $len = strlen($line);
                $parts = explode(':', $line, 2);
                if (count($parts) === 2) {
                    $respHeaders[strtolower(trim($parts[0]))] = trim($parts[1]);
                }
                return $len;
            },
        ]);

        if ($jsonBody !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($jsonBody, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        }

        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($raw === false) {
            return [
                'ok' => false,
                'status' => 0,
                'data' => ['error' => $curlErr ?: 'Supabase request failed'],
                'headers' => $respHeaders,
                'raw' => '',
            ];
        }

        $decoded = $raw !== '' ? json_decode($raw, true) : null;
        return [
            'ok' => $status >= 200 && $status < 300,
            'status' => $status,
            'data' => $decoded,
            'headers' => $respHeaders,
            'raw' => $raw,
        ];
    }

    /**
     * Validate a Supabase access token and return the auth user object or null.
     *
     * @return array<string, mixed>|null
     */
    public static function getUserFromToken(string $accessToken): ?array
    {
        if ($accessToken === '') {
            return null;
        }
        $res = self::request('GET', '/auth/v1/user', null, [], false, $accessToken);
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data']['id'])) {
            return null;
        }
        return $res['data'];
    }

    /**
     * Generate a UUIDv4 string.
     */
    public static function uuidv4(): string
    {
        $data = random_bytes(16);
        $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
        $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
    }

    /**
     * Generate a human-readable single-use invite code without ambiguous chars (0,1,I,O).
     */
    public static function generateInviteCode(): string
    {
        $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $max = strlen($chars) - 1;
        $suffix = '';
        for ($i = 0; $i < 8; $i++) {
            $suffix .= $chars[random_int(0, $max)];
        }
        return strtoupper(TBT_INVITE_PREFIX) . '-' . $suffix;
    }

    /**
     * Fetch the primary TBT Fight Club gym record.
     *
     * @return array<string, mixed>|null
     */
    public static function getTbtGym(): ?array
    {
        $res = self::request('GET', '/rest/v1/gyms?slug=eq.tbt&select=id,slug,name&limit=1');
        if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
            return null;
        }
        return $res['data'][0];
    }

    /**
     * Get the profile for an auth user, creating a default member profile if missing.
     *
     * @param array<string, mixed> $user
     * @return array<string, mixed>|null
     */
    public static function getOrCreateProfile(array $user): ?array
    {
        $id = (string) ($user['id'] ?? '');
        if ($id === '') {
            return null;
        }
        $res = self::request('GET', '/rest/v1/profiles?id=eq.' . rawurlencode($id) . '&select=*&limit=1');
        if ($res['ok'] && is_array($res['data']) && !empty($res['data'][0])) {
            return $res['data'][0];
        }

        $gym = self::getTbtGym();
        if ($gym === null) {
            return null;
        }

        $email = (string) ($user['email'] ?? '');
        $fullName = (string) ($user['user_metadata']['full_name'] ?? '');
        if ($fullName === '') {
            $fullName = $email !== '' ? explode('@', $email)[0] : 'Mitglied';
        }

        $create = self::request('POST', '/rest/v1/profiles', [
            'id' => $id,
            'full_name' => $fullName,
            'email' => $email,
            'role' => 'member',
            'language' => 'de',
            'gym_id' => $gym['id'],
        ], ['Prefer' => 'return=representation']);

        if (!$create['ok'] || !is_array($create['data']) || empty($create['data'][0])) {
            return null;
        }
        return $create['data'][0];
    }

    /**
     * @param array<string, mixed>|null $profile
     */
    public static function isStaff(?array $profile): bool
    {
        if ($profile === null) {
            return false;
        }
        return in_array((string) ($profile['role'] ?? ''), ['owner', 'coach', 'trainer', 'developer'], true);
    }

    /**
     * @param array<string, mixed>|null $profile
     */
    public static function isOwner(?array $profile): bool
    {
        if ($profile === null) {
            return false;
        }
        return in_array((string) ($profile['role'] ?? ''), ['owner', 'developer'], true);
    }

    /**
     * Upload a binary object to Supabase Storage using the service role key.
     *
     * @return array{ok: bool, status: int, public_url: string, error: string}
     */
    public static function uploadObject(string $bucket, string $objectPath, string $bytes, string $contentType): array
    {
        $cleanBucket = preg_replace('/[^a-zA-Z0-9_-]/', '', $bucket) ?? '';
        $segments = array_values(array_filter(
            explode('/', ltrim($objectPath, '/')),
            static fn (string $seg): bool => $seg !== '' && $seg !== '.' && $seg !== '..'
        ));
        $encodedPath = implode('/', array_map('rawurlencode', $segments));
        if ($cleanBucket === '' || $encodedPath === '') {
            return ['ok' => false, 'status' => 400, 'public_url' => '', 'error' => 'Ungültiger Speicherpfad'];
        }

        $url = TBT_INTERNAL_SUPABASE_URL . '/storage/v1/object/' . $cleanBucket . '/' . $encodedPath;
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => 'POST',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => [
                'apikey: ' . TBT_SERVICE_KEY,
                'Authorization: Bearer ' . TBT_SERVICE_KEY,
                'Content-Type: ' . $contentType,
                'x-upsert: true',
                'Cache-Control: max-age=31536000',
            ],
            CURLOPT_POSTFIELDS => $bytes,
            CURLOPT_TIMEOUT => 20,
        ]);

        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($raw === false || $status < 200 || $status >= 300) {
            $decoded = is_string($raw) ? json_decode($raw, true) : null;
            $errMsg = is_array($decoded) ? (string) ($decoded['message'] ?? $decoded['error'] ?? '') : '';
            return [
                'ok' => false,
                'status' => $status,
                'public_url' => '',
                'error' => $errMsg !== '' ? $errMsg : ($curlErr ?: 'Upload zu Supabase Storage fehlgeschlagen'),
            ];
        }

        return [
            'ok' => true,
            'status' => $status,
            'public_url' => TBT_SUPABASE_URL . '/storage/v1/object/public/' . $cleanBucket . '/' . $encodedPath,
            'error' => '',
        ];
    }
}
