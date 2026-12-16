<?php
declare(strict_types=1);

/**
 * Tournament helpers: live board loading, round-robin generation,
 * scoring (Submission 4 / Points-Decision-TKO 3 / Draw 1 / Loss 0) and tie-breakers.
 */

function tbt_is_uuid(string $val): bool
{
    return preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $val) === 1;
}

/**
 * Resolve a tournament by UUID or slug within the TBT gym.
 *
 * @return array<string, mixed>|null
 */
function tbt_find_tournament(string $idOrSlug, bool $publicOnly = false): ?array
{
    $gymId = tbt_resolve_gym_id();
    $filter = tbt_is_uuid($idOrSlug)
        ? 'id=eq.' . rawurlencode($idOrSlug)
        : 'slug=eq.' . rawurlencode($idOrSlug);
    $query = '/rest/v1/tournaments?gym_id=eq.' . rawurlencode($gymId) . '&' . $filter;
    if ($publicOnly) {
        $query .= '&is_public=eq.true&status=in.(approved,live,completed)';
    }
    $query .= '&limit=1';
    $res = SupabaseClient::request('GET', $query);
    if (!$res['ok'] || !is_array($res['data']) || empty($res['data'][0])) {
        return null;
    }
    return $res['data'][0];
}

/**
 * Compute points awarded for a completed match.
 * Submission = 4 pts, Points / Decision / TKO / Walkover / DQ = 3 pts, Draw = 1 pt each.
 *
 * @param array<string, mixed> $match
 * @return array{red: int, blue: int, is_sub: bool}
 */
function tbt_compute_match_points(array $match): array
{
    if (($match['status'] ?? '') !== 'completed') {
        return ['red' => 0, 'blue' => 0, 'is_sub' => false];
    }
    $redId = (string) ($match['red_registration_id'] ?? '');
    $blueId = (string) ($match['blue_registration_id'] ?? '');
    $winnerId = (string) ($match['winner_registration_id'] ?? '');
    $type = (string) ($match['result_type'] ?? 'points');

    if ($type === 'draw' || $winnerId === '') {
        return ['red' => 1, 'blue' => 1, 'is_sub' => false];
    }
    $winPts = $type === 'submission' ? 4 : 3;
    if ($winnerId === $redId) {
        return ['red' => $winPts, 'blue' => 0, 'is_sub' => $type === 'submission'];
    }
    if ($winnerId === $blueId) {
        return ['red' => 0, 'blue' => $winPts, 'is_sub' => $type === 'submission'];
    }
    return ['red' => 0, 'blue' => 0, 'is_sub' => false];
}

/**
 * Build the complete tournament board with entries, divisions, matches,
 * live/next queues, per-division rankings (with head-to-head tie-breaker) and overall ranking.
 *
 * @return array<string, mixed>|null
 */
