<?php

require_once __DIR__ . '/_db.php';

db()->query('SELECT 1');
json_out([
    'api' => 'ok',
    'database' => 'connected',
    'php' => PHP_VERSION,
    'time' => date('c'),
]);
