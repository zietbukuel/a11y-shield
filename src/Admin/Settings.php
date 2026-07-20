<?php
namespace A11yShield\Admin;

/**
 * Settings class.
 *
 * Registers plugin settings and builds the admin settings screen.
 *
 * @package A11yShield\Admin
 */
class Settings {
	/**
	 * Registers plugin settings, sections, and fields.
	 */
	public function register_settings() {
		register_setting(
			'a11y_shield_options',
			'a11y_shield_enforcement_level',
			array(
				'type'              => 'string',
				'default'           => 'warning',
				'sanitize_callback' => array( $this, 'sanitize_enforcement_level' ),
			)
		);

		register_setting(
			'a11y_shield_options',
			'a11y_shield_rules',
			array(
				'type'              => 'array',
				'default'           => array(
					'color-contrast' => 1,
					'image-alt'      => 1,
					'heading-order'  => 1,
				),
				'sanitize_callback' => array( $this, 'sanitize_rules' ),
			)
		);

		add_settings_section(
			'a11y_shield_section_general',
			__( 'General Settings', 'a11y-shield' ),
			array( $this, 'render_section_general' ),
			'a11y-shield'
		);

		add_settings_field(
			'a11y_shield_enforcement_level',
			__( 'Enforcement Level', 'a11y-shield' ),
			array( $this, 'render_field_enforcement_level' ),
			'a11y-shield',
			'a11y_shield_section_general'
		);

		add_settings_field(
			'a11y_shield_rules',
			__( 'Enabled Accessibility Rules', 'a11y-shield' ),
			array( $this, 'render_field_rules' ),
			'a11y-shield',
			'a11y_shield_section_general'
		);
	}

	/**
	 * Sanitizes the enforcement level setting.
	 *
	 * @param string $value Enforcement value.
	 * @return string
	 */
	public function sanitize_enforcement_level( $value ) {
		return in_array( $value, array( 'warning', 'lock' ), true ) ? $value : 'warning';
	}

	/**
	 * Sanitizes the rules list setting.
	 *
	 * @param array $rules Rules map.
	 * @return array
	 */
	public function sanitize_rules( $rules ) {
		if ( ! is_array( $rules ) ) {
			return array(
				'color-contrast' => 0,
				'image-alt'      => 0,
				'heading-order'  => 0,
			);
		}
		return array(
			'color-contrast' => isset( $rules['color-contrast'] ) && $rules['color-contrast'] ? 1 : 0,
			'image-alt'      => isset( $rules['image-alt'] ) && $rules['image-alt'] ? 1 : 0,
			'heading-order'  => isset( $rules['heading-order'] ) && $rules['heading-order'] ? 1 : 0,
		);
	}

	/**
	 * Renders description for general section.
	 */
	public function render_section_general() {
		echo '<p>' . esc_html__( 'Configure how the real-time accessibility auditor behaves when editing posts.', 'a11y-shield' ) . '</p>';
	}

	/**
	 * Renders enforcement level field.
	 */
	public function render_field_enforcement_level() {
		$value = get_option( 'a11y_shield_enforcement_level', 'warning' );
		?>
		<fieldset>
			<label>
				<input type="radio" name="a11y_shield_enforcement_level" value="warning" <?php checked( $value, 'warning' ); ?> />
				<strong><?php esc_html_e( 'Soft Warning', 'a11y-shield' ); ?></strong> - <?php esc_html_e( 'Display warnings but do not block post publishing.', 'a11y-shield' ); ?>
			</label><br/><br/>
			<label>
				<input type="radio" name="a11y_shield_enforcement_level" value="lock" <?php checked( $value, 'lock' ); ?> />
				<strong><?php esc_html_e( 'Enforced Lock', 'a11y-shield' ); ?></strong> - <?php esc_html_e( 'Block post publishing completely until all accessibility issues are resolved.', 'a11y-shield' ); ?>
			</label>
		</fieldset>
		<?php
	}

	/**
	 * Renders rules selection fields.
	 */
	public function render_field_rules() {
		$rules = get_option(
			'a11y_shield_rules',
			array(
				'color-contrast' => 1,
				'image-alt'      => 1,
				'heading-order'  => 1,
			)
		);
		?>
		<fieldset>
			<label>
				<input type="checkbox" name="a11y_shield_rules[color-contrast]" value="1" <?php checked( ! empty( $rules['color-contrast'] ) ); ?> />
				<?php esc_html_e( 'Color Contrast (Verify text has sufficient contrast against backgrounds)', 'a11y-shield' ); ?>
			</label><br/>
			<label>
				<input type="checkbox" name="a11y_shield_rules[image-alt]" value="1" <?php checked( ! empty( $rules['image-alt'] ) ); ?> />
				<?php esc_html_e( 'Missing Alt Attributes (Verify images have descriptive alt text)', 'a11y-shield' ); ?>
			</label><br/>
			<label>
				<input type="checkbox" name="a11y_shield_rules[heading-order]" value="1" <?php checked( ! empty( $rules['heading-order'] ) ); ?> />
				<?php esc_html_e( 'Heading Order (Verify heading levels form a logical hierarchy, e.g. H2 before H3)', 'a11y-shield' ); ?>
			</label>
		</fieldset>
		<?php
	}

	/**
	 * Adds settings submenu to WordPress Options menu.
	 */
	public function add_settings_page() {
		add_options_page(
			__( 'A11y Shield Settings', 'a11y-shield' ),
			__( 'A11y Shield', 'a11y-shield' ),
			'manage_options',
			'a11y-shield',
			array( $this, 'render_settings_page' )
		);
	}

	/**
	 * Renders settings screen HTML.
	 */
	public function render_settings_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		?>
		<div class="wrap">
			<h1><?php echo esc_html( get_admin_page_title() ); ?></h1>
			<form action="options.php" method="post">
				<?php
				settings_fields( 'a11y_shield_options' );
				do_settings_sections( 'a11y-shield' );
				submit_button();
				?>
			</form>
		</div>
		<?php
	}
}
