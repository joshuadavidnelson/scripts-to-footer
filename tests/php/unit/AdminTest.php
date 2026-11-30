<?php
/**
 * Tests for STF_Admin.
 *
 * @package Scripts_To_Footer
 */

/**
 * Unit tests for STF_Admin.
 *
 * @covers STF_Admin
 */
class AdminTest extends TestCase {

	/**
	 * The metabox render tests stub esc_html__() with a marker, so it has no passthrough.
	 *
	 * @var string[]
	 */
	protected $own_i18n_stubs = array( 'esc_html__' );

	/**
	 * Clears $_POST after each test, so submitted data never leaks into the next one.
	 *
	 * $_POST is empty at the start of every run, so resetting is the same as restoring.
	 *
	 * @return void
	 */
	protected function tear_down() {
		$_POST = array();
		parent::tear_down();
	}

	/**
	 * Builds the admin object.
	 *
	 * @param string $plugin_file The plugin basename.
	 * @return STF_Admin
	 */
	private function admin( $plugin_file = 'scripts-to-footer/scripts-to-footer.php' ) {
		return new STF_Admin( 'scripts-to-footer', STF_VERSION, $plugin_file );
	}

	/**
	 * Arranges a posted nonce that is read the way WordPress requires.
	 *
	 * The nonce must be unslashed, then sanitized, then verified. Each step returns a
	 * distinct value, so a skipped or reordered step fails the exact-args assertions.
	 *
	 * @param bool|int $verified What wp_verify_nonce() returns.
	 * @return void
	 */
	private function posted_nonce( $verified = 1 ) {
		$_POST['stf_nonce'] = 'posted\\-nonce';
		$this->expect_function_strict( 'wp_unslash', array( 'posted\\-nonce' ), 'unslashed-nonce' );
		$this->expect_function_strict( 'sanitize_text_field', array( 'unslashed-nonce' ), 'clean-nonce' );
		$this->expect_function_strict( 'wp_verify_nonce', array( 'clean-nonce', 'scripts_to_footer' ), $verified );
	}

	/**
	 * Arranges the guards after a valid nonce: AJAX, cron, then the edit capability.
	 *
	 * Each guard is asked once with its exact arguments. Every guard before $bail_at lets
	 * the save through, the guard named by $bail_at stops it, and later guards are never
	 * asked. 'none' means no guard is reached; the default reaches and passes them all.
	 *
	 * @param string $bail_at 'none', 'ajax', 'cron', 'capability', or '' to pass every guard.
	 * @return void
	 */
	private function arrange_save( $bail_at = '' ) {
		$guards  = array(
			'ajax'       => array( 'wp_doing_ajax', array(), true ),
			'cron'       => array( 'wp_doing_cron', array(), true ),
			'capability' => array( 'current_user_can', array( 'edit_post', 7 ), false ),
		);
		$reached = 'none' !== $bail_at;

		foreach ( $guards as $guard => list( $name, $args, $bails ) ) {
			$stops = $guard === $bail_at;
			$this->expect_function_strict( $name, $args, $stops ? $bails : ! $bails, (int) $reached );
			$reached = $reached && ! $stops;
		}
	}

	/**
	 * Stubs write functions and asserts none are called.
	 *
	 * @return void
	 */
	private function expect_no_writes() {
		WP_Mock::userFunction( 'update_post_meta', array( 'times' => 0 ) );
		WP_Mock::userFunction( 'delete_post_meta', array( 'times' => 0 ) );
	}

	/**
	 * Without install_plugins the links are unchanged.
	 *
	 * @covers STF_Admin::plugin_links
	 *
	 * @return void
	 */
	public function test_plugin_links_without_capability() {
		WP_Mock::userFunction(
			'current_user_can',
			array(
				'times'  => 1,
				'args'   => array( 'install_plugins' ),
				'return' => false,
			)
		);

		$this->assertSame( array( 'x' ), $this->admin()->plugin_links( array( 'x' ), 'scripts-to-footer/scripts-to-footer.php' ) );
	}

