<?php
/**
 * Integration tests for moving head scripts to the footer.
 *
 * Runs the plugin against real WordPress with the real global WP_Scripts
 * instance and captures what wp_head and wp_footer print.
 *
 * @package Scripts_To_Footer
 */

/**
 * Scripts to Footer front-end integration tests.
 *
 * @covers STF_Public
 * @covers STF_Functions
 * @covers Scripts_To_Footer
 */
class ScriptsToFooterIntegrationTest extends WP_UnitTestCase {

	/**
	 * Source of the primary test script.
	 *
	 * @var string
	 */
	const SCRIPT_SRC = 'https://example.org/a.js';

	/**
	 * Source of the dependency script.
	 *
	 * @var string
	 */
	const DEPENDENCY_SRC = 'https://example.org/dep.js';

	/**
	 * Set up the fixtures and a clean script queue.
	 *
	 * @return void
	 */
	public function set_up() {
		parent::set_up();

		$this->reset_scripts();

		register_post_type(
			'stf_book',
			array(
				'public'      => true,
				'has_archive' => true,
			)
		);
		register_post_type( 'stf_note', array( 'public' => true ) );
		register_taxonomy( 'stf_genre', 'post', array( 'public' => true ) );

		add_filter( 'scripts_to_footer_post_types', array( $this, 'support_book_post_type' ) );
		add_filter( 'scripts_to_footer_taxonomies', array( $this, 'support_genre_taxonomy' ) );
	}

	/**
	 * Remove the fixtures the base class does not reset.
	 *
	 * Hooks (including the core wp_head callbacks the plugin removes) and the current user are
	 * restored by WP_UnitTestCase. The global $wp_scripts is rebuilt in set_up(). The settings
	 * page test registers the plugin setting, which the base class does not unregister.
	 *
	 * @return void
	 */
	public function tear_down() {
		if ( isset( get_registered_settings()['scripts-to-footer'] ) ) {
			unregister_setting( 'scripts-to-footer', 'scripts-to-footer' );
		}
		unregister_post_type( 'stf_book' );
		unregister_post_type( 'stf_note' );
		unregister_taxonomy( 'stf_genre' );

		parent::tear_down();
	}

	/**
	 * Add the book post type to the supported post types.
	 *
	 * @param string[] $post_types The supported post types.
	 * @return string[]
	 */
	public function support_book_post_type( $post_types ) {
		$post_types[] = 'stf_book';
		return $post_types;
	}

	/**
	 * Add the genre taxonomy to the supported taxonomies.
	 *
	 * @param string[] $taxonomies The supported taxonomies.
	 * @return string[]
	 */
	public function support_genre_taxonomy( $taxonomies ) {
		$taxonomies[] = 'stf_genre';
		return $taxonomies;
	}

	/**
	 * Replace the global script queue with a fresh instance.
	 *
	 * @return void
	 */
	private function reset_scripts() {
		$GLOBALS['wp_scripts'] = null;
		wp_scripts();
	}

	/**
	 * Print the given handles, and their dependencies, in the head.
	 *
	 * @param array $handles The handles the stf_exclude_scripts filter returns.
	 * @return void
	 */
	private function exclude_scripts( array $handles ) {
		add_filter(
			'stf_exclude_scripts',
			static function () use ( $handles ) {
				return $handles;
			}
		);
	}

	/**
	 * Store settings the way the settings page does, through the sanitize callback.
	 *
	 * The filter is added directly, as register_setting() does, so the stored keys must
	 * pass the same allowlist a real save does.
	 *
	 * @param array $settings The settings as posted.
	 * @return void
	 */
	private function save_settings( array $settings ) {
		add_filter( 'sanitize_option_scripts-to-footer', array( new STF_Admin_Settings(), 'sanitize' ) );
		update_option( 'scripts-to-footer', $settings );
	}

	/**
	 * Count the script tags printed for a handle.
	 *
	 * @param string $handle The script handle.
	 * @param string $html   The printed head or footer.
	 * @return int
	 */
	private function script_tag_count( $handle, $html ) {
		return preg_match_all( '/id=["\']' . $handle . '-js["\']/', $html );
	}

