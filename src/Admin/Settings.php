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
			'a11y_shield_rules',
			array(
				'type'              => 'array',
				'default'           => array(
					'color-contrast' => 1,
					'image-alt'      => 1,
					'heading-order'  => 1,
					'link-name'      => 1,
					'button-name'    => 1,
					'table-header'   => 1,
					'duplicate-id'   => 1,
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
			'a11y_shield_rules',
			__( 'Enabled Accessibility Rules', 'a11y-shield' ),
			array( $this, 'render_field_rules' ),
			'a11y-shield',
			'a11y_shield_section_general'
		);
	}

	/**
	 * Sanitizes the enabled rules setting array.
	 *
	 * @param mixed $rules Input rules array.
	 * @return array
	 */
	public function sanitize_rules( $rules ) {
		$valid_rules = array(
			'color-contrast',
			'image-alt',
			'heading-order',
			'link-name',
			'button-name',
			'table-header',
			'duplicate-id',
		);
		$sanitized   = array();
		$rules_array = is_array( $rules ) ? $rules : array();

		foreach ( $valid_rules as $rule ) {
			$sanitized[ $rule ] = ( isset( $rules_array[ $rule ] ) && $rules_array[ $rule ] ) ? 1 : 0;
		}

		return $sanitized;
	}

	/**
	 * Gets the merged settings rules map, ensuring defaults are used for any missing keys.
	 *
	 * @return array
	 */
	public static function get_rules() {
		$defaults = array(
			'color-contrast' => 1,
			'image-alt'      => 1,
			'heading-order'  => 1,
			'link-name'      => 1,
			'button-name'    => 1,
			'table-header'   => 1,
			'duplicate-id'   => 1,
		);
		$saved    = get_option( 'a11y_shield_rules', array() );
		return array_merge( $defaults, is_array( $saved ) ? $saved : array() );
	}

	/**
	 * Renders description for general section.
	 */
	public function render_section_general() {
		echo '<p>' . esc_html__( 'Configure how the real-time accessibility auditor behaves when editing posts.', 'a11y-shield' ) . '</p>';
	}


	/**
	 * Renders the accessibility rules checkboxes.
	 */
	public function render_field_rules() {
		$rules = self::get_rules();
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
			</label><br/>
			<label>
				<input type="checkbox" name="a11y_shield_rules[link-name]" value="1" <?php checked( ! empty( $rules['link-name'] ) ); ?> />
				<?php esc_html_e( 'Discernible Link Names (Verify links contain descriptive text or labels)', 'a11y-shield' ); ?>
			</label><br/>
			<label>
				<input type="checkbox" name="a11y_shield_rules[button-name]" value="1" <?php checked( ! empty( $rules['button-name'] ) ); ?> />
				<?php esc_html_e( 'Discernible Button Names (Verify buttons contain readable labels or icons have labels)', 'a11y-shield' ); ?>
			</label><br/>
			<label>
				<input type="checkbox" name="a11y_shield_rules[table-header]" value="1" <?php checked( ! empty( $rules['table-header'] ) ); ?> />
				<?php esc_html_e( 'Table Header Structure (Verify tables designate header cells for screen readers)', 'a11y-shield' ); ?>
			</label><br/>
			<label>
				<input type="checkbox" name="a11y_shield_rules[duplicate-id]" value="1" <?php checked( ! empty( $rules['duplicate-id'] ) ); ?> />
				<?php esc_html_e( 'Unique IDs (Verify elements on the page do not share duplicate ID attributes)', 'a11y-shield' ); ?>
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
