<?php
/**
 * Tests for Scripts_To_Footer.
 *
 * @package Scripts_To_Footer
 */

/**
 * Unit tests for Scripts_To_Footer.
 *
 * @covers Scripts_To_Footer
 */
class ScriptsToFooterTest extends TestCase {

	/**
	 * Stubs what the constructor reaches on a front-end request.
	 *
	 * @param string $basename What plugin_basename() reports for the main file.
	 * @return void
	 */
	private function stub_constructor( $basename = 'scripts-to-footer/scripts-to-footer.php' ) {
		$this->stub_construction( $basename );
		WP_Mock::userFunction( 'is_admin', array( 'return' => false ) );
	}

	/**
	 * Stubs what the constructor reaches on an admin request.
	 *
	 * @return void
	 */
	private function stub_admin_constructor() {
		$this->stub_construction( 'scripts-to-footer/scripts-to-footer.php' );
		WP_Mock::userFunction( 'is_admin', array( 'return' => true ) );
	}

	/**
	 * Stubs the init action and the plugin paths the constructor resolves.
	 *
	 * @param string $basename What plugin_basename() reports for the main file.
	 * @return void
	 */
	private function stub_construction( $basename ) {
		WP_Mock::expectAction( 'stf_init' );
		$this->expect_function_strict( 'plugin_basename', array( dirname( __DIR__, 3 ) . '/scripts-to-footer.php' ), $basename );
		// Production passes its own directory (__DIR__ of includes/), not a file path.
		$this->expect_function_strict( 'plugin_dir_path', array( dirname( __DIR__, 3 ) . '/includes' ), dirname( __DIR__, 3 ) . '/' );
	}

	/**
	 * Stubs $name to record the arguments of each call and return true.
	 *
	 * @param string $name The function name.
	 * @return ArrayObject The argument lists, one per call, in call order.
	 */
	private function record_calls( $name ) {
		$calls = new ArrayObject();

		WP_Mock::userFunction(
			$name,
			array(
				'return' => function ( ...$args ) use ( $calls ) {
					$calls[] = $args;

					return true;
				},
			)
		);

		return $calls;
	}

	/**
	 * Construction queues exactly the documented hooks.
	 *
	 * @covers Scripts_To_Footer::__construct
	 * @covers Scripts_To_Footer::define_admin_hooks
	 * @covers Scripts_To_Footer::define_public_hooks
	 * @covers Scripts_To_Footer::load_dependencies
	 *
	 * @return void
	 */
	public function test_constructor_queues_exact_hooks() {
		$this->stub_constructor();

		$plugin = new Scripts_To_Footer();
		$loader = $plugin->get_loader();

		$summarize = function ( array $hooks ) {
			return array_map(
				function ( $hook ) {
					return array( $hook['hook'], get_class( $hook['component'] ), $hook['callback'], $hook['priority'], $hook['accepted_args'] );
				},
				$hooks
			);
		};

		$this->assertSame(
			array(
				array( 'add_meta_boxes', 'STF_Admin', 'metabox_register', 10, 1 ),
				array( 'save_post', 'STF_Admin', 'metabox_save', 1, 1 ),
				array( 'admin_menu', 'STF_Admin_Settings', 'add_plugin_page', 10, 1 ),
				array( 'admin_init', 'STF_Admin_Settings', 'page_init', 10, 1 ),
				array( 'wp_enqueue_scripts', 'STF_Public', 'clean_head', 10, 1 ),
				array( 'wp_head', 'STF_Public', 'set_header_scripts', 1, 1 ),
				array( 'wp_head', 'STF_Public', 'print_head_scripts', 10, 1 ),
			),
			$summarize( $this->get_property( $loader, 'actions' ) )
		);
		$this->assertSame(
			array(
				array( 'plugin_row_meta', 'STF_Admin', 'plugin_links', 10, 2 ),
				array( 'plugin_action_links_scripts-to-footer/scripts-to-footer.php', 'STF_Admin', 'plugin_settings_link', 10, 1 ),
				array( 'stf_include', 'STF_Public', 'stf_includes', 10, 1 ),
			),
			$summarize( $this->get_property( $loader, 'filters' ) )
		);

		// The same Admin instance serves all of its hooks.
		$actions = $this->get_property( $loader, 'actions' );
		$filters = $this->get_property( $loader, 'filters' );
		$this->assertSame( $actions[0]['component'], $actions[1]['component'] );
		$this->assertSame( $actions[0]['component'], $filters[0]['component'] );
		$this->assertSame( $actions[0]['component'], $filters[1]['component'] );
	}

	/**
	 * The action-links hook and the Admin's plugin file follow the real install directory.
	 *
	 * @covers Scripts_To_Footer::__construct
	 * @covers Scripts_To_Footer::define_admin_hooks
	 *
	 * @dataProvider provide_plugin_basenames
	 *
	 * @param string $basename What plugin_basename() reports.
	 * @return void
	 */
	public function test_action_links_hook_uses_plugin_basename( $basename ) {
		$this->stub_constructor( $basename );

		$plugin  = new Scripts_To_Footer();
		$filters = $this->get_property( $plugin->get_loader(), 'filters' );

		$this->assertSame( 'plugin_action_links_' . $basename, $filters[1]['hook'] );
		$this->assertSame( 'plugin_settings_link', $filters[1]['callback'] );
		$this->assertSame( $basename, $this->get_property( $filters[1]['component'], 'plugin_file' ) );
	}

