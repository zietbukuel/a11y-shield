<?php
namespace A11yShield\Core;

/**
 * HookLoader class.
 *
 * Centralizes registry for WordPress action and filter hooks.
 *
 * @package A11yShield\Core
 */
class HookLoader {
	/**
	 * Actions to register.
	 *
	 * @var array
	 */
	protected $actions = array();

	/**
	 * Filters to register.
	 *
	 * @var array
	 */
	protected $filters = array();

	/**
	 * Add an action hook.
	 *
	 * @param string $hook          Hook name.
	 * @param object $component     Component object.
	 * @param string $callback      Method name.
	 * @param int    $priority      Priority level.
	 * @param int    $accepted_args Number of accepted arguments.
	 */
	public function add_action( $hook, $component, $callback, $priority = 10, $accepted_args = 1 ) {
		$this->actions = $this->add( $this->actions, $hook, $component, $callback, $priority, $accepted_args );
	}

	/**
	 * Add a filter hook.
	 *
	 * @param string $hook          Hook name.
	 * @param object $component     Component object.
	 * @param string $callback      Method name.
	 * @param int    $priority      Priority level.
	 * @param int    $accepted_args Number of accepted arguments.
	 */
	public function add_filter( $hook, $component, $callback, $priority = 10, $accepted_args = 1 ) {
		$this->filters = $this->add( $this->filters, $hook, $component, $callback, $priority, $accepted_args );
	}

	/**
	 * Internal helper to append hook.
	 *
	 * @param array  $hooks         List of hooks.
	 * @param string $hook          Hook name.
	 * @param object $component     Component object.
	 * @param string $callback      Method name.
	 * @param int    $priority      Priority level.
	 * @param int    $accepted_args Number of accepted arguments.
	 * @return array
	 */
	private function add( $hooks, $hook, $component, $callback, $priority, $accepted_args ) {
		$hooks[] = array(
			'hook'          => $hook,
			'component'     => $component,
			'callback'      => $callback,
			'priority'      => $priority,
			'accepted_args' => $accepted_args,
		);
		return $hooks;
	}

	/**
	 * Run and register all hooks with WordPress.
	 */
	public function run() {
		foreach ( $this->filters as $hook ) {
			add_filter( $hook['hook'], array( $hook['component'], $hook['callback'] ), $hook['priority'], $hook['accepted_args'] );
		}
		foreach ( $this->actions as $hook ) {
			add_action( $hook['hook'], array( $hook['component'], $hook['callback'] ), $hook['priority'], $hook['accepted_args'] );
		}
	}
}
