<?php
/**
 * Integration tests for the admin area.
 *
 * @package Scripts_To_Footer
 */

/**
 * Admin integration tests.
 *
 * @covers STF_Admin
 * @covers STF_Admin_Settings
 * @covers Scripts_To_Footer
 */
class AdminIntegrationTest extends WP_UnitTestCase {

	/**
	 * Unregister the setting a test registered.
	 *
	 * WP_UnitTestCase restores the rest of the global state. WordPress before 6.3 warns when
	 * unregistering a setting whose group was never registered, so only unregister what a
	 * test actually registered.
	 *
	 * @return void
	 */
	public function tear_down() {
		if ( isset( get_registered_settings()['scripts-to-footer'] ) ) {
			unregister_setting( 'scripts-to-footer', 'scripts-to-footer' );
		}

		parent::tear_down();
	}

	/**
	 * Assert that a rejected save neither created nor deleted the flag.
	 *
	 * Call it after a rejected save of a post without the flag. It then gives the post the
	 * flag and rejects an unchecked save, which would delete the flag if it were accepted.
	 *
	 * @param int    $post_id The post id.
	 * @param string $reason  Why the save is rejected, for the failure message.
	 * @return void
	 */
	private function assert_save_is_rejected( $post_id, $reason ) {
		$this->assertFalse( metadata_exists( 'post', $post_id, 'stf_exclude' ), $reason . ' must not create the flag.' );

		update_post_meta( $post_id, 'stf_exclude', 1 );
		unset( $_POST['stf_exclude'] );
		$this->admin()->metabox_save( $post_id );
		$this->assertSame( '1', get_post_meta( $post_id, 'stf_exclude', true ), $reason . ' must not delete the flag.' );
	}

	/**
	 * Find the object a hook calls a method on, failing the test if the hook does not call one.
	 *
	 * @param string $hook       The hook name.
	 * @param string $class_name The class of the callback object.
	 * @param string $method     The callback method.
	 * @return object The callback object.
	 */
	private function find_hooked( $hook, $class_name, $method ) {
		$priorities = isset( $GLOBALS['wp_filter'][ $hook ] ) ? $GLOBALS['wp_filter'][ $hook ]->callbacks : array();
		foreach ( $priorities as $callbacks ) {
			foreach ( $callbacks as $callback ) {
				if ( is_array( $callback['function'] ) && $callback['function'][0] instanceof $class_name && $method === $callback['function'][1] ) {
					return $callback['function'][0];
				}
			}
		}

		$this->fail( "{$class_name}::{$method}() should be hooked to {$hook}." );
	}

	/**
	 * Create a post authored by an administrator.
	 *
	 * @return int
	 */
	private function create_post() {
		return self::factory()->post->create(
			array( 'post_author' => self::factory()->user->create( array( 'role' => 'administrator' ) ) )
		);
	}

	/**
	 * Create an admin helper object.
	 *
	 * @return STF_Admin
	 */
	private function admin() {
		return new STF_Admin( STF_PLUGIN_NAME, STF_VERSION );
	}

	/**
	 * Log in a user with a role.
	 *
	 * @param string $role The role.
	 * @return void
	 */
	private function login_as( $role ) {
		wp_set_current_user( self::factory()->user->create( array( 'role' => $role ) ) );
	}

	/**
	 * Save with a valid nonce stores an integer flag.
	 *
	 * @return void
	 */
	public function test_metabox_save_stores_exclude_flag() {
		$post_id = $this->create_post();
		$this->login_as( 'editor' );
		$_POST = array(
			'stf_nonce'   => wp_create_nonce( 'scripts_to_footer' ),
			'stf_exclude' => 'on',
		);

		$this->admin()->metabox_save( $post_id );

		$this->assertSame( '1', get_post_meta( $post_id, 'stf_exclude', true ) );
	}

	/**
	 * Save without the checkbox deletes the meta.
	 *
	 * @return void
	 */
	public function test_metabox_save_deletes_flag_when_unchecked() {
		$post_id = $this->create_post();
		update_post_meta( $post_id, 'stf_exclude', 1 );
		$this->login_as( 'editor' );
		$_POST = array( 'stf_nonce' => wp_create_nonce( 'scripts_to_footer' ) );

		$this->admin()->metabox_save( $post_id );

		$this->assertFalse( metadata_exists( 'post', $post_id, 'stf_exclude' ) );
	}

	/**
	 * A user who cannot edit the post cannot change the flag.
	 *
	 * @return void
	 */
	public function test_metabox_save_requires_edit_capability() {
		$post_id = $this->create_post();
		$this->login_as( 'subscriber' );
		$_POST = array(
			'stf_nonce'   => wp_create_nonce( 'scripts_to_footer' ),
			'stf_exclude' => '1',
		);

		$this->admin()->metabox_save( $post_id );

		$this->assert_save_is_rejected( $post_id, 'A subscriber' );
	}

	/**
	 * POST data without a valid nonce, and the action to mint a nonce for, if any.
	 *
	 * @return array<string, array{0: array, 1: string|null}>
	 */
	public static function provide_bad_nonces() {
		return array(
			'invalid nonce' => array(
				array(
					'stf_nonce'   => 'invalid',
					'stf_exclude' => '1',
				),
				null,
			),
			'missing nonce' => array( array( 'stf_exclude' => '1' ), null ),
			'wrong action'  => array( array( 'stf_exclude' => '1' ), 'other_action' ),
		);
	}

