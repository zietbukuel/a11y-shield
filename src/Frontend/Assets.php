<?php
namespace A11yShield\Frontend;

/**
 * Assets class.
 *
 * Handles enqueuing of CSS/JS and filtering block HTML output.
 *
 * @package A11yShield\Frontend
 */
class Assets {
	/**
	 * Enqueues frontend scripts and styles.
	 */
	public function enqueue_frontend_assets() {
		// Enqueue frontend CSS.
		wp_enqueue_style(
			'a11y-shield-frontend',
			plugins_url( 'build/frontend.css', dirname( __DIR__ ) ),
			array(),
			'1.0.0'
		);

		// Enqueue frontend JS.
		wp_enqueue_script(
			'a11y-shield-frontend',
			plugins_url( 'build/frontend.js', dirname( __DIR__ ) ),
			array(),
			'1.0.0',
			true
		);

		// Generate obfuscated server time.
		$server_time     = time();
		$obfuscated_time = base64_encode( (string) ( $server_time ^ 0xDEADBEEF ) );

		wp_localize_script(
			'a11y-shield-frontend',
			'a11yShieldData',
			array(
				'serverTime' => $obfuscated_time,
				'hideClass'  => apply_filters( 'a11y_shield_temporal_css_class', 'a11y-shield-hidden' ),
			)
		);
	}

	/**
	 * Enqueues block editor scripts and styles.
	 */
	public function enqueue_editor_assets() {
		$asset_path = plugin_dir_path( dirname( __DIR__ ) ) . 'build/editor.asset.php';
		$asset_file = file_exists( $asset_path ) ? include $asset_path : array();

		// Enqueue standalone axe JS first.
		wp_enqueue_script(
			'a11y-shield-axe',
			plugins_url( 'build/axe.js', dirname( __DIR__ ) ),
			array(),
			'1.0.0',
			true
		);

		// Enqueue editor JS.
		$dependencies   = $asset_file['dependencies'] ?? array( 'wp-blocks', 'wp-element', 'wp-components', 'wp-editor', 'wp-edit-post', 'wp-plugins', 'wp-data', 'wp-hooks', 'wp-i18n' );
		$dependencies[] = 'a11y-shield-axe';

		wp_enqueue_script(
			'a11y-shield-editor',
			plugins_url( 'build/editor.js', dirname( __DIR__ ) ),
			$dependencies,
			$asset_file['version'] ?? '1.0.0',
			true
		);

		// Enqueue editor CSS.
		wp_enqueue_style(
			'a11y-shield-editor',
			plugins_url( 'build/editor.css', dirname( __DIR__ ) ),
			array( 'wp-edit-post' ),
			$asset_file['version'] ?? '1.0.0'
		);

		// Localize editor configuration.
		wp_localize_script(
			'a11y-shield-editor',
			'a11yShieldEditorData',
			array(
				'enforcementLevel' => get_option( 'a11y_shield_enforcement_level', 'warning' ),
				'rules'            => get_option(
					'a11y_shield_rules',
					array(
						'color-contrast' => 1,
						'image-alt'      => 1,
						'heading-order'  => 1,
					)
				),
				'supportedBlocks'  => apply_filters( 'a11y_shield_supported_blocks', array() ),
				'axeUrl'           => plugins_url( 'build/axe.js', dirname( __DIR__ ) ),
			)
		);
	}

	/**
	 * Intercepts block rendering to inject temporal data attributes.
	 *
	 * @param string $block_content HTML representation of block.
	 * @param array  $block         Parsed block object.
	 * @return string
	 */
	public function render_block_scheduling( $block_content, $block ) {
		if ( is_admin() || empty( $block_content ) ) {
			return $block_content;
		}

		$attrs = $block['attrs'] ?? array();
		$start = null;
		$end   = null;

		if ( ! empty( $attrs['visibilityStartTime'] ) ) {
			$start = is_numeric( $attrs['visibilityStartTime'] ) ? (int) $attrs['visibilityStartTime'] : strtotime( $attrs['visibilityStartTime'] );
		}

		if ( ! empty( $attrs['visibilityEndTime'] ) ) {
			$end = is_numeric( $attrs['visibilityEndTime'] ) ? (int) $attrs['visibilityEndTime'] : strtotime( $attrs['visibilityEndTime'] );
		}

		if ( $start || $end ) {
			// Trigger tracking action before processing.
			do_action( 'a11y_shield_before_rendering_scheduled_block', $block_content, $block );

			// Filter out unsupported block types.
			$supported_blocks = apply_filters( 'a11y_shield_supported_blocks', array() );
			if ( ! empty( $supported_blocks ) && ! in_array( $block['blockName'], $supported_blocks, true ) ) {
				return $block_content;
			}

			// Avoid double injection.
			if ( strpos( $block_content, 'data-a11y-shield-start' ) !== false || strpos( $block_content, 'data-a11y-shield-end' ) !== false ) {
				return $block_content;
			}

			$start_attr = $start ? sprintf( ' data-a11y-shield-start="%d"', $start ) : '';
			$end_attr   = $end ? sprintf( ' data-a11y-shield-end="%d"', $end ) : '';

			$wrapper_selectors = apply_filters( 'a11y_shield_third_party_block_wrappers', array() );
			$wrapper_attr      = '';
			if ( isset( $wrapper_selectors[ $block['blockName'] ] ) ) {
				$wrapper_attr = sprintf( ' data-a11y-shield-wrapper="%s"', esc_attr( $wrapper_selectors[ $block['blockName'] ] ) );
			}

			// Inject attributes into the outermost tag.
			if ( preg_match( '/^<[a-zA-Z0-9\-]+[^>]*>/', $block_content ) ) {
				$block_content = preg_replace(
					'/^(<[a-zA-Z0-9\-]+)/',
					'$1' . $start_attr . $end_attr . $wrapper_attr,
					$block_content,
					1
				);
			} else {
				$block_content = sprintf(
					'<div%s%s%s>%s</div>',
					$start_attr,
					$end_attr,
					$wrapper_attr,
					$block_content
				);
			}
		}

		return $block_content;
	}
}
