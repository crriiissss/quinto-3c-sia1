<?php
require_once __DIR__ . '/_db.php';

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_set_cookie_params([
        'httponly' => true,
        'samesite' => 'Lax',
        'path' => '/',
    ]);
    session_start();
}

function current_user(): ?array {
    return $_SESSION['user'] ?? null;
}

function require_login(): array {
    $user = current_user();

    if (!$user) {
        json_out(['error' => 'Please log in first.'], 401);
    }

    return $user;
}

function require_role(string $role): array {
    $user = require_login();

    if ($user['role'] !== $role) {
        json_out(['error' => 'You do not have permission to do this.'], 403);
    }

    return $user;
}

function field(array $input, string $name, int $maxLength, bool $required = true): string {
    $value = trim((string)($input[$name] ?? ''));

    if ($required && $value === '') {
        json_out(['error' => "$name is required."], 422);
    }

    if (mb_strlen($value) > $maxLength) {
        json_out(['error' => "$name is too long. Maximum is $maxLength characters."], 422);
    }

    return $value;
}