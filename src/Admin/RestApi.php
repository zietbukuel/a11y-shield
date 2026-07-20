<?php
namespace A11yShield\Admin;

/**
 * RestApi class.
 *
 * Registers REST API endpoints for Gutenberg settings retrieval.
 *
 * @package A11yShield\Admin
 */
class RestApi {
	/**
	 * Registers endpoints.
	 */
	public function register_routes() {
		register_rest_route(
			'a11y-shield/v1',
			'/settings',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => array( $this, 'get_settings' ),
				'permission_callback' => array( $this, 'check_permission' ),
			)
		);
	}

	/**
	 * Restricts endpoint to users capable of editing posts.
	 *
	 * @return bool
	 */
	public function check_permission() {
		return current_user_can( 'edit_posts' );
	}

	/**
	 * Callback returning configuration settings and server time.
	 *
	 * @return \WP_REST_Response
	 */
	public function get_settings() {
		return new \WP_REST_Response(
			array(
				'enforcement_level' => get_option( 'a11y_shield_enforcement_level', 'warning' ),
				'rules'             => get_option(
					'a11y_shield_rules',
					array(
						'color-contrast' => 1,
						'image-alt'      => 1,
						'heading-order'  => 1,
					)
				),
				'server_time'       => time(),
			),
			200
		);
	}
}
