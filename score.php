<?php
require_once 'db_connect.php';

$input = file_get_contents("php://input");
$data = json_decode($input, true);

if (!is_array($data) || !isset($data['action'])) {
  http_response_code(400);
  echo json_encode(["success" => false, "message" => "Aksi atau payload tidak valid."]);
  exit;
}

$action = $data['action'];


if ($action === 'save' && !isset($_SESSION['user_id'])) {
  http_response_code(401);
  echo json_encode(["success" => false, "message" => "Anda harus login untuk menyimpan skor."]);
  exit;
}

switch ($action) {
  case 'save':
    $user_id = $_SESSION['user_id'];
    $new_score = isset($data['score']) ? intval($data['score']) : 0;
    $is_new_high_score = false;

    if ($new_score <= 0) {
      echo json_encode(["success" => false, "message" => "Skor harus lebih dari 0."]);
      exit;
    }


    $current_high = 0;
    $stmt = $mysqli->prepare("SELECT high_score FROM highscores WHERE user_id = ? AND is_current_high = 1 LIMIT 1");
    $stmt->bind_param("i", $user_id);
    $stmt->execute();
    $stmt->bind_result($current_high_val);

    if ($stmt->fetch()) {
      $current_high = $current_high_val;
    }
    $stmt->close();


    if ($new_score > $current_high) {
      $is_new_high_score = true;

      $mysqli->query("UPDATE highscores SET is_current_high = 0 WHERE user_id = $user_id AND is_current_high = 1");

      $stmt = $mysqli->prepare("INSERT INTO highscores (user_id, high_score, is_current_high) VALUES (?, ?, 1)");
      $stmt->bind_param("ii", $user_id, $new_score);
    } else {

      $stmt = $mysqli->prepare("INSERT INTO highscores (user_id, high_score, is_current_high) VALUES (?, ?, 0)");
      $stmt->bind_param("ii", $user_id, $new_score);
    }

    if ($stmt->execute()) {
      echo json_encode([
        "success" => true,
        "message" => "Skor berhasil disimpan.",
        "new_high_score" => $is_new_high_score
      ]);
    } else {
      echo json_encode(["success" => false, "message" => "Gagal menyimpan skor: " . $mysqli->error]);
    }
    $stmt->close();
    break;

  case 'get_leaderboard':
    $query = "
            SELECT u.username, h.high_score 
            FROM highscores h
            JOIN users u ON h.user_id = u.user_id
            WHERE h.is_current_high = 1
            ORDER BY h.high_score DESC 
            LIMIT 10
        ";

    $result = $mysqli->query($query);
    $leaderboard = [];

    if ($result) {
      while ($row = $result->fetch_assoc()) {
        $leaderboard[] = [
          'username' => $row['username'],
          'high_score' => intval($row['high_score'])
        ];
      }
      echo json_encode(["success" => true, "leaderboard" => $leaderboard]);
    } else {
      echo json_encode(["success" => false, "message" => "Gagal mengambil data."]);
    }
    break;

  default:
    echo json_encode(["success" => false, "message" => "Aksi tidak valid."]);
    break;
}

$mysqli->close();
