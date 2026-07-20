<?php
namespace A11yShield\Core;

use A11yShield\Admin\Settings;
use A11yShield\Admin\RestApi;
use A11yShield\Frontend\Assets;

/**
 * Plugin main singleton class.
 *
 * Orchestrates core loading of admin, REST API, and frontend hooks.
 *
 * @package A11yShield\Core
 */
class Plugin {
	/**
	 * Singleton instance.
	 *
	 * @var Plugin|null
	 */
	private static $instance = null;

	/**
	 * HookLoader instance.
	 *
	 * @var HookLoader
	 */
	protected $loader;

	/**
	 * Retrieve singleton instance.
	 *
	 * @return Plugin
	 */
	public static function get_instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	/**
	 * Private constructor to enforce Singleton.
	 */
	private function __construct() {
		$this->loader = new HookLoader();
		$this->define_admin_hooks();
		$this->define_frontend_hooks();
	}

	/**
	 * Defines admin panel and REST API hooks.
	 */
	private function define_admin_hooks() {
		$settings = new Settings();
		$this->loader->add_action( 'admin_init', $settings, 'register_settings' );
		$this->loader->add_action( 'admin_menu', $settings, 'add_settings_page' );

		$rest_api = new RestApi();
		$this->loader->add_action( 'rest_api_init', $rest_api, 'register_routes' );
	}

	/**
	 * Defines frontend and block-editor asset/rendering hooks.
	 */
	private function define_frontend_hooks() {
		$assets = new Assets();
		$this->loader->add_action( 'wp_enqueue_scripts', $assets, 'enqueue_frontend_assets' );
		$this->loader->add_action( 'enqueue_block_editor_assets', $assets, 'enqueue_editor_assets' );
		$this->loader->add_filter( 'render_block', $assets, 'render_block_scheduling', 10, 2 );
	}

	/**
	 * Runs HookLoader to subscribe actions and filters to WP core.
	 */
	public function run() {
		$this->loader->run();
	}
}
