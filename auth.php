<?php
require_once 'db_connect.php';

$input = file_get_contents("php://input");
$data = json_decode($input, true);


if (!is_array($data)) {
  http_response_code(400);
  echo json_encode(["success" => false, "message" => "Invalid JSON payload."]);
  exit;
}

if (!isset($data['action'])) {
  echo json_encode(["success" => false, "message" => "Aksi tidak ditentukan."]);
  exit;
}

$action = $data['action'];

switch ($action) {
  case 'register':
    $username = trim((string)($data['username'] ?? ''));
    $email    = trim((string)($data['email'] ?? ''));
    $password = trim((string)($data['password'] ?? ''));


    if ($username === '' || $email === '' || $password === '') {
      echo json_encode(["success" => false, "message" => "Semua field (Username, Email, Password) harus diisi."]);
      exit;
    }


    $username = $mysqli->real_escape_string($username);
    $email = $mysqli->real_escape_string($email);
    $hashed_password = password_hash($password, PASSWORD_DEFAULT);


    $stmt = $mysqli->prepare("INSERT INTO users (username, email, password) VALUES (?, ?, ?)");
    $stmt->bind_param("sss", $username, $email, $hashed_password);

    if ($stmt->execute()) {
      $_SESSION['user_id'] = $stmt->insert_id;
      $_SESSION['username'] = $username;
      echo json_encode(["success" => true, "message" => "Pendaftaran berhasil.", "username" => $username]);
    } else {

      if ($mysqli->errno === 1062) {
        echo json_encode(["success" => false, "message" => "Username atau Email sudah terdaftar."]);
      } else {
        echo json_encode(["success" => false, "message" => "Pendaftaran gagal: " . $mysqli->error]);
      }
    }
    $stmt->close();
    break;

  case 'login':
    $email    = trim((string)($data['email'] ?? ''));
    $password = trim((string)($data['password'] ?? ''));

    if ($email === '' || $password === '') {
      echo json_encode(["success" => false, "message" => "Email dan Password harus diisi."]);
      exit;
    }

    $email = $mysqli->real_escape_string($email);

    $stmt = $mysqli->prepare("SELECT user_id, username, password FROM users WHERE email = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $stmt->store_result();

    if ($stmt->num_rows == 1) {
      $user_id = null;
      $db_username = null;
      $db_password_hash = null;

      $stmt->bind_result($user_id, $db_username, $db_password_hash);
      $stmt->fetch();


      if ($db_password_hash !== null && password_verify($password, $db_password_hash)) {
        $_SESSION['user_id'] = $user_id;
        $_SESSION['username'] = $db_username;
        echo json_encode(["success" => true, "message" => "Login berhasil.", "username" => $db_username]);
      } else {
        echo json_encode(["success" => false, "message" => "Password salah."]);
      }
    } else {
      echo json_encode(["success" => false, "message" => "Email tidak ditemukan."]);
    }
    $stmt->close();
    break;
}
$mysqli->close();