function tbt_build_tournament_board(string $idOrSlug, bool $includePrivate = false): ?array
{
    $tournament = tbt_find_tournament($idOrSlug, !$includePrivate);
    if ($tournament === null) {
        return null;
    }
    $tid = (string) $tournament['id'];

    $divRes = SupabaseClient::request(
        'GET',
        '/rest/v1/tournament_divisions?tournament_id=eq.' . rawurlencode($tid) .
        '&order=sort_order.asc,created_at.asc'
    );
    $divisions = ($divRes['ok'] && is_array($divRes['data'])) ? $divRes['data'] : [];

    $regRes = SupabaseClient::request(
        'GET',
        '/rest/v1/tournament_registrations?tournament_id=eq.' . rawurlencode($tid) .
        '&order=created_at.asc'
    );
    $rawRegs = ($regRes['ok'] && is_array($regRes['data'])) ? $regRes['data'] : [];

    $matchRes = SupabaseClient::request(
        'GET',
        '/rest/v1/tournament_matches?tournament_id=eq.' . rawurlencode($tid) .
        '&order=match_order.asc,created_at.asc'
    );
    $rawMatches = ($matchRes['ok'] && is_array($matchRes['data'])) ? $matchRes['data'] : [];

    $profileIds = array_values(array_unique(array_filter(array_map(
        static fn(array $r): string => (string) ($r['profile_id'] ?? ''),
        $rawRegs
    ))));
    $profileMap = [];
    if (!empty($profileIds)) {
        $inList = implode(',', array_map('rawurlencode', $profileIds));
        $selectCols = $includePrivate ? 'id,full_name,phone' : 'id,full_name';
        $pRes = SupabaseClient::request('GET', '/rest/v1/profiles?id=in.(' . $inList . ')&select=' . $selectCols);
        if ($pRes['ok'] && is_array($pRes['data'])) {
            foreach ($pRes['data'] as $p) {
                $profileMap[(string) $p['id']] = $p;
            }
        }
    }

    $divMap = [];
    foreach ($divisions as $d) {
        $divMap[(string) $d['id']] = $d;
    }

    // Initialize stats per registration
    $stats = [];
    $entries = [];
    $entryMap = [];
    foreach ($rawRegs as $r) {
        $rid = (string) ($r['id'] ?? '');
        $pid = (string) ($r['profile_id'] ?? '');
        $prof = $pid !== '' ? ($profileMap[$pid] ?? null) : null;
        $displayName = $prof !== null
            ? (string) ($prof['full_name'] ?? 'Mitglied')
            : (string) ($r['guest_name'] ?? 'Gast');
        $club = trim((string) ($r['guest_club'] ?? ''));
        if ($club === '') {
            $club = $pid !== '' ? 'TBT Fight Club' : 'Gast';
        }
        $regStatus = (string) ($r['status'] ?? 'pending');
        if (!$includePrivate && in_array($regStatus, ['pending', 'denied', 'no_show'], true)) {
            continue;
        }
        $divId = isset($r['division_id']) && $r['division_id'] !== null ? (string) $r['division_id'] : null;

        $entry = [
            'id' => $rid,
            'tournament_id' => $tid,
            'profile_id' => $pid !== '' ? $pid : null,
            'name' => $displayName,
            'club' => $club,
            'is_member' => $pid !== '',
            'discipline' => (string) ($r['discipline'] ?? 'grappling'),
            'division_id' => $divId,
            'division_name' => $divId !== null && isset($divMap[$divId]) ? (string) $divMap[$divId]['name'] : null,
            'experience_level' => (string) ($r['experience_level'] ?? 'beginner'),
            'age_group' => $r['age_group'] ?? null,
            'weight_category' => $r['weight_category'] ?? null,
            'actual_weight_kg' => $r['actual_weight_kg'] !== null ? (float) $r['actual_weight_kg'] : null,
            'weighed_in' => (bool) ($r['weighed_in'] ?? false),
            'has_headgear' => (bool) ($r['has_headgear'] ?? false),
            'has_shinguards' => (bool) ($r['has_shinguards'] ?? false),
            'status' => $regStatus,
            'final_placement' => $r['final_placement'] !== null ? (int) $r['final_placement'] : null,
            'source' => (string) ($r['source'] ?? 'admin'),
        ];
        if ($includePrivate) {
            $entry['guest_contact'] = $r['guest_contact'] ?? null;
            $entry['phone'] = $prof['phone'] ?? null;
            $entry['notes'] = $r['notes'] ?? null;
            $entry['weighed_in_at'] = $r['weighed_in_at'] ?? null;
            $entry['created_at'] = $r['created_at'] ?? null;
        }

        $stats[$rid] = [
            'fights' => 0,
            'wins' => 0,
            'draws' => 0,
            'losses' => 0,
            'subs' => 0,
            'points' => 0,
            'score_for' => 0,
            'score_against' => 0,
        ];
        $entryMap[$rid] = $entry;
        $entries[] = $entry;
    }

    // Track head-to-head winners within divisions for 2-way tie breaking
    $headToHead = [];
    $matches = [];
    $liveMatch = null;
    $nextMatches = [];
    $completedMatches = [];

    foreach ($rawMatches as $m) {
        $mid = (string) ($m['id'] ?? '');
        $divId = (string) ($m['division_id'] ?? '');
        $redId = (string) ($m['red_registration_id'] ?? '');
        $blueId = (string) ($m['blue_registration_id'] ?? '');
        if (!isset($entryMap[$redId]) || !isset($entryMap[$blueId])) {
            continue;
        }
        $mStatus = (string) ($m['status'] ?? 'scheduled');
        if ($mStatus === 'cancelled' && !$includePrivate) {
            continue;
        }

        $pts = tbt_compute_match_points($m);
        $redScore = (int) ($m['red_score'] ?? 0);
        $blueScore = (int) ($m['blue_score'] ?? 0);
        $winnerId = isset($m['winner_registration_id']) && $m['winner_registration_id'] !== null
            ? (string) $m['winner_registration_id']
            : null;
        $rType = $m['result_type'] ?? null;

        if ($mStatus === 'completed') {
            $stats[$redId]['fights']++;
            $stats[$blueId]['fights']++;
            $stats[$redId]['points'] += $pts['red'];
            $stats[$blueId]['points'] += $pts['blue'];
            $stats[$redId]['score_for'] += $redScore;
            $stats[$redId]['score_against'] += $blueScore;
            $stats[$blueId]['score_for'] += $blueScore;
            $stats[$blueId]['score_against'] += $redScore;

            if ($rType === 'draw' || $winnerId === null) {
                $stats[$redId]['draws']++;
                $stats[$blueId]['draws']++;
            } elseif ($winnerId === $redId) {
                $stats[$redId]['wins']++;
                $stats[$blueId]['losses']++;
                if ($pts['is_sub']) {
                    $stats[$redId]['subs']++;
                }
                $headToHead[$divId][$redId][$blueId] = ($headToHead[$divId][$redId][$blueId] ?? 0) + 1;
            } elseif ($winnerId === $blueId) {
                $stats[$blueId]['wins']++;
                $stats[$redId]['losses']++;
                if ($pts['is_sub']) {
                    $stats[$blueId]['subs']++;
                }
                $headToHead[$divId][$blueId][$redId] = ($headToHead[$divId][$blueId][$redId] ?? 0) + 1;
            }
        }

        $formatted = [
            'id' => $mid,
            'tournament_id' => $tid,
            'division_id' => $divId,
            'division_name' => $divMap[$divId]['name'] ?? 'Klasse',
            'discipline' => $divMap[$divId]['discipline'] ?? 'grappling',
            'match_order' => (int) ($m['match_order'] ?? 1),
            'round_label' => $m['round_label'] ?? null,
            'red_registration_id' => $redId,
            'red_name' => $entryMap[$redId]['name'],
            'red_club' => $entryMap[$redId]['club'],
            'red_weight_kg' => $entryMap[$redId]['actual_weight_kg'],
            'blue_registration_id' => $blueId,
            'blue_name' => $entryMap[$blueId]['name'],
            'blue_club' => $entryMap[$blueId]['club'],
            'blue_weight_kg' => $entryMap[$blueId]['actual_weight_kg'],
            'winner_registration_id' => $winnerId,
            'result_type' => $rType,
            'red_score' => $redScore,
            'blue_score' => $blueScore,
            'red_points_awarded' => $pts['red'],
            'blue_points_awarded' => $pts['blue'],
            'duration_sec' => $m['duration_sec'] !== null ? (int) $m['duration_sec'] : null,
            'notes' => $m['notes'] ?? null,
            'status' => $mStatus,
            'started_at' => $m['started_at'] ?? null,
            'completed_at' => $m['completed_at'] ?? null,
        ];
        $matches[] = $formatted;

        if ($mStatus === 'live' && $liveMatch === null) {
            $liveMatch = $formatted;
        } elseif ($mStatus === 'scheduled') {
            $nextMatches[] = $formatted;
        } elseif ($mStatus === 'completed') {
            $completedMatches[] = $formatted;
        }
    }

    // Merge computed stats back onto entries
    $enrichedEntries = [];
    foreach ($entries as $e) {
        $s = $stats[$e['id']];
        $e['fights'] = $s['fights'];
        $e['wins'] = $s['wins'];
        $e['draws'] = $s['draws'];
        $e['losses'] = $s['losses'];
        $e['subs'] = $s['subs'];
        $e['points'] = $s['points'];
        $e['score_diff'] = $s['score_for'] - $s['score_against'];
        $enrichedEntries[] = $e;
    }

    $sortRows = static function (array $rows, ?string $divId = null) use ($headToHead): array {
        usort($rows, static function (array $a, array $b) use ($divId, $headToHead): int {
            if ($a['points'] !== $b['points']) {
                return $b['points'] <=> $a['points'];
            }
            if ($divId !== null) {
                $aBeatB = $headToHead[$divId][$a['id']][$b['id']] ?? 0;
                $bBeatA = $headToHead[$divId][$b['id']][$a['id']] ?? 0;
                if ($aBeatB !== $bBeatA) {
                    return $bBeatA <=> $aBeatB;
                }
            }
            if ($a['subs'] !== $b['subs']) {
                return $b['subs'] <=> $a['subs'];
            }
            if ($a['wins'] !== $b['wins']) {
                return $b['wins'] <=> $a['wins'];
            }
            if ($a['score_diff'] !== $b['score_diff']) {
                return $b['score_diff'] <=> $a['score_diff'];
            }
            $wa = $a['actual_weight_kg'] ?? 999.0;
            $wb = $b['actual_weight_kg'] ?? 999.0;
            if ($wa !== $wb) {
                return $wa <=> $wb;
            }
            return strcasecmp($a['name'], $b['name']);
        });
        foreach ($rows as $idx => &$row) {
            $row['rank'] = $idx + 1;
        }
        unset($row);
        return $rows;
    };

    $divisionRankings = [];
    foreach ($divisions as $d) {
        $did = (string) $d['id'];
        $divRows = array_values(array_filter(
            $enrichedEntries,
            static fn(array $e): bool => $e['division_id'] === $did && !in_array($e['status'], ['pending', 'denied', 'no_show'], true)
        ));
        $divisionRankings[] = [
            'division' => $d,
            'rows' => $sortRows($divRows, $did),
        ];
    }

    $activeOverall = array_values(array_filter(
        $enrichedEntries,
        static fn(array $e): bool => !in_array($e['status'], ['pending', 'denied', 'no_show'], true)
    ));
    $pendingEntriesCount = count(array_filter(
        $enrichedEntries,
        static fn(array $e): bool => $e['status'] === 'pending'
    ));
    $overallRankings = $sortRows($activeOverall, null);

    // Club / Team leaderboard (only meaningful if multiple clubs, still great to compute)
    $clubStats = [];
    foreach ($activeOverall as $e) {
        $c = $e['club'];
        if (!isset($clubStats[$c])) {
            $clubStats[$c] = ['club' => $c, 'fighters' => 0, 'wins' => 0, 'subs' => 0, 'points' => 0];
        }
        $clubStats[$c]['fighters']++;
        $clubStats[$c]['wins'] += $e['wins'];
        $clubStats[$c]['subs'] += $e['subs'];
        $clubStats[$c]['points'] += $e['points'];
    }
    $clubRankings = array_values($clubStats);
    usort($clubRankings, static function (array $a, array $b): int {
        return ($b['points'] <=> $a['points'])
            ?: ($b['subs'] <=> $a['subs'])
            ?: ($b['wins'] <=> $a['wins'])
            ?: strcasecmp($a['club'], $b['club']);
    });

    return [
        'tournament' => $tournament,
        'divisions' => $divisions,
        'entries' => $enrichedEntries,
        'matches' => $matches,
        'liveMatch' => $liveMatch,
        'nextMatches' => array_slice($nextMatches, 0, 5),
        'completedMatches' => array_reverse($completedMatches),
        'divisionRankings' => $divisionRankings,
        'overallRankings' => $overallRankings,
        'clubRankings' => $clubRankings,
        'summary' => [
            'entriesCount' => count($activeOverall),
            'pendingCount' => $pendingEntriesCount,
            'checkedInCount' => count(array_filter($activeOverall, static fn(array $e): bool => $e['status'] === 'checked_in' || $e['weighed_in'])),
            'matchesTotal' => count($matches),
            'matchesCompleted' => count($completedMatches),
            'matchesScheduled' => count($nextMatches),
            'hasLive' => $liveMatch !== null,
        ],
    ];
}