	/**
	 * With a null plugin file and an empty row, no links are added: the row is compared strictly.
	 *
	 * A loose comparison would treat null and '' as the same row and add the links.
	 *
	 * @covers STF_Admin::plugin_links
	 *
	 * @return void
	 */
	public function test_plugin_links_compare_the_row_strictly() {
		WP_Mock::userFunction( 'current_user_can', array( 'return' => true ) );

		$admin = new STF_Admin( 'scripts-to-footer', STF_VERSION, null );

		$this->assertSame( array( 'x' ), $admin->plugin_links( array( 'x' ), '' ) );
	}

	/**
	 * The three links the plugin appends to its own row.
	 *
	 * @return string[]
	 */
	private function expected_links() {
		return array(
			'x',
			'<a href="http://wordpress.org/support/plugin/scripts-to-footerphp" title="Support">Support</a>',
			'<a href="https://github.com/joshuadavidnelson/scripts-to-footer/wiki" title="Documentation" target="_blank">Documentation</a>',
			'<a href="http://joshuadnelson.com/donate" title="Donate">Donate</a>',
		);
	}

	/**
	 * With the capability the plugin's own row gets exactly three extra links.
	 *
	 * @covers STF_Admin::plugin_links
	 *
	 * @return void
	 */
	public function test_plugin_links_appends_three_links() {
		WP_Mock::userFunction(
			'current_user_can',
			array(
				'args'   => array( 'install_plugins' ),
				'return' => true,
			)
		);

		$this->assertSame(
			$this->expected_links(),
			$this->admin()->plugin_links( array( 'x' ), 'scripts-to-footer/scripts-to-footer.php' )
		);
	}

	/**
	 * Built with two arguments, the plugin file is resolved lazily so the links still show.
	 *
	 * The links show on the wordpress.org install, whose directory is 'scripts-to-footerphp'.
	 *
	 * @covers STF_Admin::plugin_links
	 *
	 * @return void
	 */
	public function test_plugin_links_two_arg_construction_shows_links() {
		WP_Mock::userFunction( 'current_user_can', array( 'return' => true ) );
		$this->expect_function_strict( 'plugin_basename', array( STF_DIR . '/scripts-to-footer.php' ), 'scripts-to-footerphp/scripts-to-footer.php' );

		$admin = new STF_Admin( 'scripts-to-footer', STF_VERSION );

		$this->assertSame( $this->expected_links(), $admin->plugin_links( array( 'x' ), 'scripts-to-footerphp/scripts-to-footer.php' ) );
	}

	/**
	 * A null plugin file is not the "unset" default: it is used as given, so nothing is resolved and no links appear.
	 *
	 * Only the empty string triggers the lazy lookup; a loose comparison would treat null the same way.
	 *
	 * @covers STF_Admin::plugin_links
	 *
	 * @return void
	 */
	public function test_plugin_links_null_plugin_file_is_not_resolved() {
		WP_Mock::userFunction( 'current_user_can', array( 'return' => true ) );
		WP_Mock::userFunction( 'plugin_basename', array( 'times' => 0 ) );

		$admin = new STF_Admin( 'scripts-to-footer', STF_VERSION, null );

		$this->assertSame( array( 'x' ), $admin->plugin_links( array( 'x' ), 'scripts-to-footer/scripts-to-footer.php' ) );
	}

	/**
	 * Provides the plugin file given to the constructor, the row asked about, and how often
	 * WordPress is asked to resolve the plugin file.
	 *
	 * @return array
	 */
	public static function provide_other_plugin_rows() {
		return array(
			'explicit, another plugin'      => array( 'scripts-to-footerphp/scripts-to-footer.php', 'akismet/akismet.php', 0 ),
			'explicit, the other directory' => array( 'scripts-to-footerphp/scripts-to-footer.php', 'scripts-to-footer/scripts-to-footer.php', 0 ),
			'resolved, another plugin'      => array( '', 'akismet/akismet.php', 1 ),
			'resolved, empty file'          => array( '', '', 1 ),
		);
	}

