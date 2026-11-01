<?php
/**
 * Tests for STF_Functions.
 *
 * @package Scripts_To_Footer
 */

/**
 * Covers STF_Functions.
 *
 * @covers STF_Functions
 * @covers STF_Functions::post_types_supported
 * @covers STF_Functions::post_type_supported
 * @covers STF_Functions::taxonomies_supported
 * @covers STF_Functions::tax_supported
 */
class FunctionsTest extends TestCase {

	/**
	 * The default post types are page and post, and the filtered value is returned.
	 *
	 * @return void
	 */
	public function test_post_types_supported_returns_filtered_array() {
		$this->stub_filter_strict( 'scripts_to_footer_post_types', array( 'page', 'post' ), array( 'page', 'book' ) );

		$this->assertSame( array( 'page', 'book' ), ( new STF_Functions() )->post_types_supported() );
	}

	/**
	 * Without a filter callback the defaults are returned.
	 *
	 * @return void
	 */
	public function test_post_types_supported_default() {
		$this->stub_filter_strict( 'scripts_to_footer_post_types', array( 'page', 'post' ), array( 'page', 'post' ) );

		$this->assertSame( array( 'page', 'post' ), ( new STF_Functions() )->post_types_supported() );
	}

	/**
	 * A non-array filter reply yields false.
	 *
	 * @return void
	 */
	public function test_post_types_supported_non_array_is_false() {
		$this->stub_filter_strict( 'scripts_to_footer_post_types', array( 'page', 'post' ), 'page' );

		$this->assertFalse( ( new STF_Functions() )->post_types_supported() );
	}

	/**
	 * Data provider for post_type_supported().
	 *
	 * @return array
	 */
	public function provide_post_type_cases() {
		return array(
			'listed'                 => array( array( 'page', 'book' ), 'book', true ),
			'unlisted'               => array( array( 'page', 'book' ), 'post', false ),
			'integer input'          => array( array( 'page', '1' ), 1, false ),
			'integer zero vs string' => array( array( '0' ), 0, false ),
			'null input'             => array( array( 'page', '' ), null, false ),
			'true input vs string'   => array( array( 'page', '1' ), true, false ),
			'array input'            => array( array( 'page' ), array( 'page' ), false ),
			'empty list'             => array( array(), 'page', false ),
			'non-array filter'       => array( 'page', 'page', false ),
			'case sensitive'         => array( array( 'page' ), 'Page', false ),
			'bool in list'           => array( array( 'page', true ), 'book', false ),
			'int in list'            => array( array( 123 ), 123, false ),
		);
	}

	/**
	 * Post_type_supported() uses strict, string-only matching.
	 *
	 * @dataProvider provide_post_type_cases
	 *
	 * @param mixed $filtered The filter reply.
	 * @param mixed $input    The post type passed in.
	 * @param bool  $expected Expected result.
	 * @return void
	 */
	public function test_post_type_supported( $filtered, $input, $expected ) {
		$this->stub_filter_strict( 'scripts_to_footer_post_types', array( 'page', 'post' ), $filtered );

		$this->assertSame( $expected, ( new STF_Functions() )->post_type_supported( $input ) );
	}

	/**
	 * The default taxonomies are category and post_tag, and the filtered value is returned.
	 *
	 * @return void
	 */
	public function test_taxonomies_supported_returns_filtered_array() {
		$this->stub_filter_strict( 'scripts_to_footer_taxonomies', array( 'category', 'post_tag' ), array( 'genre' ) );

		$this->assertSame( array( 'genre' ), ( new STF_Functions() )->taxonomies_supported() );
	}

	/**
	 * Without a filter callback the defaults are returned.
	 *
	 * @return void
	 */
	public function test_taxonomies_supported_default() {
		$this->stub_filter_strict( 'scripts_to_footer_taxonomies', array( 'category', 'post_tag' ), array( 'category', 'post_tag' ) );

		$this->assertSame( array( 'category', 'post_tag' ), ( new STF_Functions() )->taxonomies_supported() );
	}

	/**
	 * A non-array filter reply yields false.
	 *
	 * @return void
	 */
	public function test_taxonomies_supported_non_array_is_false() {
		$this->stub_filter_strict( 'scripts_to_footer_taxonomies', array( 'category', 'post_tag' ), null );

		$this->assertFalse( ( new STF_Functions() )->taxonomies_supported() );
	}

	/**
	 * Data provider for tax_supported().
	 *
	 * @return array
	 */
	public function provide_tax_cases() {
		return array(
			'listed'           => array( array( 'category', 'genre' ), 'genre', true ),
			'unlisted'         => array( array( 'category', 'genre' ), 'post_tag', false ),
			'integer input'    => array( array( '1' ), 1, false ),
			'zero vs string'   => array( array( '0' ), 0, false ),
			'null input'       => array( array( '' ), null, false ),
			'true input'       => array( array( '1' ), true, false ),
			'empty list'       => array( array(), 'category', false ),
			'bool in list'     => array( array( 'category', true ), 'genre', false ),
			'int in list'      => array( array( 123 ), 123, false ),
			'non-array filter' => array( 'category', 'category', false ),
		);
	}

	/**
	 * Tax_supported() uses strict, string-only matching.
	 *
	 * @dataProvider provide_tax_cases
	 *
	 * @param mixed $filtered The filter reply.
	 * @param mixed $input    The taxonomy passed in.
	 * @param bool  $expected Expected result.
	 * @return void
	 */
	public function test_tax_supported( $filtered, $input, $expected ) {
		$this->stub_filter_strict( 'scripts_to_footer_taxonomies', array( 'category', 'post_tag' ), $filtered );

		$this->assertSame( $expected, ( new STF_Functions() )->tax_supported( $input ) );
	}
}