	/**
	 * An invalid or missing nonce cannot change the flag.
	 *
	 * @dataProvider provide_bad_nonces
	 *
	 * @param array       $post         The POST data.
	 * @param string|null $nonce_action The action to mint a nonce for after login, or null to post none.
	 * @return void
	 */
	public function test_metabox_save_requires_valid_nonce( $post, $nonce_action ) {
		$post_id = $this->create_post();
		$this->login_as( 'administrator' );
		if ( null !== $nonce_action ) {
			// A nonce binds to the user, so it is minted for the logged-in user.
			$post['stf_nonce'] = wp_create_nonce( $nonce_action );
		}
		$_POST = $post;

		$this->admin()->metabox_save( $post_id );

		$this->assert_save_is_rejected( $post_id, 'A bad nonce' );
	}

	/**
	 * Saving a post through WordPress runs the plugin's save_post handler.
	 *
	 * @return void
	 */
	public function test_save_post_hook_saves_exclude_flag() {
		$post_id = $this->create_post();
		$this->login_as( 'administrator' );
		$_POST = array(
			'stf_nonce'   => wp_create_nonce( 'scripts_to_footer' ),
			'stf_exclude' => '1',
		);

		wp_update_post(
			array(
				'ID'         => $post_id,
				'post_title' => 'Updated',
			)
		);

		$this->assertSame( '1', get_post_meta( $post_id, 'stf_exclude', true ) );
	}

	/**
	 * The settings sanitize callback is applied when the option is saved.
	 *
	 * @return void
	 */
	public function test_settings_are_sanitized_on_update() {
		$settings = new STF_Admin_Settings();
		$settings->page_init();

		update_option(
			'scripts-to-footer',
			array(
				'stf_exclude_home' => '7abc',
				'junk'             => 1,
			)
		);

		$this->assertSame( array( 'stf_exclude_home' => 7 ), get_option( 'scripts-to-footer' ) );
	}

	/**
	 * Admin init is wired to the settings registration.
	 *
	 * @return void
	 */
	public function test_admin_init_registers_setting() {
		$this->assertArrayNotHasKey( 'scripts-to-footer', get_registered_settings() );

		$this->find_hooked( 'admin_init', 'STF_Admin_Settings', 'page_init' )->page_init();

		$this->assertArrayHasKey( 'scripts-to-footer', get_registered_settings() );
	}

	/**
	 * Upgrading records the previous version and the current one in the admin.
	 *
	 * @return void
	 */
	public function test_upgrade_check_records_versions_in_admin() {
		set_current_screen( 'dashboard' );
		$this->assertTrue( is_admin() );
		update_option( 'stf_version', '0.1.0' );

		new Scripts_To_Footer();

		$this->assertSame( STF_VERSION, get_option( 'stf_version' ) );
		$this->assertSame( '0.1.0', get_option( 'stf_previous_version' ) );
	}

	/**
	 * A fresh install records the version without a previous version.
	 *
	 * @return void
	 */
	public function test_upgrade_check_records_version_on_fresh_install() {
		set_current_screen( 'dashboard' );
		delete_option( 'stf_version' );
		delete_option( 'stf_previous_version' );

		new Scripts_To_Footer();

		$this->assertSame( STF_VERSION, get_option( 'stf_version' ) );
		$this->assertFalse( get_option( 'stf_previous_version' ) );
	}

	/**
	 * The upgrade check does nothing on the front end.
	 *
	 * @return void
	 */
	public function test_upgrade_check_skips_front_end() {
		set_current_screen( 'front' );
		$this->assertFalse( is_admin() );
		update_option( 'stf_version', '0.1.0' );

		new Scripts_To_Footer();

		$this->assertSame( '0.1.0', get_option( 'stf_version' ) );
		$this->assertFalse( get_option( 'stf_previous_version' ) );
	}

	/**
	 * Saving a post that holds a legacy 'on' value converts it to '1'.
	 *
	 * @return void
	 */
	public function test_metabox_save_converts_legacy_on_to_one() {
		$post_id = $this->create_post();
		update_post_meta( $post_id, 'stf_exclude', 'on' );
		$this->login_as( 'editor' );
		$_POST = array(
			'stf_nonce'   => wp_create_nonce( 'scripts_to_footer' ),
			'stf_exclude' => 'on',
		);

		$this->admin()->metabox_save( $post_id );

		$this->assertSame( '1', get_post_meta( $post_id, 'stf_exclude', true ) );
	}

	/**
	 * Rendering the metabox for a legacy 'on' value checks the box without writing.
	 *
	 * @return void
	 */
	public function test_metabox_render_legacy_on_checked_without_write() {
		$post_id = $this->create_post();
		update_post_meta( $post_id, 'stf_exclude', 'on' );
		$GLOBALS['post'] = get_post( $post_id );

		ob_start();
		$this->admin()->metabox_render();
		$out = ob_get_clean();

		$this->assertStringContainsString( "checked='checked'", $out );
		$this->assertSame( 'on', get_post_meta( $post_id, 'stf_exclude', true ) );
	}

	/**
	 * The plugins screen shows the settings link first, ahead of the other action links.
	 *
	 * @return void
	 */
	public function test_plugins_list_shows_settings_link_for_the_plugin() {
		$basename = plugin_basename( realpath( dirname( __DIR__, 3 ) . '/scripts-to-footer.php' ) );

		$links = apply_filters( 'plugin_action_links_' . $basename, array( 'deactivate' ) );

		$this->assertCount( 2, $links );
		$this->assertStringContainsString( 'options-general.php?page=scripts-to-footer', $links[0] );
		$this->assertSame( 'deactivate', $links[1] );
	}
}
