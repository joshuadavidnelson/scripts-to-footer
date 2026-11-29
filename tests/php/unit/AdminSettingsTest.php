<?php
/**
 * Tests for STF_Admin_Settings.
 *
 * @package Scripts_To_Footer
 */

/**
 * Covers STF_Admin_Settings.
 *
 * @covers STF_Admin_Settings
 * @covers STF_Admin_Settings::__construct
 * @covers STF_Admin_Settings::add_plugin_page
 * @covers STF_Admin_Settings::create_admin_page
 * @covers STF_Admin_Settings::page_init
 * @covers STF_Admin_Settings::sanitize
 * @covers STF_Admin_Settings::post_type_options
 * @covers STF_Admin_Settings::taxonomy_options
 * @covers STF_Admin_Settings::print_exclude_options_section_info
 * @covers STF_Admin_Settings::print_header_script_section_info
 * @covers STF_Admin_Settings::stf_home
 * @covers STF_Admin_Settings::stf_search
 * @covers STF_Admin_Settings::stf_404
 * @covers STF_Admin_Settings::stf_post_type_archives
 * @covers STF_Admin_Settings::stf_taxonomy_archives
 * @covers STF_Admin_Settings::stf_author_archive
 * @covers STF_Admin_Settings::stf_archive
 * @covers STF_Admin_Settings::stf_jquery_header
 */
class AdminSettingsTest extends TestCase {

	/**
	 * Stubs the post type and taxonomy support filters.
	 *
	 * @param mixed $post_types Post types reply.
	 * @param mixed $taxes      Taxonomies reply.
	 * @return void
	 */
	private function stub_supported( $post_types, $taxes ) {
		$this->stub_post_types( $post_types );
		$this->stub_taxonomies( $taxes );
	}

	/**
	 * The options page is registered with exact arguments.
	 *
	 * @return void
	 */
	public function test_add_plugin_page() {
		$settings = new STF_Admin_Settings();

		WP_Mock::userFunction( 'add_options_page' )
			->once()
			->with( 'Scripts to Footer Settings', 'Scripts to Footer', 'manage_options', 'scripts-to-footer', array( $settings, 'create_admin_page' ) );

		$settings->add_plugin_page();
	}

	/**
	 * The admin page loads options and prints the form pieces in order.
	 *
	 * @return void
	 */
	public function test_create_admin_page() {
		$settings = new STF_Admin_Settings();
		$stored   = array( 'stf_exclude_home' => 1 );

		$this->expect_function_strict( 'get_option', array( 'scripts-to-footer', array() ), $stored );
		WP_Mock::userFunction(
			'settings_fields',
			array(
				'times'  => 1,
				'args'   => array( 'scripts-to-footer' ),
				'return' => function () {
					echo '[fields]';
				},
			)
		);
		WP_Mock::userFunction(
			'do_settings_sections',
			array(
				'times'  => 1,
				'args'   => array( 'stf-settings' ),
				'return' => function () {
					echo '[sections]';
				},
			)
		);
		WP_Mock::userFunction(
			'submit_button',
			array(
				'times'  => 1,
				'return' => function () {
					echo '[submit]';
				},
			)
		);

		$this->expectOutputRegex( '#<div class="wrap">\s*<h2>Scripts to Footer Settings</h2>\s*<form method="post" action="options.php">\s*\[fields\]\[sections\]\[submit\]\s*</form>\s*</div>#' );

		$settings->create_admin_page();

		$this->assertSame( $stored, $this->get_property( $settings, 'options' ) );
	}

	/**
	 * Page_init registers the setting, sections and fields with exact arguments.
	 *
	 * @return void
	 */
	public function test_page_init() {
		$settings = new STF_Admin_Settings();

		WP_Mock::userFunction( 'register_setting' )
			->once()
			->with( 'scripts-to-footer', 'scripts-to-footer', array( $settings, 'sanitize' ) );

		WP_Mock::userFunction( 'add_settings_section' )
			->once()
			->with( 'exclude_options', 'Exclude Options', array( $settings, 'print_exclude_options_section_info' ), 'stf-settings' );
		WP_Mock::userFunction( 'add_settings_section' )
			->once()
			->with( 'header_script_options', 'Header Scripts', array( $settings, 'print_header_script_section_info' ), 'stf-settings' );

		$fields = array(
			'stf_home'               => array( 'Blog Page', 'exclude_options' ),
			'stf_search'             => array( 'Search Results', 'exclude_options' ),
			'stf_404'                => array( '404 pages', 'exclude_options' ),
			'stf_post_type_archives' => array( 'Post Type Archives', 'exclude_options' ),
			'stf_taxonomy_archives'  => array( 'Taxonomy Archives', 'exclude_options' ),
			'stf_author_archive'     => array( 'Author Archives', 'exclude_options' ),
			'stf_archive'            => array( 'Other Archive Pages', 'exclude_options' ),
			'stf_jquery_header'      => array( 'Keep jQuery in the Header', 'header_script_options' ),
		);
		foreach ( $fields as $id => $info ) {
			WP_Mock::userFunction( 'add_settings_field' )
				->once()
				->with( $id, $info[0], array( $settings, $id ), 'stf-settings', $info[1] );
		}

		$settings->page_init();
	}

