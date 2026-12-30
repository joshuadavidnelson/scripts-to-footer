<?php
/**
 * Integration tests for the main plugin file wiring.
 *
 * @package Scripts_To_Footer
 */

/**
 * Main plugin file tests.
 *
 * @coversNothing
 */
class PluginBootstrapTest extends WP_UnitTestCase {

	/**
	 * The real path of the main plugin file that the bootstrap loaded.
	 *
	 * @return string
	 */
	private function main_file() {
		return realpath( dirname( __DIR__, 3 ) . '/scripts-to-footer.php' );
	}

	/**
	 * The plugin starts on plugins_loaded at the default priority.
	 *
	 * @return void
	 */
	public function test_plugin_runs_on_plugins_loaded() {
		$this->assertSame( 10, has_action( 'plugins_loaded', 'stf_run' ) );
	}

	/**
	 * The activation hook is registered for the main file.
	 *
	 * @return void
	 */
	public function test_activation_hook_is_registered() {
		$hook = 'activate_' . plugin_basename( $this->main_file() );

		$this->assertSame( 10, has_action( $hook, 'stf_activate' ) );
	}

	/**
	 * The deactivation hook is registered for the main file.
	 *
	 * @return void
	 */
	public function test_deactivation_hook_is_registered() {
		$hook = 'deactivate_' . plugin_basename( $this->main_file() );

		$this->assertSame( 10, has_action( $hook, 'stf_deactivate' ) );
	}

	/**
	 * The version constant matches the plugin header.
	 *
	 * @return void
	 */
	public function test_version_constant_matches_plugin_header() {
		$data = get_file_data( $this->main_file(), array( 'Version' => 'Version' ) );

		$this->assertNotSame( '', $data['Version'] );
		$this->assertSame( $data['Version'], STF_VERSION );
	}

	/**
	 * The activation and deactivation callbacks load the classes they use.
	 *
	 * The unit bootstrap preloads both classes, so a wrong or missing require in the main
	 * file would only fatal on a real activation.
	 *
	 * @return void
	 */
	public function test_lifecycle_callbacks_load_their_classes() {
		$includes = dirname( __DIR__, 3 ) . '/includes/';

		stf_activate();
		stf_deactivate();

		$included = array_map( 'realpath', get_included_files() );
		$this->assertContains( realpath( $includes . 'class-stf-activator.php' ), $included );
		$this->assertContains( realpath( $includes . 'class-stf-deactivator.php' ), $included );
	}

	/**
	 * The plugin name constant and getter match the plugin slug.
	 *
	 * @return void
	 */
	public function test_plugin_name_constant_is_the_slug() {
		$this->assertSame( 'scripts-to-footer', STF_PLUGIN_NAME );
		$this->assertSame( 'scripts-to-footer', ( new Scripts_To_Footer() )->get_plugin_name() );
	}
}
