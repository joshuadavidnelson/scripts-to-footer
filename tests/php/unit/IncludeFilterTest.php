<?php
/**
 * Tests for the main stf_include filter.
 *
 * @package Scripts_To_Footer
 */

/**
 * Unit tests for how STF_Public::is_included() applies the stf_include filter.
 *
 * The decision itself is covered in PublicTest and InclusionPolicyTest.
 *
 * @covers STF_Public::is_included
 */
class IncludeFilterTest extends TestCase {

	/**
	 * Arranges a home request, with the exclude option set or not.
	 *
	 * @param bool $excluded Whether the home exclusion option is set.
	 * @return void
	 */
	private function arrange_home( $excluded ) {
		WP_Mock::userFunction( 'is_singular', array( 'return' => false ) );
		WP_Mock::userFunction( 'is_page', array( 'return' => false ) );
		WP_Mock::userFunction( 'is_home', array( 'return' => true ) );
		$this->expect_function_strict( 'get_option', array( 'scripts-to-footer', false ), $excluded ? array( 'stf_exclude_home' => 1 ) : array() );
		WP_Mock::userFunction( 'wp_kses_decode_entities', array( 'return_arg' => 0 ) );
		$this->stub_filter_strict( 'stf_home', ! $excluded, ! $excluded );
		$this->stub_classifier_filter();
	}

	/**
	 * A stf_include callback can exclude a page the plugin included.
	 *
	 * @return void
	 */
	public function test_a_callback_can_exclude_an_included_page() {
		$this->arrange_home( false );
		$this->stub_include_filter( false );

		$this->assertFalse( ( new STF_Public() )->is_included() );
	}

	/**
	 * A stf_include callback can include a page the plugin excluded.
	 *
	 * @return void
	 */
	public function test_a_callback_can_include_an_excluded_page() {
		$this->arrange_home( true );
		$this->stub_include_filter( true );

		$this->assertTrue( ( new STF_Public() )->is_included() );
	}

	/**
	 * Without a callback, the plugin's own decision stands, as the filter's default.
	 *
	 * @return void
	 */
	public function test_the_plugins_decision_stands_without_a_callback() {
		$this->arrange_home( true );
		$this->stub_include_filter();

		$this->assertFalse( ( new STF_Public() )->is_included() );
	}
}
