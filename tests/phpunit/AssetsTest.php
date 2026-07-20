<?php
namespace A11yShield\Tests;

use PHPUnit\Framework\TestCase;
use Brain\Monkey;
use A11yShield\Frontend\Assets;

/**
 * Class AssetsTest.
 *
 * Tests the Assets class scheduling and rendering logic.
 *
 * @package A11yShield\Tests
 */
class AssetsTest extends TestCase {
	/**
	 * Setup Brain Monkey environment.
	 */
	protected function setUp(): void {
		parent::setUp();
		Monkey\setUp();
	}

	/**
	 * Tear down Brain Monkey environment.
	 */
	protected function tearDown(): void {
		Monkey\tearDown();
		parent::tearDown();
	}

	/**
	 * Test that render_block_scheduling returns block content untouched if no schedule attributes.
	 */
	public function test_render_block_scheduling_no_schedule() {
		$assets = new Assets();
		$content = '<div class="wp-block-group">Hello</div>';
		$block = [
			'blockName' => 'core/group',
			'attrs'     => [],
		];

		Monkey\Functions\expect( 'is_admin' )->once()->andReturn( false );

		$result = $assets->render_block_scheduling( $content, $block );
		$this->assertEquals( $content, $result );
	}

	/**
	 * Test that render_block_scheduling correctly appends data attributes.
	 */
	public function test_render_block_scheduling_with_schedule() {
		$assets = new Assets();
		$content = '<div class="wp-block-group">Hello</div>';
		$start_time = time() + 3600; // 1 hour in future
		$block = [
			'blockName' => 'core/group',
			'attrs'     => [
				'visibilityStartTime' => (string) $start_time,
			],
		];

		Monkey\Functions\expect( 'is_admin' )->once()->andReturn( false );

		// Mock hooks called inside Assets
		Monkey\Filters\expectApplied( 'a11y_shield_supported_blocks' )->once()->andReturn( [] );
		Monkey\Filters\expectApplied( 'a11y_shield_third_party_block_wrappers' )->once()->andReturn( [] );
		Monkey\Actions\expectDone( 'a11y_shield_before_rendering_scheduled_block' )->once();

		$result = $assets->render_block_scheduling( $content, $block );

		$this->assertStringContainsString( 'data-a11y-shield-start="' . $start_time . '"', $result );
	}
}