	/**
	 * Sanitize casts every known key to an absolute integer and drops unknown keys.
	 *
	 * @return void
	 */
	public function test_sanitize_known_keys_and_drops_unknown() {
		$this->stub_absint();
		$this->stub_supported( array( 'page', 'book' ), array( 'category', 'genre' ) );
		$settings = new STF_Admin_Settings();

		$input = array(
			'stf_exclude_home'             => '1',
			'stf_exclude_search'           => '-5',
			'stf_exclude_404'              => 'abc',
			'stf_exclude_archive'          => '1',
			'stf_exclude_author_archive'   => '7',
			'stf_exclude_page_archive'     => '1',
			'stf_exclude_book_archive'     => '3',
			'stf_exclude_category_archive' => '0',
			'stf_exclude_genre_archive'    => '1',
			'stf_jquery_header'            => '1',
			'stf_exclude_post_archive'     => '1',
			'stf_exclude_post_tag_archive' => '1',
			'unknown'                      => '1',
		);

		$this->assertSame(
			array(
				'stf_exclude_home'             => 1,
				'stf_exclude_search'           => 5,
				'stf_exclude_404'              => 0,
				'stf_exclude_archive'          => 1,
				'stf_exclude_author_archive'   => 7,
				'stf_exclude_page_archive'     => 1,
				'stf_exclude_book_archive'     => 3,
				'stf_exclude_category_archive' => 0,
				'stf_exclude_genre_archive'    => 1,
				'stf_jquery_header'            => 1,
			),
			$settings->sanitize( $input )
		);
	}

	/**
	 * Missing keys stay absent and an empty input returns an empty array.
	 *
	 * @return void
	 */
	public function test_sanitize_missing_keys_absent() {
		$this->stub_supported( array( 'page', 'post' ), array( 'category', 'post_tag' ) );
		$settings = new STF_Admin_Settings();

		$this->assertSame( array(), $settings->sanitize( array() ) );
	}

	/**
	 * Null values are treated as unset.
	 *
	 * @return void
	 */
	public function test_sanitize_null_values_are_dropped() {
		$this->stub_supported( array( 'page', 'post' ), array( 'category', 'post_tag' ) );
		$settings = new STF_Admin_Settings();

		$this->assertSame( array(), $settings->sanitize( array( 'stf_exclude_home' => null ) ) );
	}

	/**
	 * Non-array filter replies skip the post type and taxonomy loops.
	 *
	 * @return void
	 */
	public function test_sanitize_skips_loops_for_non_array_filters() {
		$this->stub_absint();
		$this->stub_supported( 'nope', false );
		$settings = new STF_Admin_Settings();

		$this->assertSame(
			array( 'stf_exclude_home' => 1 ),
			$settings->sanitize(
				array(
					'stf_exclude_home'             => '1',
					'stf_exclude_page_archive'     => '1',
					'stf_exclude_category_archive' => '1',
				)
			)
		);
	}

	/**
	 * Provides the option-name methods, their filter stub, the filter reply and the names.
	 *
	 * @return array
	 */
	public static function provide_option_names() {
		return array(
			'post types'            => array( 'post_type_options', 'stub_post_types', array( 'page', 'book' ), array( 'stf_exclude_page_archive', 'stf_exclude_book_archive' ) ),
			'post types, non-array' => array( 'post_type_options', 'stub_post_types', 'x', array() ),
			'taxonomies'            => array( 'taxonomy_options', 'stub_taxonomies', array( 'category', 'genre' ), array( 'stf_exclude_category_archive', 'stf_exclude_genre_archive' ) ),
			'taxonomies, non-array' => array( 'taxonomy_options', 'stub_taxonomies', null, array() ),
		);
	}

