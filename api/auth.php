<?php

require_once __DIR__ . '/_auth.php';

$action = $_GET['action'] ?? '';

if ($action === 'me') {
    json_out(['user' => require_login()]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_out(['error' => 'Method not allowed.'], 405);
}

if ($action === 'logout') {
    $_SESSION = [];
    session_destroy();
    json_out(['ok' => true]);
}

if ($action !== 'login') {
    json_out(['error' => 'Unknown action.'], 400);
}

$input = json_in();
$email = field($input, 'email', 150);
$password = (string)($input['password'] ?? '');

$stmt = db()->prepare(
    'SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?'
);
$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    json_out(['error' => 'Incorrect email or password.'], 401);
}

session_regenerate_id(true);
unset($user['password_hash']);
$user['id'] = (int)$user['id'];
$_SESSION = ['user' => $user];

json_out(['user' => $user]);