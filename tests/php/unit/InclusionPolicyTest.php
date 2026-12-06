<?php
/**
 * Tests for the inclusion policy.
 *
 * @package Scripts_To_Footer
 */

use ScriptsToFooter\Policy\InclusionPolicy;
use ScriptsToFooter\Request\Context;
use ScriptsToFooter\Request\RequestType;
use ScriptsToFooter\Settings\Options;

/**
 * Unit tests for ScriptsToFooter\Policy\InclusionPolicy.
 *
 * Request classification and the stf_{type} flows are covered through STF_Public in
 * PublicTest. This covers what only the policy decides.
 *
 * @covers \ScriptsToFooter\Policy\InclusionPolicy
 */
class InclusionPolicyTest extends TestCase {

	/**
	 * Builds the object under test.
	 *
	 * @return InclusionPolicy
	 */
	private function make_policy() {
		return new InclusionPolicy( new Options(), new STF_Functions() );
	}

	/**
	 * A request the plugin does not handle is excluded, without reading options or filters.
	 *
	 * @return void
	 */
	public function test_unhandled_request_is_excluded() {
		$this->assertFalse( $this->make_policy()->decide( new Context( RequestType::Other ) ) );
	}

	/**
	 * A date archive is told apart from other archives but shares their option and filter.
	 *
	 * @return void
	 */
	public function test_date_archive_uses_the_archive_option_and_filter() {
		$context = new Context( RequestType::DateArchive, 'archive' );
		$this->stub_options( array( 'stf_exclude_archive' => 1 ) );
		$this->stub_filter_strict( 'stf_archive', false, false );

		$this->assertFalse( $this->make_policy()->decide( $context ) );
	}

	/**
	 * Provides post type names that are also the names of plugin filters.
	 *
	 * @return array
	 */
	public static function provide_reserved_post_types() {
		return array(
			'main filter'        => array( 'include' ),
			'head scripts'       => array( 'exclude_scripts' ),
			'classifier filter'  => array( 'context_classifier' ),
			'home template'      => array( 'home' ),
			'search template'    => array( 'search' ),
			'404 template'       => array( '404' ),
			'author template'    => array( 'author_archive' ),
			'archive template'   => array( 'archive' ),
			'any archive suffix' => array( 'genre_archive' ),
		);
	}

	/**
	 * A post type named like a plugin filter does not fire that filter, and says why.
	 *
	 * Strict mode fails the test if stf_{post_type} is reached without a stub.
	 *
	 * @dataProvider provide_reserved_post_types
	 *
	 * @param string $post_type The post type.
	 * @return void
	 */
	public function test_reserved_post_type_names_do_not_fire_their_filter( $post_type ) {
		$context = new Context( RequestType::Singular, $post_type, 4, $post_type );
		$this->stub_post_types( array( $post_type ) );
		$this->expect_function_strict( 'get_post_meta', array( 4, 'stf_exclude', true ), '' );
		$this->expect_function_strict(
			'apply_filters_deprecated',
			array( 'scripts_to_footer_exclude_page', array( null, 4 ), '0.6.0', 'stf_{$post_type}' ),
			null
		);
		WP_Mock::userFunction( 'esc_html', array( 'return_arg' => 0 ) );
		WP_Mock::userFunction( '_doing_it_wrong', array( 'times' => 1 ) );

		$this->assertTrue( $this->make_policy()->decide( $context ) );
	}

	/**
	 * Stubs the option read behind Options::get().
	 *
	 * @param mixed $options The stored 'scripts-to-footer' option value.
	 * @return void
	 */
	private function stub_options( $options ) {
		$this->expect_function_strict( 'get_option', array( 'scripts-to-footer', false ), $options );
		WP_Mock::userFunction( 'wp_kses_decode_entities', array( 'return_arg' => 0 ) );
	}
}