	/**
	 * Post_type_options() and taxonomy_options() build field names from the supported
	 * types, and are empty when the filter returns a non-array.
	 *
	 * @dataProvider provide_option_names
	 *
	 * @param string $method   The method under test.
	 * @param string $stub     The TestCase stub for its filter.
	 * @param mixed  $reply    The filter reply.
	 * @param array  $expected The field names.
	 * @return void
	 */
	public function test_option_names( $method, $stub, $reply, array $expected ) {
		$this->$stub( $reply );

		$this->assertSame( $expected, ( new STF_Admin_Settings() )->$method() );
	}

	/**
	 * The exclude section intro is passed through wp_kses_post().
	 *
	 * @return void
	 */
	public function test_print_exclude_options_section_info() {
		WP_Mock::userFunction( 'wp_kses_post' )
			->once()
			->with( 'Select which templates should <em><strong>not</strong></em> have scripts moved to the footer:' )
			->andReturn( 'KSES' );

		$this->expectOutputString( 'KSES' );

		( new STF_Admin_Settings() )->print_exclude_options_section_info();
	}

	/**
	 * The header scripts intro is passed through wp_kses() with only the link allowed, and
	 * the documentation URL through esc_url(), before being substituted into the string.
	 *
	 * @return void
	 */
	public function test_print_header_script_section_info() {
		$template = 'Options for keeping specific scripts in the header, if they occur. Want to exclude a different script? Check out the <a href="%s" title="On Github">documentation</a> for more information.';

		$this->expect_function_strict(
			'wp_kses',
			array(
				$template,
				array(
					'a' => array(
						'href'  => array(),
						'title' => array(),
					),
				),
			),
			'KSES(' . $template . ')'
		);
		$this->expect_function_strict( 'esc_url', array( 'https://github.com/joshuadavidnelson/scripts-to-footer/wiki' ), 'URL(https://github.com/joshuadavidnelson/scripts-to-footer/wiki)' );

		$this->expectOutputString( 'KSES(Options for keeping specific scripts in the header, if they occur. Want to exclude a different script? Check out the <a href="URL(https://github.com/joshuadavidnelson/scripts-to-footer/wiki)" title="On Github">documentation</a> for more information.)' );

		( new STF_Admin_Settings() )->print_header_script_section_info();
	}

	/**
	 * Data provider for the simple checkbox fields.
	 *
	 * @return array
	 */
	public static function provide_checkbox_fields() {
		return array(
			'home'           => array( 'stf_home', 'stf_exclude_home' ),
			'search'         => array( 'stf_search', 'stf_exclude_search' ),
			'404'            => array( 'stf_404', 'stf_exclude_404' ),
			'author archive' => array( 'stf_author_archive', 'stf_exclude_author_archive' ),
			'archive'        => array( 'stf_archive', 'stf_exclude_archive' ),
			'jquery header'  => array( 'stf_jquery_header', 'stf_jquery_header' ),
		);
	}

	/**
	 * A checkbox field with nothing stored prints unchecked and checks against 0.
	 *
	 * @dataProvider provide_checkbox_fields
	 *
	 * @param string $method The field method.
	 * @param string $key    The option key.
	 * @return void
	 */
	public function test_checkbox_field_unset( $method, $key ) {
		$this->stub_marked( 'esc_attr', 'ESC' );
		$checked  = $this->stub_checked();
		$settings = new STF_Admin_Settings();

		$this->expectOutputString( '<input type="checkbox" name="ESC(scripts-to-footer)[' . $key . ']"  value="1">' );

		$settings->$method();

		$this->assertSame( array( array( 0, 1, false ) ), $checked->getArrayCopy() );
	}

	/**
	 * A checkbox field with 1 stored prints checked and checks against 1.
	 *
	 * @dataProvider provide_checkbox_fields
	 *
	 * @param string $method The field method.
	 * @param string $key    The option key.
	 * @return void
	 */
	public function test_checkbox_field_set( $method, $key ) {
		$this->stub_marked( 'esc_attr', 'ESC' );
		$checked  = $this->stub_checked();
		$settings = new STF_Admin_Settings();
		$this->set_property( $settings, 'options', array( $key => 1 ) );

		$this->expectOutputString( '<input type="checkbox" name="ESC(scripts-to-footer)[' . $key . ']"  checked=\'checked\' value="1">' );

		$settings->$method();

		$this->assertSame( array( array( 1, 1, false ) ), $checked->getArrayCopy() );
	}

