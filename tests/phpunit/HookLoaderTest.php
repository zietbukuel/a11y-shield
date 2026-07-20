<?php
namespace A11yShield\Tests;

use PHPUnit\Framework\TestCase;
use Brain\Monkey;
use A11yShield\Core\HookLoader;

/**
 * Class HookLoaderTest.
 *
 * Tests the HookLoader class registering actions and filters.
 *
 * @package A11yShield\Tests
 */
class HookLoaderTest extends TestCase {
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
	 * Test that HookLoader registers action hooks correctly.
	 */
	public function test_add_action() {
		$loader = new HookLoader();
		$component = new \stdClass();

		// Add an action.
		$loader->add_action( 'init', $component, 'init_callback', 15, 2 );

		// Expect add_action to be called with the correct parameters on run.
		Monkey\Functions\expect( 'add_action' )
			->once()
			->with( 'init', [ $component, 'init_callback' ], 15, 2 );

		$loader->run();
		$this->assertTrue( true );
	}

	/**
	 * Test that HookLoader registers filter hooks correctly.
	 */
	public function test_add_filter() {
		$loader = new HookLoader();
		$component = new \stdClass();

		// Add a filter.
		$loader->add_filter( 'the_content', $component, 'filter_content', 20, 1 );

		// Expect add_filter to be called with the correct parameters on run.
		Monkey\Functions\expect( 'add_filter' )
			->once()
			->with( 'the_content', [ $component, 'filter_content' ], 20, 1 );

		$loader->run();
		$this->assertTrue( true );
	}
}
