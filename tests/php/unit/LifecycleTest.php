<?php
/**
 * Tests for STF_Activator and STF_Deactivator.
 *
 * @package Scripts_To_Footer
 */

/**
 * Unit tests for the activation and deactivation callbacks.
 *
 * Both flush rewrite rules exactly once, with no arguments (a true would also hard-flush .htaccess).
 *
 * @covers STF_Activator
 * @covers STF_Deactivator
 */
class LifecycleTest extends TestCase {

	/**
	 * Activate() flushes rewrite rules once, with no arguments.
	 *
	 * @return void
	 */
	public function test_activate_flushes_rewrite_rules_once() {
		$this->expect_function_strict( 'flush_rewrite_rules', array(), null );

		STF_Activator::activate();
	}

	/**
	 * Deactivate() flushes rewrite rules once, with no arguments.
	 *
	 * @return void
	 */
	public function test_deactivate_flushes_rewrite_rules_once() {
		$this->expect_function_strict( 'flush_rewrite_rules', array(), null );

		STF_Deactivator::deactivate();
	}
}