	/**
	 * Install directories to cover.
	 *
	 * @return array
	 */
	public static function provide_plugin_basenames() {
		return array(
			'manual install' => array( 'scripts-to-footer/scripts-to-footer.php' ),
			'wordpress.org'  => array( 'scripts-to-footerphp/scripts-to-footer.php' ),
		);
	}

	/**
	 * One STF_Functions instance is shared by every component.
	 *
	 * @covers Scripts_To_Footer::load_dependencies
	 * @covers Scripts_To_Footer::define_admin_hooks
	 * @covers Scripts_To_Footer::define_public_hooks
	 *
	 * @return void
	 */
	public function test_components_share_one_functions_instance() {
		$this->stub_constructor();

		$plugin  = new Scripts_To_Footer();
		$loader  = $plugin->get_loader();
		$actions = $this->get_property( $loader, 'actions' );
		$shared  = $this->get_property( $plugin, 'functions' );

		$this->assertInstanceOf( STF_Functions::class, $shared );
		foreach ( $actions as $hook ) {
			$this->assertSame( $shared, $this->get_property( $hook['component'], 'functions' ), get_class( $hook['component'] ) );
		}

		$classes = array_unique( array_map( 'get_class', array_column( $actions, 'component' ) ) );
		$this->assertContains( 'STF_Admin', $classes );
		$this->assertContains( 'STF_Admin_Settings', $classes );
		$this->assertContains( 'STF_Public', $classes );
	}

	/**
	 * Run() delegates to the loader, adding every queued hook to WordPress.
	 *
	 * The queue itself is pinned by test_constructor_queues_exact_hooks(). WP_Mock fails on any
	 * hook added without an expectation, so every queued hook is expected here.
	 *
	 * @covers Scripts_To_Footer::run
	 *
	 * @return void
	 */
	public function test_run_registers_hooks_with_wordpress() {
		$this->stub_constructor();

		$plugin = new Scripts_To_Footer();
		$loader = $plugin->get_loader();

		foreach ( $this->get_property( $loader, 'actions' ) as $hook ) {
			WP_Mock::expectActionAdded( $hook['hook'], array( $hook['component'], $hook['callback'] ), $hook['priority'], $hook['accepted_args'] );
		}
		foreach ( $this->get_property( $loader, 'filters' ) as $hook ) {
			WP_Mock::expectFilterAdded( $hook['hook'], array( $hook['component'], $hook['callback'] ), $hook['priority'], $hook['accepted_args'] );
		}

		$plugin->run();
	}

	/**
	 * The getters expose the plugin name, version and loader.
	 *
	 * @covers Scripts_To_Footer::get_plugin_name
	 * @covers Scripts_To_Footer::get_version
	 * @covers Scripts_To_Footer::get_loader
	 *
	 * @return void
	 */
	public function test_getters() {
		$this->stub_constructor();

		$plugin = new Scripts_To_Footer();

		$this->assertSame( 'scripts-to-footer', $plugin->get_plugin_name() );
		$this->assertSame( STF_VERSION, $plugin->get_version() );
		$this->assertInstanceOf( STF_Loader::class, $plugin->get_loader() );
	}

	/**
	 * Outside the admin the upgrade check touches no options.
	 *
	 * @covers Scripts_To_Footer::upgrade_check
	 *
	 * @return void
	 */
	public function test_upgrade_check_skipped_outside_admin() {
		$this->stub_constructor();
		WP_Mock::userFunction( 'get_option', array( 'times' => 0 ) );
		WP_Mock::userFunction( 'update_option', array( 'times' => 0 ) );

		new Scripts_To_Footer();
	}

	/**
	 * With no stored version only the current version is saved.
	 *
	 * @covers Scripts_To_Footer::upgrade_check
	 *
	 * @return void
	 */
	public function test_upgrade_check_first_install_saves_version_only() {
		$this->stub_admin_constructor();
		$this->expect_function_strict( 'get_option', array( 'stf_version', false ), false );
		$this->expect_function_strict( 'update_option', array( 'stf_version', STF_VERSION, false ), true );

		new Scripts_To_Footer();
	}

	/**
	 * An older stored version is recorded as previous, then replaced.
	 *
	 * @covers Scripts_To_Footer::upgrade_check
	 *
	 * @return void
	 */
	public function test_upgrade_check_older_version_records_previous() {
		$this->stub_admin_constructor();
		$this->expect_function_strict( 'get_option', array( 'stf_version', false ), '0.6.0' );
		$updates = $this->record_calls( 'update_option' );

		new Scripts_To_Footer();

		$this->assertSame(
			array(
				array( 'stf_previous_version', '0.6.0', false ),
				array( 'stf_version', STF_VERSION, false ),
			),
			$updates->getArrayCopy()
		);
	}

	/**
	 * The same stored version writes nothing.
	 *
	 * @covers Scripts_To_Footer::upgrade_check
	 *
	 * @return void
	 */
	public function test_upgrade_check_same_version_writes_nothing() {
		$this->stub_admin_constructor();
		$this->expect_function_strict( 'get_option', array( 'stf_version', false ), STF_VERSION );
		WP_Mock::userFunction( 'update_option', array( 'times' => 0 ) );

		new Scripts_To_Footer();
	}
}
