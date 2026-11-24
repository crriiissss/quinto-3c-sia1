<?php
require_once __DIR__ . '/_auth.php';

function get_member_suggestions(): array {
    $sql = "
        SELECT
            u.id,
            u.full_name,
            SUM(
                CASE
                    WHEN ra.status IN ('confirmed', 'completed')
                     AND ra.assigned_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
                    THEN 1 ELSE 0
                END
            ) AS recent_roles,
            MAX(
                CASE
                    WHEN ra.status IN ('confirmed', 'completed')
                    THEN ra.assigned_at
                    ELSE NULL
                END
            ) AS last_role_at
        FROM users u
        LEFT JOIN role_assignments ra ON ra.member_id = u.id
        WHERE u.role = 'member'
        GROUP BY u.id, u.full_name
        ORDER BY recent_roles ASC,
                 (last_role_at IS NOT NULL) ASC,
                 last_role_at ASC,
                 u.full_name ASC
    ";

    return db()->query($sql)->fetchAll();
}