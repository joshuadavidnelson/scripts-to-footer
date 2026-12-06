<?php
/**
 * Tests for the main plugin file, scripts-to-footer.php.
 *
 * @package Scripts_To_Footer
 */

/**
 * Unit tests for scripts-to-footer.php.
 *
 * Each test requires the main file, which declares global functions, so each runs in its
 * own process. The main file loads its classes with require_once, so the real includes the
 * bootstrap already loaded are not loaded twice.
 *
 * @runTestsInSeparateProcesses
 * @preserveGlobalState disabled
 */
class MainFileTest extends TestCase {

	/**
	 * Absolute path of the main plugin file.
	 *
	 * @var string
	 */
	private $main_file;

	/**
	 * Arranges the WordPress calls the main file makes at load time.
	 *
	 * @return void
	 */
	protected function set_up() {
		parent::set_up();

		$this->main_file = dirname( __DIR__, 3 ) . '/scripts-to-footer.php';

		WP_Mock::userFunction(
			'plugin_dir_path',
			array(
				'return' => function ( $file ) {
					$this->assertSame( $this->main_file, $file );

					return dirname( __DIR__, 3 ) . '/';
				},
			)
		);
	}

	/**
	 * Loads the main file with its load-time hook registrations expected.
	 *
	 * @return void
	 */
	private function load_main_file() {
		$this->expect_function_strict( 'register_activation_hook', array( $this->main_file, 'stf_activate' ), null );
		$this->expect_function_strict( 'register_deactivation_hook', array( $this->main_file, 'stf_deactivate' ), null );
		WP_Mock::expectActionAdded( 'plugins_loaded', 'stf_run', 10, 0 );

		require $this->main_file;
	}

	/**
	 * Loading the main file registers the lifecycle hooks, and their callbacks flush rewrite rules.
	 *
	 * The main file's constants are defined by the bootstrap already, so a define() that is not
	 * guarded would raise a "Constant already defined" warning, which fails the test.
	 *
	 * @covers ::stf_activate
	 * @covers ::stf_deactivate
	 * @return void
	 */
	public function test_main_file_registers_lifecycle_hooks_and_callbacks_work() {
		$this->load_main_file();

		$this->expect_function_strict( 'flush_rewrite_rules', array(), null, 2 );

		stf_activate();
		stf_deactivate();
	}
}
