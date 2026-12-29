<?php
declare(strict_types=1);

/**
 * Granular role-based permission mapping (PERM-001).
 * 100% backward-compatible with existing single-role profiles (`owner`, `developer`, `coach`, `trainer`, `member`).
 * Supports future multi-role arrays (`$profile['roles']`) without breaking current schema.
 */

function tbt_role_permissions_map(): array
{
    $all = [
        'members.read', 'members.create', 'members.update', 'members.archive', 'members.export',
        'training.read', 'training.create', 'training.update', 'training.cancel',
        'attendance.read', 'attendance.create', 'attendance.correct',
        'finance.read', 'finance.create', 'finance.confirm', 'finance.refund', 'finance.export',
        'tournaments.manage', 'tournaments.weigh_in', 'tournaments.results', 'tournaments.live',
        'shop.manage', 'shop.orders', 'shop.inventory',
        'communication.create', 'communication.publish', 'communication.send',
        'analytics.read', 'analytics.finance',
        'settings.manage', 'users.manage', 'roles.manage',
    ];

    $staffBase = [
        'members.read',
        'training.read', 'training.create', 'training.update', 'training.cancel',
        'attendance.read', 'attendance.create', 'attendance.correct',
        'tournaments.manage', 'tournaments.weigh_in', 'tournaments.results', 'tournaments.live',
        'shop.manage', 'shop.orders', 'shop.inventory',
        'communication.create', 'communication.publish',
        'analytics.read',
    ];

    return [
        'owner' => $all,
        'developer' => $all,
        'manager' => array_values(array_diff($all, ['roles.manage'])),
        'coach' => $staffBase,
        'trainer' => $staffBase,
        'reception' => [
            'members.read', 'members.create',
            'training.read',
            'attendance.read', 'attendance.create',
            'shop.orders',
        ],
        'tournament_organizer' => [
            'training.read',
            'tournaments.manage', 'tournaments.weigh_in', 'tournaments.results', 'tournaments.live',
        ],
        'referee' => [
            'tournaments.live', 'tournaments.results',
        ],
        'shop_staff' => [
            'shop.manage', 'shop.orders', 'shop.inventory',
        ],
        'parent' => [],
        'member' => [],
    ];
}

/**
 * Resolve all roles of a profile (supports existing `role` string and future `roles` array).
 *
 * @param array<string, mixed>|null $profile
 * @return array<int, string>
 */
function tbt_profile_roles(?array $profile): array
{
    if ($profile === null) {
        return [];
    }
    $roles = [];
    if (!empty($profile['role']) && is_string($profile['role'])) {
        $roles[] = strtolower(trim($profile['role']));
    }
    if (!empty($profile['roles']) && is_array($profile['roles'])) {
        foreach ($profile['roles'] as $r) {
            if (is_string($r) && trim($r) !== '') {
                $roles[] = strtolower(trim($r));
            }
        }
    }
    return array_values(array_unique($roles));
}

/**
 * Compute deduplicated effective permissions for a profile.
 *
 * @param array<string, mixed>|null $profile
 * @return array<int, string>
 */
function tbt_profile_permissions(?array $profile): array
{
    $map = tbt_role_permissions_map();
    $perms = [];
    foreach (tbt_profile_roles($profile) as $role) {
        if (isset($map[$role])) {
            foreach ($map[$role] as $p) {
                $perms[$p] = true;
            }
        }
    }
    return array_keys($perms);
}

/**
 * @param array<string, mixed>|null $profile
 */
function tbt_has_permission(?array $profile, string $permission): bool
{
    return in_array($permission, tbt_profile_permissions($profile), true);
}

/**
 * Require a specific granular permission on an API endpoint.
 *
 * @return array{user: array<string, mixed>, profile: array<string, mixed>}
 */
function require_permission(string $permission): array
{
    $ctx = require_auth();
    if (!tbt_has_permission($ctx['profile'], $permission)) {
        send_json(403, ['error' => 'Fehlende Berechtigung: ' . $permission]);
    }
    return $ctx;
}
