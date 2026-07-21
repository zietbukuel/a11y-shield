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

		register_rest_route(
			'a11y-shield/v1',
			'/render',
			array(
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'render_content' ),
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
				'rules'       => Settings::get_rules(),
				'server_time' => time(),
			),
			200
		);
	}

	/**
	 * Callback rendering block content.
	 *
	 * @param \WP_REST_Request $request REST request object.
	 * @return \WP_REST_Response
	 */
	public function render_content( $request ) {
		$content = $request->get_param( 'content' );
		$html    = do_blocks( (string) $content );
		return new \WP_REST_Response(
			array(
				'html' => $html,
			),
			200
		);
	}
}