	/**
	 * Other plugins' rows are untouched, however the plugin file is known.
	 *
	 * An explicit plugin file is used as given, without asking WordPress to resolve one.
	 *
	 * @covers STF_Admin::plugin_links
	 * @dataProvider provide_other_plugin_rows
	 *
	 * @param string $plugin_file The plugin file given to the constructor.
	 * @param string $file        The row being filtered.
	 * @param int    $resolves    How many times plugin_basename() is expected.
	 * @return void
	 */
	public function test_plugin_links_other_plugin_unchanged( $plugin_file, $file, $resolves ) {
		WP_Mock::userFunction( 'current_user_can', array( 'return' => true ) );
		WP_Mock::userFunction(
			'plugin_basename',
			array(
				'times'  => $resolves,
				'return' => 'scripts-to-footer/scripts-to-footer.php',
			)
		);

		$admin = new STF_Admin( 'scripts-to-footer', STF_VERSION, $plugin_file );

		$this->assertSame( array( 'x' ), $admin->plugin_links( array( 'x' ), $file ) );
	}

	/**
	 * The settings link is prepended.
	 *
	 * @covers STF_Admin::plugin_settings_link
	 *
	 * @return void
	 */
	public function test_plugin_settings_link_prepends() {
		$this->assertSame(
			array( '<a href="options-general.php?page=scripts-to-footer">Settings</a>', 'Deactivate' ),
			$this->admin()->plugin_settings_link( array( 'Deactivate' ) )
		);
	}

	/**
	 * Expects the metabox to be registered once for $type.
	 *
	 * @param STF_Admin $admin The admin object whose metabox_render() is the callback.
	 * @param string    $type  The post type.
	 * @return void
	 */
	private function expect_add_meta_box( STF_Admin $admin, $type ) {
		$this->expect_function_strict(
			'add_meta_box',
			array( 'scripts-to-footer', 'Scripts to Footer Settings', array( $admin, 'metabox_render' ), $type, 'normal', 'high' ),
			true
		);
	}

	/**
	 * Data provider of supported post types.
	 *
	 * @return array
	 */
	public static function provide_supported_types() {
		return array(
			'page'   => array( 'page' ),
			'custom' => array( 'book' ),
		);
	}

	/**
	 * The metabox registers for each supported type.
	 *
	 * @covers STF_Admin::metabox_register
	 * @dataProvider provide_supported_types
	 *
	 * @param string $type Post type.
	 * @return void
	 */
	public function test_metabox_register_supported( $type ) {
		$admin = $this->admin();
		WP_Mock::userFunction( 'get_post_type', array( 'return' => $type ) );
		$this->stub_post_types( array( 'page', 'post', 'book' ) );
		$this->expect_add_meta_box( $admin, $type );

		$admin->metabox_register();
	}

	/**
	 * Unsupported types do not get the metabox.
	 *
	 * @covers STF_Admin::metabox_register
	 *
	 * @return void
	 */
	public function test_metabox_register_unsupported_type() {
		WP_Mock::userFunction( 'get_post_type', array( 'return' => 'attachment' ) );
		$this->stub_post_types( array( 'page', 'post' ) );
		WP_Mock::userFunction( 'add_meta_box', array( 'times' => 0 ) );

		$this->admin()->metabox_register();
	}

	/**
	 * A false post type short-circuits before the support lookup.
	 *
	 * @covers STF_Admin::metabox_register
	 *
	 * @return void
	 */
	public function test_metabox_register_false_post_type() {
		WP_Mock::userFunction( 'get_post_type', array( 'return' => false ) );
		WP_Mock::userFunction( 'add_meta_box', array( 'times' => 0 ) );

		$this->admin()->metabox_register();
	}

