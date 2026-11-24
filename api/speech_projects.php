<?php

require_once __DIR__ . '/_auth.php';

$user = require_login();
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;

function project_input(): array {
    $input = json_in();

    $memberId = (int)($input['member_id'] ?? 0);
    $title = field($input, 'project_title', 180);
    $description = field($input, 'project_description', 5000, false);
    $status = $input['status'] ?? 'not_started';
    $notes = field($input, 'notes', 5000, false);

    $validStatuses = ['not_started', 'in_progress', 'completed'];

    if ($memberId < 1) {
        json_out(['error' => 'A valid member_id is required.'], 422);
    }

    if (!in_array($status, $validStatuses, true)) {
        json_out(['error' => 'status must be not_started, in_progress, or completed.'], 422);
    }

    $memberCheck = db()->prepare("SELECT id FROM users WHERE id = ? AND role = 'member'");
    $memberCheck->execute([$memberId]);

    if (!$memberCheck->fetch()) {
        json_out(['error' => 'The selected member does not exist.'], 422);
    }

    return [
        $memberId,
        $title,
        $description === '' ? null : $description,
        $status,
        $notes === '' ? null : $notes,
    ];
}

switch ($method) {
    case 'GET':
        $sql = "
            SELECT sp.*, u.full_name AS member_name
            FROM speech_projects sp
            JOIN users u ON u.id = sp.member_id
        ";

        if ($user['role'] === 'officer') {
            json_out(db()->query($sql . ' ORDER BY u.full_name, sp.project_title')->fetchAll());
        }

        // Important: Members can only see records where member_id is their own user id.
        $stmt = db()->prepare($sql . ' WHERE sp.member_id = ? ORDER BY sp.project_title');
        $stmt->execute([$user['id']]);
        json_out($stmt->fetchAll());

    case 'POST':
        require_role('officer');
        [$memberId, $title, $description, $status, $notes] = project_input();
        $completedAt = $status === 'completed' ? date('Y-m-d H:i:s') : null;

        $stmt = db()->prepare(
            'INSERT INTO speech_projects
             (member_id, project_title, project_description, status, completed_at, notes)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$memberId, $title, $description, $status, $completedAt, $notes]);

        json_out(['id' => (int)db()->lastInsertId(), 'message' => 'Speech project created.'], 201);

    case 'PUT':
        require_role('officer');

        if ($id < 1) {
            json_out(['error' => 'A valid speech project id is required.'], 400);
        }

        [$memberId, $title, $description, $status, $notes] = project_input();
        $completedAt = $status === 'completed' ? date('Y-m-d H:i:s') : null;

        $stmt = db()->prepare(
            'UPDATE speech_projects
             SET member_id = ?, project_title = ?, project_description = ?,
                 status = ?, completed_at = ?, notes = ?
             WHERE id = ?'
        );
        $stmt->execute([$memberId, $title, $description, $status, $completedAt, $notes, $id]);

        $check = db()->prepare('SELECT id FROM speech_projects WHERE id = ?');
        $check->execute([$id]);

        if (!$check->fetch()) {
            json_out(['error' => 'Speech project not found.'], 404);
        }

        json_out(['ok' => true, 'message' => 'Speech project updated.']);

    case 'DELETE':
        require_role('officer');

        if ($id < 1) {
            json_out(['error' => 'A valid speech project id is required.'], 400);
        }

        $stmt = db()->prepare('DELETE FROM speech_projects WHERE id = ?');
        $stmt->execute([$id]);

        if ($stmt->rowCount() === 0) {
            json_out(['error' => 'Speech project not found.'], 404);
        }

        json_out(['ok' => true, 'message' => 'Speech project deleted.']);

    default:
        json_out(['error' => 'Method not allowed.'], 405);
}