<?php

require_once __DIR__ . '/_rules.php';

$user = require_login();
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
$action = $_GET['action'] ?? '';

const ROLE_ASSIGNMENT_SELECT = "
    SELECT
        ra.*,
        m.meeting_title,
        m.meeting_date,
        m.start_time,
        u.full_name AS member_name,
        c.full_name AS confirmed_by_name
    FROM role_assignments ra
    JOIN meetings m ON m.id = ra.meeting_id
    LEFT JOIN users u ON u.id = ra.member_id
    LEFT JOIN users c ON c.id = ra.confirmed_by
";

switch ($method) {
    case 'GET':
        
        
        if ($action === 'suggestions') {
            try {
            // Check officer permissions inside the try block
            require_role('officer');

            // Retrieve member suggestions
            $suggestions = get_member_suggestions();

            json_out($suggestions);

        } catch (Throwable $e) {
            error_log(
                'Suggestions API Error: ' .
                $e->getMessage() .
                ' in ' . $e->getFile() .
                ':' . $e->getLine()
            );

            json_out([
                'error' => 'Suggestions endpoint failed',
                'diagnostic' => $e->getMessage(),
                'debug_marker' => 'SUGGESTIONS_DIAGNOSTIC_2'
            ], 500);
        }
    }


        if ($user['role'] === 'officer') {
            json_out(db()->query(
                ROLE_ASSIGNMENT_SELECT . ' ORDER BY m.meeting_date, ra.id'
            )->fetchAll());
        }

        $stmt = db()->prepare(
            ROLE_ASSIGNMENT_SELECT . ' WHERE ra.status = ? OR ra.member_id = ?
             ORDER BY m.meeting_date, ra.id'
        );
        $stmt->execute(['open', $user['id']]);
        json_out($stmt->fetchAll());

    case 'POST':
        $input = json_in();

        if ($user['role'] === 'member') {
            $assignmentId = (int)($input['assignment_id'] ?? 0);

            if ($assignmentId < 1) {
                json_out(['error' => 'assignment_id is required.'], 422);
            }

            $db = db();
            $db->beginTransaction();

            $stmt = $db->prepare(
                'SELECT id, status FROM role_assignments WHERE id = ? FOR UPDATE'
            );
            $stmt->execute([$assignmentId]);
            $assignment = $stmt->fetch();

            if (!$assignment) {
                $db->rollBack();
                json_out(['error' => 'Role assignment not found.'], 404);
            }

            if ($assignment['status'] !== 'open') {
                $db->rollBack();
                json_out(['error' => 'This role is not open for sign-up.'], 409);
            }

            $update = $db->prepare(
                "UPDATE role_assignments
                 SET member_id = ?, status = 'pending', signed_up_at = NOW()
                 WHERE id = ? AND status = 'open'"
            );
            $update->execute([$user['id'], $assignmentId]);

            if ($update->rowCount() !== 1) {
                $db->rollBack();
                json_out(['error' => 'This role was just taken. Please choose another.'], 409);
            }

            $db->commit();
            json_out(['ok' => true, 'message' => 'Sign-up submitted for officer approval.'], 201);
        }

        $officer = require_role('officer');
        $meetingId = (int)($input['meeting_id'] ?? 0);
        $roleName = field($input, 'role_name', 80);

        if ($meetingId < 1) {
            json_out(['error' => 'A valid meeting_id is required.'], 422);
        }

        $meetingCheck = db()->prepare('SELECT id FROM meetings WHERE id = ?');
        $meetingCheck->execute([$meetingId]);

        if (!$meetingCheck->fetch()) {
            json_out(['error' => 'Meeting not found.'], 404);
        }

        $stmt = db()->prepare(
            "INSERT INTO role_assignments (meeting_id, role_name, status)
             VALUES (?, ?, 'open')"
        );
        $stmt->execute([$meetingId, $roleName]);

        json_out(['id' => (int)db()->lastInsertId(), 'message' => 'Open role created.'], 201);

    case 'PUT':
        $officer = require_role('officer');

        if ($id < 1) {
            json_out(['error' => 'A valid role assignment id is required.'], 400);
        }

        $input = json_in();
        $putAction = $input['action'] ?? '';

        if ($putAction === 'confirm') {
            $stmt = db()->prepare(
                "UPDATE role_assignments
                 SET status = 'confirmed', confirmed_by = ?, assigned_at = NOW()
                 WHERE id = ? AND status = 'pending' AND member_id IS NOT NULL"
            );
            $stmt->execute([$officer['id'], $id]);

            if ($stmt->rowCount() !== 1) {
                json_out(['error' => 'Only a pending sign-up can be confirmed.'], 409);
            }

            json_out(['ok' => true, 'message' => 'Member sign-up confirmed.']);
        }

        if ($putAction === 'complete') {
            $stmt = db()->prepare(
                "UPDATE role_assignments SET status = 'completed'
                 WHERE id = ? AND status = 'confirmed'"
            );
            $stmt->execute([$id]);

            if ($stmt->rowCount() !== 1) {
                json_out(['error' => 'Only a confirmed assignment can be marked completed.'], 409);
            }

            json_out(['ok' => true, 'message' => 'Role marked as completed.']);
        }

        if ($putAction === 'cancel') {
            $stmt = db()->prepare(
                "UPDATE role_assignments SET status = 'cancelled'
                 WHERE id = ? AND status IN ('open','pending','confirmed')"
            );
            $stmt->execute([$id]);

            if ($stmt->rowCount() !== 1) {
                json_out(['error' => 'This assignment cannot be cancelled.'], 409);
            }

            json_out(['ok' => true, 'message' => 'Role assignment cancelled.']);
        }

        if ($putAction === 'update') {
            $meetingId = (int)($input['meeting_id'] ?? 0);
            $roleName = field($input, 'role_name', 80);

            if ($meetingId < 1) {
                json_out(['error' => 'A valid meeting_id is required.'], 422);
            }

            $meetingCheck = db()->prepare('SELECT id FROM meetings WHERE id = ?');
            $meetingCheck->execute([$meetingId]);

            if (!$meetingCheck->fetch()) {
                json_out(['error' => 'Meeting not found.'], 404);
            }

            $stmt = db()->prepare(
                "UPDATE role_assignments
                 SET meeting_id = ?, role_name = ?
                 WHERE id = ? AND status = 'open'"
            );
            $stmt->execute([$meetingId, $roleName, $id]);

            if ($stmt->rowCount() !== 1) {
                json_out(['error' => 'Only an open role can be edited, or it was not found.'], 409);
            }

            json_out(['ok' => true, 'message' => 'Open role updated.']);
        }

        json_out(['error' => 'action must be confirm, complete, cancel, or update.'], 422);

    case 'DELETE':
        require_role('officer');

        if ($id < 1) {
            json_out(['error' => 'A valid role assignment id is required.'], 400);
        }

        $stmt = db()->prepare('DELETE FROM role_assignments WHERE id = ?');
        $stmt->execute([$id]);

        if ($stmt->rowCount() === 0) {
            json_out(['error' => 'Role assignment not found.'], 404);
        }

        json_out(['ok' => true, 'message' => 'Role assignment deleted.']);

    default:
        json_out(['error' => 'Method not allowed.'], 405);
}