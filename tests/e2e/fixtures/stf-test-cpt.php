<?php
/**
 * E2E mu-plugin fixture: a public custom post type with an archive, a
 * custom taxonomy attached to it, and a second public post type that never
 * has posts (an always-empty archive).
 *
 * None is in the plugin's default supported lists (`page`/`post` and
 * `category`/`post_tag`), so the plugin must leave their views untouched
 * until a spec opts them in through `scripts_to_footer_post_types` /
 * `scripts_to_footer_taxonomies` (see stf-test-filters.php).
 *
 * @package Scripts_To_Footer\TestFixtures
 */

defined( 'ABSPATH' ) || exit;

// Inert without STF_TEST_FIXTURES: only the e2e environment defines it.
if ( ! defined( 'STF_TEST_FIXTURES' ) ) {
	return;
}

/**
 * Register the fixture post type and taxonomy.
 *
 * @return void
 */
function stf_test_cpt_register() {

	register_post_type(
		'stf_test_cpt',
		array(
			'label'        => 'STF Test Items',
			'labels'       => array(
				'name'          => 'STF Test Items',
				'singular_name' => 'STF Test Item',
			),
			'public'       => true,
			'has_archive'  => true,
			'show_in_rest' => true,
			'rest_base'    => 'stf-test-items',
			'supports'     => array( 'title', 'editor', 'author', 'custom-fields' ),
			'rewrite'      => array( 'slug' => 'stf-test-items' ),
		)
	);

	// Never given any posts: its archive is always empty, which is how the
	// suite checks that an empty post type archive still honours its setting.
	register_post_type(
		'stf_test_empty',
		array(
			'label'        => 'STF Test Empty',
			'public'       => true,
			'has_archive'  => true,
			'show_in_rest' => false,
			'rewrite'      => array( 'slug' => 'stf-test-empty' ),
		)
	);

	register_taxonomy(
		'stf_test_tax',
		array( 'stf_test_cpt', 'post' ),
		array(
			'label'        => 'STF Test Terms',
			'labels'       => array(
				'name'          => 'STF Test Terms',
				'singular_name' => 'STF Test Term',
			),
			'public'       => true,
			'show_in_rest' => true,
			'rest_base'    => 'stf-test-terms',
			'rewrite'      => array( 'slug' => 'stf-test-term' ),
		)
	);
}
add_action( 'init', 'stf_test_cpt_register' );

/**
 * Register `stf_test_late`, a public post type with an archive, on a late
 * hook named by the `stf_test_late_cpt_hook` option ("<hook>" or
 * "<hook>:<priority>", e.g. "init:99" or "wp_loaded"). With the option unset
 * the type does not exist. Models code that registers its post types after
 * the plugin has loaded.
 *
 * @return void
 */
function stf_test_cpt_schedule_late() {

	$setting = (string) get_option( 'stf_test_late_cpt_hook', '' );
	if ( '' === $setting ) {
		return;
	}

	$parts    = explode( ':', $setting, 2 );
	$hook     = $parts[0];
	$priority = isset( $parts[1] ) ? (int) $parts[1] : 10;

	add_action(
		$hook,
		static function () {
			register_post_type(
				'stf_test_late',
				array(
					'label'       => 'STF Test Late',
					'public'      => true,
					'has_archive' => true,
					'rewrite'     => array( 'slug' => 'stf-test-late' ),
				)
			);
		},
		$priority
	);
}
stf_test_cpt_schedule_late();
