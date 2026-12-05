<?php
/**
 * Tests for the request classifier.
 *
 * @package Scripts_To_Footer
 */

use ScriptsToFooter\Request\Classifier;
use ScriptsToFooter\Request\Context;
use ScriptsToFooter\Request\RequestType;

/**
 * Unit tests for ScriptsToFooter\Request\Classifier.
 *
 * @covers \ScriptsToFooter\Request\Classifier
 * @covers \ScriptsToFooter\Request\Context
 */
class ClassifierTest extends TestCase {

	/**
	 * The conditional tags the classifier may read.
	 *
	 * @var string[]
	 */
	private static $conditional_tags = array(
		'is_singular',
		'is_page',
		'is_front_page',
		'is_home',
		'is_search',
		'is_404',
		'is_author',
		'is_category',
		'is_tag',
		'is_tax',
		'is_post_type_archive',
		'is_date',
		'is_archive',
	);

	/**
	 * Stubs every conditional tag, returning true only for $true_tags.
	 *
	 * @param string[] $true_tags The conditional tags that return true.
	 * @return void
	 */
	private function stub_conditionals( array $true_tags ) {
		foreach ( self::$conditional_tags as $tag ) {
			WP_Mock::userFunction( $tag, array( 'return' => in_array( $tag, $true_tags, true ) ) );
		}
	}

	/**
	 * Classifies the stubbed request, with the replacement filter passing the classifier through.
	 *
	 * @return Context
	 */
	private function classify() {
		$classifier = new Classifier();
		$this->stub_filter_strict( 'stf_context_classifier', array( $classifier, 'detect' ), array( $classifier, 'detect' ) );

		return $classifier->classify();
	}

	/**
	 * Provides requests identified by a conditional alone.
	 *
	 * @return array
	 */
	public static function provide_simple_requests() {
		return array(
			'home'   => array( 'is_home', RequestType::Home, 'home' ),
			'search' => array( 'is_search', RequestType::Search, 'search' ),
			'404'    => array( 'is_404', RequestType::NotFound, '404' ),
			'author' => array( 'is_author', RequestType::Author, 'author_archive' ),
			'date'   => array( 'is_date', RequestType::DateArchive, 'archive' ),
		);
	}

	/**
	 * Simple requests get their type and legacy slug.
	 *
	 * @dataProvider provide_simple_requests
	 *
	 * @param string      $tag  The conditional tag that is true.
	 * @param RequestType $type The expected type.
	 * @param string      $slug The expected slug.
	 * @return void
	 */
	public function test_simple_requests( $tag, $type, $slug ) {
		$this->stub_conditionals( array( $tag, 'is_archive' ) );

		$context = $this->classify();

		$this->assertSame( $type, $context->type );
		$this->assertSame( $slug, $context->slug );
	}

	/**
	 * Singular requests carry their id and post type, and a static front page is told apart.
	 *
	 * @return void
	 */
	public function test_singular_and_front_page() {
		$this->stub_absint();
		WP_Mock::userFunction( 'get_queried_object_id', array( 'return' => 7 ) );
		WP_Mock::userFunction( 'get_post_type', array( 'return' => 'book' ) );

		$this->stub_conditionals( array( 'is_singular' ) );
		$singular = $this->classify();

		$this->assertSame( RequestType::Singular, $singular->type );
		$this->assertSame( 7, $singular->object_id );
		$this->assertSame( 'book', $singular->post_type );
		$this->assertSame( 'book', $singular->slug );
	}

	/**
	 * A static front page is reported as its own type.
	 *
	 * @return void
	 */
	public function test_static_front_page() {
		$this->stub_absint();
		WP_Mock::userFunction( 'get_queried_object_id', array( 'return' => 2 ) );
		WP_Mock::userFunction( 'get_post_type', array( 'return' => 'page' ) );
		$this->stub_conditionals( array( 'is_page', 'is_front_page' ) );

		$this->assertSame( RequestType::FrontPage, $this->classify()->type );
	}

	/**
	 * A single entry without an id has no post type, and the post type is not looked up.
	 *
	 * @return void
	 */
	public function test_singular_without_id() {
		$this->stub_absint();
		WP_Mock::userFunction( 'get_queried_object_id', array( 'return' => 0 ) );
		WP_Mock::userFunction( 'get_post_type', array( 'times' => 0 ) );
		$this->stub_conditionals( array( 'is_singular' ) );

		$context = $this->classify();

		$this->assertSame( 0, $context->object_id );
		$this->assertSame( '', $context->post_type );
	}

