<?php // Usage: php create_admin.php admin YourPassword
require __DIR__.'/backend/config.php';
q('INSERT INTO users(username,pass_hash,role) VALUES(?,?,"admin") ON DUPLICATE KEY UPDATE pass_hash=VALUES(pass_hash),role="admin"',[$argv[1],password_hash($argv[2],PASSWORD_DEFAULT)]);echo "Admin ready\n";
