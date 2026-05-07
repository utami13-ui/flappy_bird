<?php

if (session_status() == PHP_SESSION_NONE) {
  session_start();
}


define('DB_SERVER', 'localhost');
define('DB_USERNAME', 'root');
define('DB_PASSWORD', '');
define('DB_NAME', 'flappy_db');

header('Content-Type: application/json; charset=utf-8');
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");
header("X-Content-Type-Options: nosniff");


$mysqli = new mysqli(DB_SERVER, DB_USERNAME, DB_PASSWORD, DB_NAME);


if ($mysqli->connect_errno) {
  http_response_code(500);
  die(json_encode([
    "success" => false,
    "message" => "ERROR: Koneksi DB gagal. " . $mysqli->connect_error
  ]));
}