	/**
	 * Provides the archive field methods with their filter stub, labels lookup, supported
	 * types (slug => label), stored options, the printed list and the checked() arguments.
	 *
	 * @return array
	 */
	public static function provide_archive_fields() {
		return array(
			'post types' => array(
				'stf_post_type_archives',
				'stub_post_types',
				'get_post_type_object',
				array(
					'page' => 'Page',
					'book' => 'Book',
				),
				array( 'stf_exclude_book_archive' => 1 ),
				'<ul>'
				. '<li><input type="checkbox" id="ESC(stf_exclude_page_archive)" name="ESC(scripts-to-footer[stf_exclude_page_archive])"  value="1"><label for="ESC(stf_exclude_page_archive)">HTML(Page) </label></li>'
				. '<li><input type="checkbox" id="ESC(stf_exclude_book_archive)" name="ESC(scripts-to-footer[stf_exclude_book_archive])"  checked=\'checked\' value="1"><label for="ESC(stf_exclude_book_archive)">HTML(Book) </label></li>'
				. '</ul>',
				array( array( 0, 1, false ), array( 1, 1, false ) ),
			),
			'taxonomies' => array(
				'stf_taxonomy_archives',
				'stub_taxonomies',
				'get_taxonomy',
				array(
					'category' => 'Category',
					'genre'    => 'Genre',
				),
				array( 'stf_exclude_category_archive' => 1 ),
				'<ul>'
				. '<li><input type="checkbox" id="ESC(stf_exclude_category_archive)" name="ESC(scripts-to-footer[stf_exclude_category_archive])"  checked=\'checked\' value="1"><label for="ESC(stf_exclude_category_archive)">HTML(Category) </label></li>'
				. '<li><input type="checkbox" id="ESC(stf_exclude_genre_archive)" name="ESC(scripts-to-footer[stf_exclude_genre_archive])"  value="1"><label for="ESC(stf_exclude_genre_archive)">HTML(Genre) </label></li>'
				. '</ul>',
				array( array( 1, 1, false ), array( 0, 1, false ) ),
			),
		);
	}

	/**
	 * An archives field prints one list item per supported type, labelled and checked from the options.
	 *
	 * @dataProvider provide_archive_fields
	 *
	 * @param string $method   The field method.
	 * @param string $stub     The TestCase stub for its filter.
	 * @param string $lookup   The function returning the type object that holds the label.
	 * @param array  $types    The supported types, slug => singular label.
	 * @param array  $options  The stored options.
	 * @param string $output   The expected output.
	 * @param array  $expected The expected checked() arguments.
	 * @return void
	 */
	public function test_archives_field( $method, $stub, $lookup, array $types, array $options, $output, array $expected ) {
		$this->$stub( array_keys( $types ) );
		$checked = $this->stub_checked();
		$this->stub_marked( 'esc_attr', 'ESC' );
		$this->stub_marked( 'esc_html', 'HTML' );
		foreach ( $types as $slug => $label ) {
			WP_Mock::userFunction( $lookup )
				->once()
				->with( $slug )
				->andReturn( (object) array( 'labels' => (object) array( 'singular_name' => $label ) ) );
		}

		$settings = new STF_Admin_Settings();
		$this->set_property( $settings, 'options', $options );

		$this->expectOutputString( $output );

		$settings->$method();

		$this->assertSame( $expected, $checked->getArrayCopy() );
	}

	/**
	 * Provides the archive field methods with their filter stub and a non-array reply.
	 *
	 * @return array
	 */
	public static function provide_archive_fields_non_array() {
		return array(
			'post types' => array( 'stf_post_type_archives', 'stub_post_types', false ),
			'taxonomies' => array( 'stf_taxonomy_archives', 'stub_taxonomies', 'x' ),
		);
	}

	/**
	 * An archives field prints nothing for a non-array filter reply.
	 *
	 * @dataProvider provide_archive_fields_non_array
	 *
	 * @param string $method The field method.
	 * @param string $stub   The TestCase stub for its filter.
	 * @param mixed  $reply  The filter reply.
	 * @return void
	 */
	public function test_archives_field_non_array( $method, $stub, $reply ) {
		$this->$stub( $reply );

		$this->expectOutputString( '' );

		( new STF_Admin_Settings() )->$method();
	}

	/**
	 * An injected STF_Functions decides which option fields exist.
	 *
	 * @return void
	 */
	public function test_injected_functions_instance_is_used() {
		$functions = Mockery::mock( STF_Functions::class );
		$functions->shouldReceive( 'post_types_supported' )->once()->andReturn( array( 'secret' ) );
		$functions->shouldReceive( 'taxonomies_supported' )->once()->andReturn( array( 'topic' ) );

		$settings = new STF_Admin_Settings( $functions );

		$this->assertSame( array( 'stf_exclude_secret_archive' ), $settings->post_type_options() );
		$this->assertSame( array( 'stf_exclude_topic_archive' ), $settings->taxonomy_options() );
	}
}
