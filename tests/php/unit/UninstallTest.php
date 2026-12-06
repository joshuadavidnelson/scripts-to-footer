<?php
/**
 * Tests for uninstall.php.
 *
 * The branch where WP_UNINSTALL_PLUGIN is undefined calls header() and exit() and is
 * intentionally not covered.
 *
 * @package Scripts_To_Footer
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	define( 'WP_UNINSTALL_PLUGIN', 'scripts-to-footer/scripts-to-footer.php' );
}

/**
 * Covers the procedural uninstall.php file.
 */
class UninstallTest extends TestCase {

	/**
	 * The wp_die() messages must go through esc_html__(), so it is stubbed with a marker.
	 *
	 * @var string[]
	 */
	protected $own_i18n_stubs = array( 'esc_html__' );

	/**
	 * Ordered record of WordPress calls.
	 *
	 * @var array
	 */
	private $calls = array();

	/**
	 * Resets the call record and marks esc_html__() output as HTML(text|domain).
	 *
	 * @return void
	 */
	protected function set_up() {
		parent::set_up();

		$this->calls = array();

		$this->stub_marked( 'esc_html__', 'HTML' );
	}

	/**
	 * Stubs the cleanup functions so each call is recorded in order.
	 *
	 * @return void
	 */
	private function stub_recorders() {
		foreach ( array( 'delete_option', 'delete_post_meta_by_key', 'switch_to_blog', 'restore_current_blog' ) as $name ) {
			WP_Mock::userFunction(
				$name,
				array(
					'return' => function ( ...$args ) use ( $name ) {
						$this->calls[] = array_merge( array( $name ), $args );
					},
				)
			);
		}
	}

	/**
	 * Arranges a logged-in user who may install plugins.
	 *
	 * @return void
	 */
	private function arrange_authorised_admin() {
		WP_Mock::userFunction( 'is_user_logged_in' )->once()->andReturn( true );
		$this->expect_function_strict( 'current_user_can', array( 'install_plugins' ), true );
	}

	/**
	 * The calls that clean up one site, in order.
	 *
	 * @return array
	 */
	private function expected_cleanup_calls() {
		return array(
			array( 'delete_option', 'scripts-to-footer' ),
			array( 'delete_option', 'stf_version' ),
			array( 'delete_option', 'stf_previous_version' ),
			array( 'delete_post_meta_by_key', 'stf_exclude' ),
		);
	}

	/**
	 * Includes uninstall.php.
	 *
	 * @return void
	 */
	private function run_uninstall() {
		include dirname( __DIR__, 3 ) . '/uninstall.php';
	}

	/**
	 * Provides the login and capability answers that stop the uninstall, and the message.
	 *
	 * A null capability means current_user_can() is never reached.
	 *
	 * @return array
	 */
	public static function provide_stopped_users() {
		return array(
			'not logged in'      => array( false, null, 'HTML(You must be logged in to run this script.|scripts-to-footerphp)' ),
			'missing capability' => array( true, false, 'HTML(You do not have permission to run this script.|scripts-to-footerphp)' ),
		);
	}

	/**
	 * Anonymous users and users without install_plugins are stopped before anything is deleted.
	 *
	 * @dataProvider provide_stopped_users
	 *
	 * @param bool      $logged_in Whether the user is logged in.
	 * @param bool|null $can       Whether the user may install plugins, or null if never asked.
	 * @param string    $message   The expected wp_die() message.
	 * @return void
	 */
	public function test_stopped_user_dies_before_deleting( $logged_in, $can, $message ) {
		$this->stub_recorders();
		WP_Mock::userFunction( 'is_user_logged_in' )->once()->andReturn( $logged_in );
		$this->expect_function_strict( 'current_user_can', array( 'install_plugins' ), (bool) $can, null === $can ? 0 : 1 );

		try {
			$this->run_uninstall();
			$this->fail( 'wp_die() should have been called.' );
		} catch ( STF_Test_Wp_Die_Exception $e ) {
			$this->assertSame( $message, $e->getMessage() );
			$this->assertSame( 'HTML(Scripts To Footer|scripts-to-footerphp)', $e->title );
			$this->assertSame( array( 'back_link' => true ), $e->args );
		} finally {
			$this->assertSame( array(), $this->calls );
		}
	}

	/**
	 * A single site deletes the options and post meta once.
	 *
	 * @return void
	 */
	public function test_single_site_deletes_options_and_meta() {
		$this->stub_recorders();
		$this->arrange_authorised_admin();
		WP_Mock::userFunction( 'is_multisite' )->once()->andReturn( false );

		$this->run_uninstall();

		$this->assertSame( $this->expected_cleanup_calls(), $this->calls );
	}

	/**
	 * Multisite runs the deletions for each site, switching in order.
	 *
	 * @return void
	 */
	public function test_multisite_deletes_per_site() {
		$this->stub_recorders();
		$this->arrange_authorised_admin();
		WP_Mock::userFunction( 'is_multisite' )->once()->andReturn( true );

		$this->expect_get_sites( array( 3, 7 ) );

		$this->run_uninstall();

		$this->assertSame(
			array_merge(
				array( array( 'switch_to_blog', 3 ) ),
				$this->expected_cleanup_calls(),
				array( array( 'restore_current_blog' ), array( 'switch_to_blog', 7 ) ),
				$this->expected_cleanup_calls(),
				array( array( 'restore_current_blog' ) )
			),
			$this->calls
		);
	}

	/**
	 * Multisite with no sites does nothing.
	 *
	 * @return void
	 */
	public function test_multisite_without_sites_does_nothing() {
		$this->stub_recorders();
		$this->arrange_authorised_admin();
		WP_Mock::userFunction( 'is_multisite' )->once()->andReturn( true );

		$this->expect_get_sites( array() );

		$this->run_uninstall();

		$this->assertSame( array(), $this->calls );
	}

	/**
	 * Expects get_sites() to be asked for every site ID, exactly once.
	 *
	 * @param int[] $ids The site IDs it returns.
	 * @return void
	 */
	private function expect_get_sites( array $ids ) {
		$this->expect_function_strict(
			'get_sites',
			array(
				array(
					'fields' => 'ids',
					'number' => 0,
				),
			),
			$ids
		);
	}
}
