<?php
/**
 * Seed the current site of the multisite test network with sample content.
 *
 * `seed-multisite.sh` runs this on every site with `wp eval-file`. It is safe
 * to repeat: anything that exists at a slug is left alone.
 *
 * The `stf-e2e-*` slugs, titles and dates match `ensureBaseline()` in
 * tests/e2e/config/seed.ts, so the specs find this content instead of
 * creating their own. Change both together.
 *
 * @package Scripts_To_Footer\TestFixtures
 */

if ( ! defined( 'WP_CLI' ) ) {
	exit;
}

/**
 * Find a term by slug, or create it.
 *
 * @param string $taxonomy The taxonomy.
 * @param string $slug     The slug.
 * @param string $name     The name.
 * @return int The term id.
 */
function stf_seed_term( $taxonomy, $slug, $name ) {
	$term = get_term_by( 'slug', $slug, $taxonomy );
	if ( $term ) {
		return $term->term_id;
	}
	$created = wp_insert_term( $name, $taxonomy, array( 'slug' => $slug ) );
	if ( is_wp_error( $created ) ) {
		WP_CLI::error( $created );
	}
	return $created['term_id'];
}

/**
 * Create a published post unless one of its type has the slug.
 *
 * @param array $post The post, as wp_insert_post() takes it.
 * @return void
 */
function stf_seed_post( array $post ) {
	$post += array(
		'post_type'   => 'post',
		'post_status' => 'publish',
		'post_author' => 1,
	);
	if ( get_page_by_path( $post['post_name'], OBJECT, $post['post_type'] ) ) {
		return;
	}
	$created = wp_insert_post( $post, true );
	if ( is_wp_error( $created ) ) {
		WP_CLI::error( $created );
	}
}

$stf_category = stf_seed_term( 'category', 'stf-e2e-cat', 'STF E2E Category' );
$stf_term     = stf_seed_term( 'stf_test_tax', 'stf-e2e-term', 'STF E2E Term' );
stf_seed_term( 'post_tag', 'stf-e2e-tag', 'STF E2E Tag' );

$stf_post_terms = array(
	'post_category' => array( $stf_category ),
	'tags_input'    => array( 'STF E2E Tag' ),
	'tax_input'     => array( 'stf_test_tax' => array( $stf_term ) ),
);

stf_seed_post(
	$stf_post_terms + array(
		'post_name'    => 'stf-e2e-post',
		'post_title'   => 'STF E2E Post',
		'post_content' => 'Baseline post for the Scripts to Footer e2e suite. stfsearchneedle',
		'post_date'    => '2024-03-15 10:00:00',
	)
);
foreach ( array( 'One', 'Two', 'Three' ) as $stf_index => $stf_number ) {
	stf_seed_post(
		$stf_post_terms + array(
			'post_name'    => 'stf-sample-post-' . ( $stf_index + 1 ),
			'post_title'   => "STF Sample Post {$stf_number}",
			'post_content' => 'Sample post for looking around the test network.',
			'post_date'    => '2024-04-0' . ( $stf_index + 1 ) . ' 10:00:00',
		)
	);
}
stf_seed_post(
	array(
		'post_type'    => 'page',
		'post_name'    => 'stf-e2e-page',
		'post_title'   => 'STF E2E Page',
		'post_content' => 'Baseline page for the Scripts to Footer e2e suite.',
	)
);
stf_seed_post(
	array(
		'post_type'  => 'page',
		'post_name'  => 'stf-e2e-blog',
		'post_title' => 'STF E2E Blog',
	)
);
stf_seed_post(
	array(
		'post_type'    => 'stf_test_cpt',
		'post_name'    => 'stf-e2e-item',
		'post_title'   => 'STF E2E Item',
		'post_content' => 'Baseline custom post type item.',
		'tax_input'    => array( 'stf_test_tax' => array( $stf_term ) ),
	)
);

// Clear what a run that died partway may have left behind.
delete_option( 'scripts-to-footer' );
delete_post_meta_by_key( 'stf_exclude' );

WP_CLI::success( 'Seeded ' . home_url( '/' ) );
