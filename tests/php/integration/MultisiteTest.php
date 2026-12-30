<?php
/**
 * Integration tests for behavior that only exists on a multisite network.
 *
 * @package Scripts_To_Footer
 */

/**
 * Multisite integration tests.
 *
 * Skipped unless the suite runs as a network, with `composer test:integration:multisite`.
 *
 * @group ms-required
 * @coversNothing
 */
class MultisiteTest extends WP_UnitTestCase {

	/**
	 * The ids of the two sites added to the network's main site.
	 *
	 * @var int[]
	 */
	private $site_ids = array();

	/**
	 * Add two sites to the network.
	 *
	 * @return void
	 */
	public function set_up() {
		parent::set_up();

		$this->skipWithoutMultisite();

		$this->site_ids = self::factory()->blog->create_many( 2 );
	}

	/**
	 * Delete the added sites with their tables.
	 *
	 * @return void
	 */
	public function tear_down() {
		foreach ( $this->site_ids as $site_id ) {
			wp_delete_site( $site_id );
		}

		// Creating a site turns on pretty permalinks in memory, which core's
		// test case doesn't undo for plugin tests.
		$this->set_permalink_structure( '' );

		parent::tear_down();
	}

	/**
	 * Store the plugin options and exclude post meta on every site.
	 *
	 * @return array<int, int> The id of the post with the exclude flag, by site id.
	 */
	private function seed_every_site() {
		$post_ids = array();
		foreach ( array_merge( array( get_current_blog_id() ), $this->site_ids ) as $site_id ) {
			switch_to_blog( $site_id );
			$post_ids[ $site_id ] = self::factory()->post->create();
			update_option( 'scripts-to-footer', array( 'stf_exclude_home' => '1' ) );
			update_option( 'stf_version', '0.7.5' );
			update_option( 'stf_previous_version', '0.7.4' );
			update_post_meta( $post_ids[ $site_id ], 'stf_exclude', '1' );
			update_post_meta( $post_ids[ $site_id ], 'unrelated_key', 'keep' );
			restore_current_blog();
		}

		return $post_ids;
	}

	/**
	 * Run uninstall.php as the given user.
	 *
	 * @param int $user_id The user id.
	 * @return void
	 */
	private function uninstall_as( $user_id ) {
		wp_set_current_user( $user_id );
		if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
			define( 'WP_UNINSTALL_PLUGIN', 'scripts-to-footer/scripts-to-footer.php' );
		}

		include dirname( __DIR__, 3 ) . '/uninstall.php';
	}

	/**
	 * Print the home page's head on a site, with one script enqueued for the head.
	 *
	 * @param int $site_id The site id.
	 * @return string
	 */
	private function render_home_head( $site_id ) {
		switch_to_blog( $site_id );
		$GLOBALS['wp_scripts'] = null;
		wp_enqueue_script( 'stf-test', 'https://example.org/a.js', array(), '1.0', false );
		$this->go_to( home_url( '/' ) );

		ob_start();
		do_action( 'wp_head' );
		$head = ob_get_clean();
		restore_current_blog();

		return $head;
	}

	/**
	 * A setting saved on one site leaves the other sites' scripts in the footer.
	 *
	 * @return void
	 */
	public function test_settings_apply_only_to_their_own_site() {
		list( $excluded_site, $default_site ) = $this->site_ids;
		update_blog_option( $excluded_site, 'scripts-to-footer', array( 'stf_exclude_home' => '1' ) );

		// In this order, because moving scripts to the footer removes core's
		// wp_head callbacks for the rest of the request.
		$this->assertStringContainsString( 'https://example.org/a.js', $this->render_home_head( $excluded_site ) );
		$this->assertStringNotContainsString( 'https://example.org/a.js', $this->render_home_head( $default_site ) );
	}

	/**
	 * Uninstalling removes the plugin's data, and only that, from every site.
	 *
	 * @return void
	 */
	public function test_uninstall_cleans_every_site() {
		$post_ids = $this->seed_every_site();
		$user_id  = self::factory()->user->create();
		grant_super_admin( $user_id );

		$this->uninstall_as( $user_id );

		foreach ( $post_ids as $site_id => $post_id ) {
			switch_to_blog( $site_id );
			$this->assertFalse( get_option( 'scripts-to-footer' ), "Settings left on site {$site_id}." );
			$this->assertFalse( get_option( 'stf_version' ), "Version left on site {$site_id}." );
			$this->assertFalse( get_option( 'stf_previous_version' ), "Previous version left on site {$site_id}." );
			$this->assertSame( '', get_post_meta( $post_id, 'stf_exclude', true ), "Post meta left on site {$site_id}." );
			$this->assertSame( 'keep', get_post_meta( $post_id, 'unrelated_key', true ) );
			restore_current_blog();
		}
	}

	/**
	 * Uninstalling ends on the site it started from.
	 *
	 * @return void
	 */
	public function test_uninstall_returns_to_the_original_site() {
		$original_site = get_current_blog_id();
		$user_id       = self::factory()->user->create();
		grant_super_admin( $user_id );

		$this->uninstall_as( $user_id );

		$this->assertSame( $original_site, get_current_blog_id() );
		$this->assertFalse( ms_is_switched() );
	}

	/**
	 * A site administrator can't uninstall: on a network only super admins can.
	 *
	 * @return void
	 */
	public function test_uninstall_is_blocked_for_site_administrators() {
		$this->seed_every_site();
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );

		$this->expectException( WPDieException::class );
		try {
			$this->uninstall_as( $user_id );
		} finally {
			foreach ( $this->site_ids as $site_id ) {
				$this->assertSame( '0.7.5', get_blog_option( $site_id, 'stf_version' ) );
			}
		}
	}
}