/**
 * Generate round-robin rounds using the Circle method so fighters rest between bouts.
 *
 * @param array<int, string> $regIds
 * @return array<int, array{round: int, red: string, blue: string}>
 */
function tbt_generate_round_robin_rounds(array $regIds): array
{
    $list = array_values($regIds);
    $n = count($list);
    if ($n < 2) {
        return [];
    }
    $hasBye = ($n % 2) === 1;
    if ($hasBye) {
        $list[] = '__BYE__';
        $n++;
    }
    $rounds = $n - 1;
    $half = intdiv($n, 2);
    $pairs = [];

    for ($r = 1; $r <= $rounds; $r++) {
        for ($i = 0; $i < $half; $i++) {
            $a = $list[$i];
            $b = $list[$n - 1 - $i];
            if ($a !== '__BYE__' && $b !== '__BYE__') {
                $pairs[] = [
                    'round' => $r,
                    'red' => ($r % 2 === 1) ? $a : $b,
                    'blue' => ($r % 2 === 1) ? $b : $a,
                ];
            }
        }
        // Rotate all except index 0
        $fixed = $list[0];
        $tail = array_slice($list, 1);
        $last = array_pop($tail);
        array_unshift($tail, $last);
        $list = array_merge([$fixed], $tail);
    }

    return $pairs;
}