	/**
	 * Arranges and renders the metabox for a stored meta value.
	 *
	 * Rendering never writes, so update_post_meta() must not be called.
	 *
	 * @param mixed $stored  Stored meta value.
	 * @param bool  $checked The flag checked() must receive, the stored value cast to bool.
	 * @return string Output.
	 */
	private function render_expecting_checked( $stored, $checked ) {
		WP_Mock::userFunction( 'get_the_ID', array( 'return' => 42 ) );
		$this->expect_function_strict( 'get_post_meta', array( 42, 'stf_exclude', true ), $stored );
		WP_Mock::userFunction( 'update_post_meta', array( 'times' => 0 ) );
		$this->stub_marked( 'esc_html__', 'HTML' );
		WP_Mock::userFunction(
			'wp_nonce_field',
			array(
				'times'  => 1,
				'return' => function ( ...$args ) {
					$this->assertSame( array( 'scripts_to_footer', 'stf_nonce' ), $args );
					echo '[NONCE]';
				},
			)
		);
		$this->expect_function_strict( 'checked', array( true, $checked, false ), self::core_checked( true, $checked ) );

		ob_start();
		$this->admin()->metabox_render();

		return ob_get_clean();
	}

	/**
	 * Rendering with the box checked.
	 *
	 * @covers STF_Admin::metabox_render
	 *
	 * @return void
	 */
	public function test_metabox_render_checked() {
		$this->assertSame(
			'[NONCE]<p style="padding-top:10px;"><label for="stf_exclude">HTML(Turn Plugin Off|scripts-to-footerphp)</label>'
			. '<input type="checkbox" id="stf_exclude" name="stf_exclude"  checked=\'checked\' style="margin:0 20px 0 10px;">'
			. '<span style="color:#999;">HTML(By default, this plugin will run on this post type. This checkbox lets you turn it off for this specific page/post.|scripts-to-footerphp)</span></p>',
			$this->render_expecting_checked( '1', true )
		);
	}

	/**
	 * Provides stored meta values and whether the box renders checked.
	 *
	 * Any truthy value renders checked, matching STF_Public::stf_includes().
	 *
	 * @return array
	 */
	public static function provide_stored_values() {
		return array(
			'legacy on'   => array( 'on', true ),
			'string yes'  => array( 'yes', true ),
			'empty'       => array( '', false ),
			'string zero' => array( '0', false ),
			'int zero'    => array( 0, false ),
		);
	}

	/**
	 * The box is checked for truthy stored values, and checked() gets exactly (true, bool, false).
	 *
	 * @covers STF_Admin::metabox_render
	 * @dataProvider provide_stored_values
	 *
	 * @param mixed $stored  Stored meta value.
	 * @param bool  $checked Whether the box renders checked.
	 * @return void
	 */
	public function test_metabox_render_checked_state( $stored, $checked ) {
		$out = $this->render_expecting_checked( $stored, $checked );

		$this->assertSame( $checked ? 1 : 0, substr_count( $out, "checked='checked'" ) );
	}

