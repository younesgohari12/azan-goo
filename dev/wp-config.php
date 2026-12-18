<?php
/**
 * Development wp-config for the Base44 sandbox (never used in production).
 *
 * BASE44_PREVIEW_MODE=1 makes WordPress follow the preview host it is reached
 * on, so the sandbox proxy host (3000-<suffix>) works without editing options.
 * With the flag unset the site stays on http://localhost:3000.
 */

define('DB_NAME', getenv('WORDPRESS_DB_NAME') ?: 'wordpress');
define('DB_USER', getenv('WORDPRESS_DB_USER') ?: 'loginova');
define('DB_PASSWORD', getenv('WORDPRESS_DB_PASSWORD') ?: 'loginova_dev');
define('DB_HOST', getenv('WORDPRESS_DB_HOST') ?: 'db:3306');
define('DB_CHARSET', 'utf8mb4');
define('DB_COLLATE', '');

$table_prefix = 'wp_';

define('AUTH_KEY', 'loginova-dev-auth-key');
define('SECURE_AUTH_KEY', 'loginova-dev-secure-auth-key');
define('LOGGED_IN_KEY', 'loginova-dev-logged-in-key');
define('NONCE_KEY', 'loginova-dev-nonce-key');
define('AUTH_SALT', 'loginova-dev-auth-salt');
define('SECURE_AUTH_SALT', 'loginova-dev-secure-auth-salt');
define('LOGGED_IN_SALT', 'loginova-dev-logged-in-salt');
define('NONCE_SALT', 'loginova-dev-nonce-salt');

define('WP_DEBUG', true);
define('WP_DEBUG_LOG', true);
define('WP_DEBUG_DISPLAY', false);
define('DISALLOW_FILE_EDIT', false);
define('AUTOMATIC_UPDATER_DISABLED', true);

if (getenv('BASE44_PREVIEW_MODE') === '1') {
    // The sandbox proxy terminates TLS and forwards neither scheme nor origin
    // header, so the preview is treated as HTTPS and addressed by its public
    // host. Without the flag the block is skipped entirely.
    $loginova_suffix = (string) getenv('BASE44_PUBLIC_HOST_SUFFIX');
    $loginova_host = $loginova_suffix !== ''
        ? '3000-' . $loginova_suffix
        : ((string) ($_SERVER['HTTP_HOST'] ?? '') ?: 'localhost:3000');
    $_SERVER['HTTPS'] = 'on';
    define('WP_HOME', 'https://' . $loginova_host);
    define('WP_SITEURL', WP_HOME);
}
if (!defined('WP_HOME')) {
    define('WP_HOME', 'http://localhost:3000');
    define('WP_SITEURL', 'http://localhost:3000');
}

if (!defined('ABSPATH')) {
    define('ABSPATH', __DIR__ . '/');
}

require_once ABSPATH . 'wp-settings.php';
