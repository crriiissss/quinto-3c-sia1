<?php

require_once __DIR__ . '/_auth.php';

$user = require_login();
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;

function meeting_input(): array {
    $input = json_in();

    $title = field($input, 'meeting_title', 180);
    $date = field($input, 'meeting_date', 10);
    $time = field($input, 'start_time', 8);
    $location = field($input, 'location', 150);
    $agenda = field($input, 'agenda', 5000, false);

    if (!preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $date)) {
        json_out(['error' => 'meeting_date must use YYYY-MM-DD format.'], 422);
    }

// Prevent meetings from being scheduled in the past
    $today = new DateTimeImmutable(
        'now',
        new DateTimeZone('Asia/Manila')
);

if ($date < $today->format('Y-m-d')) {
    json_out([
        'error' => 'Meeting date cannot be in the past. Please select today or a future date.'
    ], 422);
}


    if (!preg_match('/^\\d{2}:\\d{2}(:\\d{2})?$/', $time)) {
        json_out(['error' => 'start_time must use HH:MM or HH:MM:SS format.'], 422);
    }

    return [$title, $date, $time, $location, $agenda === '' ? null : $agenda];
}

switch ($method) {
    case 'GET':
        $sql = "
            SELECT m.*, u.full_name AS created_by_name
            FROM meetings m
            JOIN users u ON u.id = m.created_by
            ORDER BY m.meeting_date, m.start_time
        ";
        json_out(db()->query($sql)->fetchAll());

    case 'POST':
        $officer = require_role('officer');
        [$title, $date, $time, $location, $agenda] = meeting_input();

        $stmt = db()->prepare(
            'INSERT INTO meetings (meeting_title, meeting_date, start_time, location, agenda, created_by)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$title, $date, $time, $location, $agenda, $officer['id']]);

        json_out(['id' => (int)db()->lastInsertId(), 'message' => 'Meeting created.'], 201);

    case 'PUT':
        require_role('officer');

        if ($id < 1) {
            json_out(['error' => 'A valid meeting id is required.'], 400);
        }

        [$title, $date, $time, $location, $agenda] = meeting_input();

        $stmt = db()->prepare(
            'UPDATE meetings
             SET meeting_title = ?, meeting_date = ?, start_time = ?, location = ?, agenda = ?
             WHERE id = ?'
        );
        $stmt->execute([$title, $date, $time, $location, $agenda, $id]);

        if ($stmt->rowCount() === 0) {
            $check = db()->prepare('SELECT id FROM meetings WHERE id = ?');
            $check->execute([$id]);
            if (!$check->fetch()) {
                json_out(['error' => 'Meeting not found.'], 404);
            }
        }

        json_out(['ok' => true, 'message' => 'Meeting updated.']);

    case 'DELETE':
        require_role('officer');

        if ($id < 1) {
            json_out(['error' => 'A valid meeting id is required.'], 400);
        }

        $check = db()->prepare('SELECT COUNT(*) FROM role_assignments WHERE meeting_id = ?');
        $check->execute([$id]);

        if ((int)$check->fetchColumn() > 0) {
            json_out(['error' => 'Delete the meeting role assignments first.'], 409);
        }

        $stmt = db()->prepare('DELETE FROM meetings WHERE id = ?');
        $stmt->execute([$id]);

        if ($stmt->rowCount() === 0) {
            json_out(['error' => 'Meeting not found.'], 404);
        }

        json_out(['ok' => true, 'message' => 'Meeting deleted.']);

    default:
        json_out(['error' => 'Method not allowed.'], 405);
}