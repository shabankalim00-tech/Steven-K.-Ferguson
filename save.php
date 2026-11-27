<?php
/**
 * Universal Live Site Save Endpoint
 * Updates index.html directly on your live hosting server.
 * Protected by Admin PIN (Default: skf2026)
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Admin-Pin');

// Handle pre-flight CORS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'error' => 'Method Not Allowed. Use POST to save changes.'
    ]);
    exit;
}

// Read JSON input
$rawInput = file_get_contents('php://input');
$data = json_decode($rawInput, true);

if (!$data) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Invalid JSON payload received.'
    ]);
    exit;
}

$pin = isset($data['pin']) ? trim($data['pin']) : '';
$html = isset($data['html']) ? trim($data['html']) : '';

// 1. PIN Security Verification
$defaultHash = 'e1a9cef2b568b9ac6cb0ce0995ec6891e0894703981158bc8edaece8538aa21f'; // "skf2026"
$pinHashFile = __DIR__ . '/.admin_pin_hash';

$expectedHash = $defaultHash;
if (file_exists($pinHashFile)) {
    $savedHash = trim(file_get_contents($pinHashFile));
    if (!empty($savedHash)) {
        $expectedHash = $savedHash;
    }
}

// Handle change PIN action
if (isset($data['action']) && $data['action'] === 'change_pin') {
    $newPin = isset($data['new_pin']) ? trim($data['new_pin']) : '';
    if (hash('sha256', $pin) !== $expectedHash) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Current PIN is incorrect.']);
        exit;
    }
    if (strlen($newPin) < 4) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'New PIN must be at least 4 characters.']);
        exit;
    }
    file_put_contents($pinHashFile, hash('sha256', $newPin));
    echo json_encode(['success' => true, 'message' => 'Admin PIN updated successfully!']);
    exit;
}

// Verify PIN
if (hash('sha256', $pin) !== $expectedHash) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => 'Invalid Admin PIN. Authentication failed.'
    ]);
    exit;
}

// 2. HTML Validation
if (empty($html) || strlen($html) < 200 || stripos($html, '<html') === false) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Invalid HTML content. Operation aborted to protect your website.'
    ]);
    exit;
}

$targetFile = __DIR__ . '/index.html';
$backupFile = __DIR__ . '/index.html.bak';
$tempFile   = __DIR__ . '/index.html.tmp';

// 3. Create Backup of current file
if (file_exists($targetFile)) {
    @copy($targetFile, $backupFile);
}

// 4. Atomic Write (write to temp file then rename to avoid corruption)
$bytesWritten = @file_put_contents($tempFile, $html, LOCK_EX);

if ($bytesWritten === false) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Permission denied: Cannot write to server directory. Please check file permissions (chmod 644/755).'
    ]);
    exit;
}

if (!@rename($tempFile, $targetFile)) {
    // Fallback direct write
    $directWrite = @file_put_contents($targetFile, $html, LOCK_EX);
    if ($directWrite === false) {
        @unlink($tempFile);
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'error' => 'Failed to replace index.html on server.'
        ]);
        exit;
    }
}

// 5. Success
echo json_encode([
    'success' => true,
    'message' => 'Live domain updated successfully!',
    'timestamp' => date('Y-m-d H:i:s'),
    'bytes' => $bytesWritten
]);
