<?php
/**
 * Tests for STF_Activator and STF_Deactivator.
 *
 * @package Scripts_To_Footer
 */

/**
 * Unit tests for the activation and deactivation callbacks.
 *
 * @covers STF_Activator
 * @covers STF_Deactivator
 */
class LifecycleTest extends TestCase {

	/**
	 * Provides the lifecycle classes and their static callbacks.
	 *
	 * @return array
	 */
	public static function provide_lifecycle_callbacks() {
		return array(
			'activate'   => array( 'STF_Activator', 'activate' ),
			'deactivate' => array( 'STF_Deactivator', 'deactivate' ),
		);
	}

	/**
	 * The callback flushes rewrite rules exactly once, with no arguments (a true would also hard-flush .htaccess).
	 *
	 * @dataProvider provide_lifecycle_callbacks
	 *
	 * @param string $class_name The lifecycle class.
	 * @param string $method     Its static callback.
	 * @return void
	 */
	public function test_callback_flushes_rewrite_rules_once( $class_name, $method ) {
		$this->expect_function_strict( 'flush_rewrite_rules', array(), null );

		$class_name::$method();
	}
}