	/**
	 * A post type lookup that fails leaves the post type empty.
	 *
	 * @return void
	 */
	public function test_singular_with_unknown_post_type() {
		$this->stub_absint();
		WP_Mock::userFunction( 'get_queried_object_id', array( 'return' => 5 ) );
		WP_Mock::userFunction( 'get_post_type', array( 'return' => false ) );
		$this->stub_conditionals( array( 'is_singular' ) );

		$this->assertSame( '', $this->classify()->post_type );
	}

	/**
	 * Category and tag archives name their core taxonomy.
	 *
	 * @return void
	 */
	public function test_core_taxonomy_archives() {
		$this->stub_conditionals( array( 'is_category', 'is_archive' ) );
		$category = $this->classify();

		$this->assertSame( RequestType::TaxonomyArchive, $category->type );
		$this->assertSame( 'category', $category->taxonomy );
		$this->assertSame( 'category_archive', $category->slug );
	}

	/**
	 * A tag archive names the post_tag taxonomy.
	 *
	 * @return void
	 */
	public function test_tag_archive() {
		$this->stub_conditionals( array( 'is_tag', 'is_archive' ) );

		$this->assertSame( 'post_tag_archive', $this->classify()->slug );
	}

	/**
	 * A custom taxonomy is read from the queried object, not the query variable.
	 *
	 * @return void
	 */
	public function test_custom_taxonomy_uses_the_queried_object() {
		$this->stub_conditionals( array( 'is_tax', 'is_archive' ) );
		WP_Mock::userFunction( 'get_query_var', array( 'times' => 0 ) );
		WP_Mock::userFunction( 'get_queried_object', array( 'return' => (object) array( 'taxonomy' => 'genre' ) ) );

		$context = $this->classify();

		$this->assertSame( 'genre', $context->taxonomy );
		$this->assertSame( 'genre_archive', $context->slug );
	}

	/**
	 * A taxonomy archive whose queried object has no taxonomy is not handled.
	 *
	 * @return void
	 */
	public function test_taxonomy_archive_without_taxonomy() {
		$this->stub_conditionals( array( 'is_tax', 'is_archive' ) );
		WP_Mock::userFunction( 'get_queried_object', array( 'return' => null ) );

		$this->assertSame( RequestType::Other, $this->classify()->type );
	}

	/**
	 * Post type archives use the queried post type, even without posts.
	 *
	 * @return void
	 */
	public function test_post_type_archive() {
		$this->stub_conditionals( array( 'is_post_type_archive', 'is_archive' ) );
		WP_Mock::userFunction( 'get_queried_object', array( 'return' => (object) array( 'name' => 'book' ) ) );

		$context = $this->classify();

		$this->assertSame( RequestType::PostTypeArchive, $context->type );
		$this->assertSame( 'book', $context->post_type );
		$this->assertSame( 'book_archive', $context->slug );
	}

	/**
	 * A post type archive whose queried object has no usable name is not handled.
	 *
	 * @return void
	 */
	public function test_post_type_archive_without_name() {
		$this->stub_conditionals( array( 'is_post_type_archive', 'is_archive' ) );
		WP_Mock::userFunction( 'get_queried_object', array( 'return' => (object) array( 'name' => array() ) ) );

		$this->assertSame( RequestType::Other, $this->classify()->type );
	}

	/**
	 * Other archives share the archive slug, and anything else is not handled.
	 *
	 * @return void
	 */
	public function test_generic_archive_and_unknown_request() {
		$this->stub_conditionals( array( 'is_archive' ) );
		$archive = $this->classify();

		$this->assertSame( RequestType::Archive, $archive->type );
		$this->assertSame( 'archive', $archive->slug );
	}

	/**
	 * A request that matches nothing is not handled.
	 *
	 * @return void
	 */
	public function test_unknown_request() {
		$this->stub_conditionals( array() );

		$this->assertSame( RequestType::Other, $this->classify()->type );
	}

	/**
	 * The stf_context_classifier filter can replace the classifier.
	 *
	 * @return void
	 */
	public function test_classifier_can_be_replaced() {
		$context    = new Context( RequestType::Search, 'search' );
		$classifier = new Classifier();
		$this->stub_filter_strict(
			'stf_context_classifier',
			array( $classifier, 'detect' ),
			function () use ( $context ) {
				return $context;
			}
		);

		$this->assertSame( $context, $classifier->classify() );
	}

	/**
	 * A replacement that is not callable, or does not return a Context, is ignored.
	 *
	 * @return void
	 */
	public function test_invalid_replacement_is_ignored() {
		$this->stub_conditionals( array( 'is_404' ) );
		$classifier = new Classifier();
		$this->stub_filter_strict(
			'stf_context_classifier',
			array( $classifier, 'detect' ),
			function () {
				return 'not a context';
			}
		);

		$this->assertSame( RequestType::NotFound, $classifier->classify()->type );
	}
}
