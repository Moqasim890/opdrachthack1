<?php
header('Content-Type: application/json');

try {
  $pdo = new PDO('mysql:host=localhost;dbname=dieren_spel;charset=utf8mb4','root','',[
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
  ]);

  $sql = "SELECT id, naam, afbeelding, koppel_id
          FROM dieren
          WHERE type='volwassen'
          ORDER BY RAND()
          LIMIT 9";
  $rows = $pdo->query($sql)->fetchAll();
  echo json_encode($rows);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['error'=>$e->getMessage()]);
}