	/**
	 * Enqueue the primary test script in the head.
	 *
	 * @return void
	 */
	private function enqueue_test_script() {
		wp_register_script( 'stf-test', self::SCRIPT_SRC, array(), '1.0', false );
		wp_enqueue_script( 'stf-test' );
	}

	/**
	 * Run the head and footer actions and return what they print.
	 *
	 * Mirrors a real request: wp_head triggers wp_enqueue_scripts through core's own callback.
	 *
	 * @return array{head: string, footer: string}
	 */
	private function render_page() {
		ob_start();
		do_action( 'wp_head' );
		$head = ob_get_clean();

		ob_start();
		do_action( 'wp_footer' );
		$footer = ob_get_clean();

		return array(
			'head'   => $head,
			'footer' => $footer,
		);
	}

	/**
	 * Assert that a string is printed only in the footer, exactly once.
	 *
	 * @param string $needle The string to look for.
	 * @param array  $page   The rendered page from render_page().
	 * @return void
	 */
	private function assert_only_in_footer( $needle, $page ) {
		$this->assertStringNotContainsString( $needle, $page['head'], 'Script should not print in the head.' );
		$this->assertSame( 1, substr_count( $page['footer'], $needle ), 'Script should print once in the footer.' );
	}

	/**
	 * Assert that a string is printed only in the head, exactly once.
	 *
	 * @param string $needle The string to look for.
	 * @param array  $page   The rendered page from render_page().
	 * @return void
	 */
	private function assert_only_in_head( $needle, $page ) {
		$this->assertSame( 1, substr_count( $page['head'], $needle ), 'Script should print once in the head.' );
		$this->assertStringNotContainsString( $needle, $page['footer'], 'Script should not print in the footer.' );
	}

	/**
	 * Navigate to a page for the given scenario.
	 *
	 * @param string $scenario The scenario, which doubles as the settings key suffix.
	 * @return void
	 */
	private function go_to_scenario( $scenario ) {
		$author_id = self::factory()->user->create( array( 'role' => 'editor' ) );
		$post_id   = self::factory()->post->create(
			array(
				'post_author' => $author_id,
				'post_date'   => '2020-06-15 12:00:00',
			)
		);

		$routes = array(
			'home'              => function () {
				return home_url( '/' );
			},
			'search'            => function () {
				return home_url( '/?s=stf' );
			},
			'404'               => function () {
				return home_url( '/?p=99999999' );
			},
			'author_archive'    => function () use ( $author_id ) {
				return get_author_posts_url( $author_id );
			},
			'category_archive'  => function () use ( $post_id ) {
				$term_id = self::factory()->category->create();
				wp_set_post_categories( $post_id, array( $term_id ) );
				return get_category_link( $term_id );
			},
			'post_tag_archive'  => function () use ( $post_id ) {
				$term = self::factory()->tag->create_and_get();
				wp_set_post_tags( $post_id, array( $term->slug ) );
				return get_tag_link( $term->term_id );
			},
			'archive'           => function () {
				return get_year_link( 2020 );
			},
			'stf_book_archive'  => function () {
				self::factory()->post->create( array( 'post_type' => 'stf_book' ) );
				return get_post_type_archive_link( 'stf_book' );
			},
			'stf_genre_archive' => function () use ( $post_id ) {
				$term = self::factory()->term->create_and_get( array( 'taxonomy' => 'stf_genre' ) );
				wp_set_object_terms( $post_id, array( $term->term_id ), 'stf_genre' );
				return get_term_link( $term );
			},
		);

		$this->go_to( $routes[ $scenario ]() );
	}

	/**
	 * Settings-driven page types, as scenario names.
	 *
	 * @return array<string, array{0: string}>
	 */
	public static function provide_page_types() {
		return array(
			'home'              => array( 'home' ),
			'search'            => array( 'search' ),
			'404'               => array( '404' ),
			'author archive'    => array( 'author_archive' ),
			'category archive'  => array( 'category_archive' ),
			'tag archive'       => array( 'post_tag_archive' ),
			'date archive'      => array( 'archive' ),
			'post type archive' => array( 'stf_book_archive' ),
			'taxonomy archive'  => array( 'stf_genre_archive' ),
		);
	}