	/**
	 * A missing nonce bails before verification.
	 *
	 * @covers STF_Admin::metabox_save
	 *
	 * @return void
	 */
	public function test_metabox_save_missing_nonce() {
		unset( $_POST['stf_nonce'] );
		$_POST['stf_exclude'] = 'on';
		WP_Mock::userFunction( 'wp_unslash', array( 'times' => 0 ) );
		WP_Mock::userFunction( 'sanitize_text_field', array( 'times' => 0 ) );
		WP_Mock::userFunction( 'wp_verify_nonce', array( 'times' => 0 ) );
		$this->expect_no_writes();

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * An invalid nonce bails.
	 *
	 * @covers STF_Admin::metabox_save
	 *
	 * @return void
	 */
	public function test_metabox_save_invalid_nonce() {
		$this->posted_nonce( false );
		$_POST['stf_exclude'] = 'on';
		$this->expect_no_writes();

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * Autosaves bail without writing.
	 *
	 * DOING_AUTOSAVE is a constant, so this one test needs its own process.
	 *
	 * @covers STF_Admin::metabox_save
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 *
	 * @return void
	 */
	public function test_metabox_save_autosave() {
		define( 'DOING_AUTOSAVE', true );
		$this->posted_nonce();
		$_POST['stf_exclude'] = 'on';
		$this->arrange_save( 'none' );
		$this->expect_no_writes();

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * DOING_AUTOSAVE defined as false does not bail: the save goes ahead.
	 *
	 * @covers STF_Admin::metabox_save
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 *
	 * @return void
	 */
	public function test_metabox_save_autosave_defined_false_still_saves() {
		define( 'DOING_AUTOSAVE', false );
		$this->posted_nonce();
		$_POST['stf_exclude'] = 'on';
		$this->arrange_save();
		$this->expect_function_strict( 'update_post_meta', array( 7, 'stf_exclude', 1 ), true );
		WP_Mock::userFunction( 'delete_post_meta', array( 'times' => 0 ) );

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * AJAX requests bail without writing.
	 *
	 * @covers STF_Admin::metabox_save
	 *
	 * @return void
	 */
	public function test_metabox_save_ajax() {
		$this->posted_nonce();
		$_POST['stf_exclude'] = 'on';
		$this->arrange_save( 'ajax' );
		$this->expect_no_writes();

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * Cron requests bail without writing.
	 *
	 * @covers STF_Admin::metabox_save
	 *
	 * @return void
	 */
	public function test_metabox_save_cron() {
		$this->posted_nonce();
		$_POST['stf_exclude'] = 'on';
		$this->arrange_save( 'cron' );
		$this->expect_no_writes();

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * Users who cannot edit the post bail without writing.
	 *
	 * @covers STF_Admin::metabox_save
	 *
	 * @return void
	 */
	public function test_metabox_save_without_edit_capability() {
		$this->posted_nonce();
		$_POST['stf_exclude'] = 'on';
		$this->arrange_save( 'capability' );
		$this->expect_no_writes();

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * Data provider of submitted exclude values and the int saved.
	 *
	 * @return array
	 */
	public static function provide_exclude_values() {
		return array(
			'one'   => array( '1', 1 ),
			'on'    => array( 'on', 1 ),
			'empty' => array( '', 0 ),
		);
	}

	/**
	 * A submitted value is cast to an int and saved.
	 *
	 * @covers STF_Admin::metabox_save
	 * @dataProvider provide_exclude_values
	 *
	 * @param string $submitted Submitted value.
	 * @param int    $expected  Saved value.
	 * @return void
	 */
	public function test_metabox_save_updates_meta( $submitted, $expected ) {
		$this->posted_nonce();
		$_POST['stf_exclude'] = $submitted;
		$this->arrange_save();
		$this->expect_function_strict( 'update_post_meta', array( 7, 'stf_exclude', $expected ), true );
		WP_Mock::userFunction( 'delete_post_meta', array( 'times' => 0 ) );

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * A nonce that verifies as 2 (12 to 24 hours old) is still accepted.
	 *
	 * @covers STF_Admin::metabox_save
	 *
	 * @return void
	 */
	public function test_metabox_save_accepts_older_valid_nonce() {
		$this->posted_nonce( 2 );
		$_POST['stf_exclude'] = '1';
		$this->arrange_save();
		$this->expect_function_strict( 'update_post_meta', array( 7, 'stf_exclude', 1 ), true );

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * An unsubmitted checkbox deletes the meta.
	 *
	 * @covers STF_Admin::metabox_save
	 *
	 * @return void
	 */
	public function test_metabox_save_deletes_meta_when_unchecked() {
		$this->posted_nonce();
		unset( $_POST['stf_exclude'] );
		$this->arrange_save();
		WP_Mock::userFunction( 'update_post_meta', array( 'times' => 0 ) );
		$this->expect_function_strict( 'delete_post_meta', array( 7, 'stf_exclude' ), true );

		$this->admin()->metabox_save( 7 );
	}

	/**
	 * An injected STF_Functions decides which post types get the metabox.
	 *
	 * @covers STF_Admin::__construct
	 * @covers STF_Admin::metabox_register
	 *
	 * @return void
	 */
	public function test_injected_functions_instance_is_used() {
		$functions = Mockery::mock( STF_Functions::class );
		$functions->shouldReceive( 'post_type_supported' )->once()->with( 'secret' )->andReturn( true );

		$admin = new STF_Admin( 'scripts-to-footer', STF_VERSION, '', $functions );
		WP_Mock::userFunction( 'get_post_type', array( 'return' => 'secret' ) );
		$this->expect_add_meta_box( $admin, 'secret' );

		$admin->metabox_register();
	}
}
