<?php
/**
 * Plugin Name: A11y Shield
 * Description: Real-time accessibility auditing via axe-core and temporal block scheduling for WordPress Gutenberg editor.
 * Version: 0.1.0
 * Author: Juan Timaná
 * Author URI: https://timana.net
 * Text Domain: a11y-shield
 * Requires PHP: 7.4
 *
 * @package A11yShield
 */

defined( 'ABSPATH' ) || exit;

// Autoload composer dependencies.
if ( file_exists( __DIR__ . '/vendor/autoload.php' ) ) {
	require_once __DIR__ . '/vendor/autoload.php';
}

/**
 * Bootstrap the plugin.
 */
function a11y_shield_bootstrap() {
	if ( class_exists( 'A11yShield\Core\Plugin' ) ) {
		\A11yShield\Core\Plugin::get_instance()->run();
	}
}
add_action( 'plugins_loaded', 'a11y_shield_bootstrap' );