	/**
	 * Supported singular post types.
	 *
	 * @return array<string, array{0: string}>
	 */
	public static function provide_supported_post_types() {
		return array(
			'post'        => array( 'post' ),
			'page'        => array( 'page' ),
			'custom type' => array( 'stf_book' ),
		);
	}

	/**
	 * A head script on a singular post of a supported type prints only in the footer.
	 *
	 * @dataProvider provide_supported_post_types
	 *
	 * @param string $post_type The post type.
	 * @return void
	 */
	public function test_supported_singular_moves_head_script_to_footer( $post_type ) {
		$post_id = self::factory()->post->create( array( 'post_type' => $post_type ) );
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();

		$this->assert_only_in_footer( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * Stored exclude values that keep the script in the head.
	 *
	 * @return array<string, array{0: mixed}>
	 */
	public static function provide_exclude_meta() {
		return array(
			'current format' => array( '1' ),
			'legacy on'      => array( 'on' ),
		);
	}

	/**
	 * The per-post exclude meta keeps the script in the head.
	 *
	 * @dataProvider provide_exclude_meta
	 *
	 * @param mixed $meta_value The stored meta value.
	 * @return void
	 */
	public function test_post_meta_exclude_keeps_script_in_head( $meta_value ) {
		$post_id = self::factory()->post->create();
		update_post_meta( $post_id, 'stf_exclude', $meta_value );
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * An empty exclude meta value does not exclude the post.
	 *
	 * @return void
	 */
	public function test_post_meta_empty_does_not_exclude() {
		$post_id = self::factory()->post->create();
		update_post_meta( $post_id, 'stf_exclude', '' );
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();

		$this->assert_only_in_footer( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * A singular post of an unsupported post type is left untouched.
	 *
	 * @return void
	 */
	public function test_unsupported_post_type_is_left_in_head() {
		$post_id = self::factory()->post->create( array( 'post_type' => 'stf_note' ) );
		$this->go_to( get_permalink( $post_id ) );
		$this->assertTrue( is_singular( 'stf_note' ) );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * Each page type moves the script to the footer by default.
	 *
	 * @dataProvider provide_page_types
	 *
	 * @param string $scenario The page type scenario.
	 * @return void
	 */
	public function test_page_type_moves_script_to_footer_by_default( $scenario ) {
		$this->go_to_scenario( $scenario );
		$this->enqueue_test_script();

		$this->assert_only_in_footer( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * Each page type keeps the script in the head when its setting is checked.
	 *
	 * @dataProvider provide_page_types
	 *
	 * @param string $scenario The page type scenario.
	 * @return void
	 */
	public function test_page_type_setting_keeps_script_in_head( $scenario ) {
		$this->save_settings( array( "stf_exclude_{$scenario}" => '1' ) );
		$this->go_to_scenario( $scenario );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * A setting for a different page type does not affect the current page.
	 *
	 * @return void
	 */
	public function test_unrelated_page_type_setting_is_ignored() {
		$this->save_settings( array( 'stf_exclude_search' => '1' ) );
		$this->go_to_scenario( 'home' );
		$this->enqueue_test_script();

		$this->assert_only_in_footer( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * The settings page offers a checkbox for the key the front end reads for each page type.
	 *
	 * @dataProvider provide_page_types
	 *
	 * @param string $scenario The page type scenario.
	 * @return void
	 */
	public function test_settings_page_offers_a_checkbox_for_each_page_type( $scenario ) {
		$settings = new STF_Admin_Settings();
		$settings->page_init();

		ob_start();
		$settings->create_admin_page();
		$page = ob_get_clean();

		$this->assertStringContainsString( 'name="scripts-to-footer[stf_exclude_' . $scenario . ']"', $page );
	}

	/**
	 * Navigate to the posts page of a site with a static front page.
	 *
	 * @return void
	 */
	private function go_to_posts_page() {
		$posts_page = self::factory()->post->create( array( 'post_type' => 'page' ) );
		update_option( 'show_on_front', 'page' );
		update_option( 'page_for_posts', $posts_page );
		$this->go_to( get_permalink( $posts_page ) );
	}

	/**
	 * The posts page counts as the blog page, so its script moves to the footer by default.
	 *
	 * @return void
	 */
	public function test_posts_page_moves_script_to_footer() {
		$this->go_to_posts_page();
		$this->enqueue_test_script();

		$this->assert_only_in_footer( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * The posts page honours the Blog Page setting.
	 *
	 * @return void
	 */
	public function test_posts_page_honours_the_home_setting() {
		$this->save_settings( array( 'stf_exclude_home' => '1' ) );
		$this->go_to_posts_page();
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * Scripts listed in stf_exclude_scripts print in the head with their dependencies.
	 *
	 * @return void
	 */
	public function test_exclude_scripts_filter_prints_script_and_dependencies_in_head() {
		$this->exclude_scripts( array( 'stf-test' ) );

		$post_id = self::factory()->post->create();
		$this->go_to( get_permalink( $post_id ) );
		wp_register_script( 'stf-dep', self::DEPENDENCY_SRC, array(), '1.0', false );
		wp_register_script( 'stf-test', self::SCRIPT_SRC, array( 'stf-dep' ), '1.0', false );
		wp_enqueue_script( 'stf-test' );

		$page = $this->render_page();

		$this->assert_only_in_head( self::SCRIPT_SRC, $page );
		$this->assert_only_in_head( self::DEPENDENCY_SRC, $page );
		$this->assertLessThan(
			strpos( $page['head'], self::SCRIPT_SRC ),
			strpos( $page['head'], self::DEPENDENCY_SRC ),
			'The dependency should print before the script.'
		);
	}

	/**
	 * Only the listed scripts stay in the head, others still move.
	 *
	 * @return void
	 */
	public function test_exclude_scripts_filter_only_affects_listed_scripts() {
		$this->exclude_scripts( array( 'stf-test' ) );

		$post_id = self::factory()->post->create();
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();
		wp_enqueue_script( 'stf-other', self::DEPENDENCY_SRC, array(), '1.0', false );

		$page = $this->render_page();

		$this->assert_only_in_head( self::SCRIPT_SRC, $page );
		$this->assert_only_in_footer( self::DEPENDENCY_SRC, $page );
	}

	/**
	 * Handles that are not enqueued are not printed by the exclude filter.
	 *
	 * @return void
	 */
	public function test_exclude_scripts_filter_ignores_unenqueued_handles() {
		$this->exclude_scripts( array( 'stf-test', 'stf-missing', 42 ) );

		$post_id = self::factory()->post->create();
		$this->go_to( get_permalink( $post_id ) );
		wp_register_script( 'stf-test', self::SCRIPT_SRC, array(), '1.0', false );

		$page = $this->render_page();

		$this->assertStringNotContainsString( self::SCRIPT_SRC, $page['head'] . $page['footer'] );
	}

	/**
	 * Localized data and inline code move to the footer with their script.
	 *
	 * @return void
	 */
	public function test_script_data_moves_to_footer_with_its_script() {
		$this->go_to( get_permalink( self::factory()->post->create() ) );
		$this->enqueue_test_script();
		wp_localize_script( 'stf-test', 'stfData', array( 'key' => 'value' ) );
		wp_add_inline_script( 'stf-test', 'window.stfInline = true;' );

		$page = $this->render_page();

		$this->assert_only_in_footer( 'var stfData', $page );
		$this->assert_only_in_footer( 'window.stfInline = true;', $page );
	}

	/**
	 * The jQuery option keeps jQuery and its dependencies in the head.
	 *
	 * @return void
	 */
	public function test_jquery_header_option_keeps_jquery_in_head() {
		$this->save_settings( array( 'stf_jquery_header' => '1' ) );
		$post_id = self::factory()->post->create();
		$this->go_to( get_permalink( $post_id ) );
		wp_enqueue_script( 'jquery' );
		$this->enqueue_test_script();

		$page        = $this->render_page();
		$jquery_deps = wp_scripts()->registered['jquery']->deps;

		$this->assertNotEmpty( $jquery_deps );
		foreach ( $jquery_deps as $handle ) {
			$this->assertSame( 1, $this->script_tag_count( $handle, $page['head'] ), $handle . ' should print once in the head.' );
			$this->assertSame( 0, $this->script_tag_count( $handle, $page['footer'] ), $handle . ' should not print in the footer.' );
		}

		$this->assert_only_in_footer( self::SCRIPT_SRC, $page );
	}

	/**
	 * Without the jQuery option, jQuery moves to the footer with the other scripts.
	 *
	 * @return void
	 */
	public function test_jquery_moves_to_footer_without_option() {
		$post_id = self::factory()->post->create();
		$this->go_to( get_permalink( $post_id ) );
		wp_enqueue_script( 'jquery' );

		$page        = $this->render_page();
		$jquery_deps = wp_scripts()->registered['jquery']->deps;

		$this->assertNotEmpty( $jquery_deps );
		foreach ( $jquery_deps as $handle ) {
			$this->assertSame( 0, $this->script_tag_count( $handle, $page['head'] ), $handle . ' should not print in the head.' );
			$this->assertSame( 1, $this->script_tag_count( $handle, $page['footer'] ), $handle . ' should print once in the footer.' );
		}
	}

	/**
	 * The stf_{type} filter can switch the plugin off for a page.
	 *
	 * @return void
	 */
	public function test_stf_home_filter_false_leaves_script_in_head() {
		add_filter( 'stf_home', '__return_false' );
		$this->go_to_scenario( 'home' );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * The stf_{post_type} filter returning false keeps the script in the head.
	 *
	 * @return void
	 */
	public function test_stf_post_filter_false_keeps_script_in_head_and_receives_post_id() {
		$post_id = self::factory()->post->create();
		$args    = array();
		add_filter(
			'stf_post',
			static function ( $included, $queried_id = null ) use ( &$args ) {
				$args[] = array( $included, $queried_id );
				return false;
			},
			10,
			2
		);
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();

		$page = $this->render_page();

		$this->assert_only_in_head( self::SCRIPT_SRC, $page );
		$this->assertSame( array( array( true, $post_id ) ), $args );
	}

	/**
	 * Return values of the deprecated filter that exclude a page: any truthy value.
	 *
	 * @return array<string, array{0: mixed}>
	 */
	public static function provide_deprecated_exclude_replies() {
		return array(
			'true' => array( true ),
			'on'   => array( 'on' ),
		);
	}

	/**
	 * A truthy return from the deprecated scripts_to_footer_exclude_page filter keeps the
	 * script in the head, and WordPress raises its deprecation notice for the hook.
	 *
	 * @dataProvider provide_deprecated_exclude_replies
	 *
	 * @param mixed $return_value The filter return value.
	 * @return void
	 */
	public function test_deprecated_exclude_page_filter_keeps_script_in_head( $return_value ) {
		$this->setExpectedDeprecated( 'scripts_to_footer_exclude_page' );
		$post_id = self::factory()->post->create();
		$args    = array();
		add_filter(
			'scripts_to_footer_exclude_page',
			static function ( $value, $queried_id = null ) use ( $return_value, &$args ) {
				$args[] = array( $value, $queried_id );
				return $return_value;
			},
			10,
			2
		);
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
		$this->assertSame( array( array( null, $post_id ) ), $args );
	}

	/**
	 * A falsy return from the deprecated filter does not exclude a page.
	 *
	 * @return void
	 */
	public function test_deprecated_exclude_page_filter_falsy_value_does_not_exclude() {
		$this->setExpectedDeprecated( 'scripts_to_footer_exclude_page' );
		add_filter( 'scripts_to_footer_exclude_page', '__return_false' );
		$post_id = self::factory()->post->create();
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();

		$this->assert_only_in_footer( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * When the post meta already excludes the post, the deprecated filter never runs.
	 *
	 * @return void
	 */
	public function test_deprecated_exclude_page_filter_skipped_when_meta_excludes() {
		$calls = 0;
		add_filter(
			'scripts_to_footer_exclude_page',
			static function ( $value ) use ( &$calls ) {
				++$calls;
				return $value;
			}
		);
		$post_id = self::factory()->post->create();
		update_post_meta( $post_id, 'stf_exclude', '1' );
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
		$this->assertSame( 0, $calls );
	}

	/**
	 * Taxonomy archive scenarios and the taxonomy to remove from the supported list.
	 *
	 * @return array<string, array{0: string, 1: string}>
	 */
	public static function provide_taxonomies() {
		return array(
			'custom genre' => array( 'stf_genre_archive', 'stf_genre' ),
			'category'     => array( 'category_archive', 'category' ),
			'post_tag'     => array( 'post_tag_archive', 'post_tag' ),
		);
	}

	/**
	 * A taxonomy archive is left alone when its taxonomy is unsupported.
	 *
	 * @dataProvider provide_taxonomies
	 *
	 * @param string $scenario The page type scenario.
	 * @param string $taxonomy The taxonomy to remove from the supported list.
	 * @return void
	 */
	public function test_unsupported_taxonomy_archive_is_left_in_head( $scenario, $taxonomy ) {
		add_filter(
			'scripts_to_footer_taxonomies',
			static function ( $taxonomies ) use ( $taxonomy ) {
				return array_values( array_diff( $taxonomies, array( $taxonomy ) ) );
			},
			20
		);
		$this->go_to_scenario( $scenario );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * A post type archive for an unsupported post type is left alone.
	 *
	 * @return void
	 */
	public function test_unsupported_post_type_archive_is_left_in_head() {
		remove_filter( 'scripts_to_footer_post_types', array( $this, 'support_book_post_type' ) );
		$this->go_to_scenario( 'stf_book_archive' );
		$this->assertTrue( is_post_type_archive( 'stf_book' ) );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * An empty post type archive is still recognised by its queried post type, so its
	 * scripts move to the footer.
	 *
	 * @return void
	 */
	public function test_empty_post_type_archive_moves_scripts() {
		$this->go_to( get_post_type_archive_link( 'stf_book' ) );
		$this->assertTrue( is_post_type_archive( 'stf_book' ) );
		$this->assertFalse( have_posts() );
		$this->enqueue_test_script();

		$this->assert_only_in_footer( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * An empty post type archive honours its own exclude option.
	 *
	 * @return void
	 */
	public function test_empty_post_type_archive_honours_its_exclude_option() {
		$this->save_settings( array( 'stf_exclude_stf_book_archive' => '1' ) );
		$this->go_to( get_post_type_archive_link( 'stf_book' ) );
		$this->assertFalse( have_posts() );
		$this->enqueue_test_script();

		$this->assert_only_in_head( self::SCRIPT_SRC, $this->render_page() );
	}

	/**
	 * While the plugin moves head scripts, a script already enqueued for the footer
	 * still prints once in the footer, after the moved head script.
	 *
	 * @return void
	 */
	public function test_footer_script_stays_in_footer_alongside_moved_head_script() {
		$post_id = self::factory()->post->create();
		$this->go_to( get_permalink( $post_id ) );
		$this->enqueue_test_script();
		wp_enqueue_script( 'stf-footer', 'https://example.org/footer.js', array(), '1.0', true );

		$page = $this->render_page();

		$this->assert_only_in_footer( self::SCRIPT_SRC, $page );
		$this->assert_only_in_footer( 'https://example.org/footer.js', $page );
		$this->assertLessThan(
			strpos( $page['footer'], 'https://example.org/footer.js' ),
			strpos( $page['footer'], self::SCRIPT_SRC ),
			'The moved head script should print before the footer script.'
		);
	}
}
