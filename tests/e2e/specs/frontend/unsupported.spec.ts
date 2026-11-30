/**
 * Custom post types and taxonomies are unsupported until a site opts them in
 * through `scripts_to_footer_post_types` / `scripts_to_footer_taxonomies`.
 */
import { test } from '../../config/test';

/**
 * Internal dependencies
 */
import { expectLeftInHead, expectMovedToFooter } from '../../config/scripts';
import { fetchPlacement } from '../../config/front';
import { ensureBaseline, resetSite, CPT, TAX } from '../../config/seed';
import type { Baseline } from '../../config/seed';
import { setFilterOverrides } from '../../config/filter-overrides';
import { setPluginOptions } from '../../config/plugin-state';
import { wpCli, wpCliOk } from '../../config/wp-cli';

/** The fixture post type stf-test-cpt.php registers late, on demand. */
const LATE_CPT = 'stf_test_late';

test.describe( 'Unsupported post types and taxonomies', () => {
	let baseline: Baseline;

	test.beforeAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
		baseline = await ensureBaseline( requestUtils );
	} );

	test.afterEach( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
	} );

	test.afterAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
	} );

	test.describe( 'by default', () => {
		test( 'a baseline post still moves (positive control)', async ( { baseURL } ) => {
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.postLink ) );
		} );

		test( 'a CPT single is left in the head', async ( { baseURL } ) => {
			// In-test control: a supported post moves, so the plugin is live.
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.postLink ) );
			expectLeftInHead( await fetchPlacement( baseURL, baseline.itemLink ) );
		} );

		test( 'a CPT archive is left in the head', async ( { baseURL } ) => {
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.postLink ) );
			expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.cptArchive ) );
		} );

		test( 'a custom taxonomy archive is left in the head', async ( { baseURL } ) => {
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.postLink ) );
			expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.taxArchive ) );
		} );
	} );

	test.describe( 'once opted in through filters', () => {
		test.beforeEach( async ( { requestUtils } ) => {
			await setFilterOverrides( requestUtils, {
				scripts_to_footer_post_types: { append: [ CPT ] },
				scripts_to_footer_taxonomies: { append: [ TAX ] },
			} );
		} );

		test( 'a CPT single moves', async ( { baseURL } ) => {
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.itemLink ) );
		} );

		test( 'a CPT archive moves', async ( { baseURL } ) => {
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.cptArchive ) );
		} );

		test( 'a custom taxonomy archive moves', async ( { baseURL } ) => {
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.taxArchive ) );
		} );
	} );

	test( 'opting in only the post type leaves the taxonomy archive in the head', async ( { requestUtils, baseURL } ) => {
		await setFilterOverrides( requestUtils, { scripts_to_footer_post_types: { append: [ CPT ] } } );

		expectMovedToFooter( await fetchPlacement( baseURL, baseline.itemLink ) );
		expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.taxArchive ) );
	} );

	test( 'filters for unsupported types are not consulted', async ( { requestUtils, baseURL } ) => {
		// Support is checked before the per-type filter runs, so returning
		// true cannot include a type the site has not opted in.
		await setFilterOverrides( requestUtils, {
			[ `stf_${ CPT }` ]: true,
			[ `stf_${ CPT }_archive` ]: true,
			[ `stf_${ TAX }_archive` ]: true,
		} );

		expectMovedToFooter( await fetchPlacement( baseURL, baseline.postLink ) );
		expectLeftInHead( await fetchPlacement( baseURL, baseline.itemLink ) );
		expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.cptArchive ) );
		expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.taxArchive ) );
	} );

	test.describe( 'opted in late', () => {
		// The plugin reads the supported types when it decides, during
		// wp_enqueue_scripts, so a type opted in after `wp` still counts.
		const LATE_OPT_IN = { scripts_to_footer_post_types: { append: [ CPT ], on: 'template_redirect' } };

		test( 'a CPT opted in on template_redirect moves, single and archive', async ( { requestUtils, baseURL } ) => {
			await setFilterOverrides( requestUtils, LATE_OPT_IN );

			expectMovedToFooter( await fetchPlacement( baseURL, baseline.itemLink ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.cptArchive ) );
		} );

		test( 'its archive still honours stf_exclude_<cpt>_archive', async ( { requestUtils, baseURL } ) => {
			await setFilterOverrides( requestUtils, LATE_OPT_IN );
			await setPluginOptions( requestUtils, { [ `stf_exclude_${ CPT }_archive` ]: 1 } );

			expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.cptArchive ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.itemLink ) );
		} );

		test( 'its single still honours a stf_<cpt> filter added at file scope', async ( { requestUtils, baseURL } ) => {
			await setFilterOverrides( requestUtils, { ...LATE_OPT_IN, [ `stf_${ CPT }` ]: false } );

			expectLeftInHead( await fetchPlacement( baseURL, baseline.itemLink ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.cptArchive ) );
		} );
	} );

	test.describe( 'a post type registered late', () => {
		let lateId = 0;

		test.afterEach( async () => {
			if ( lateId ) {
				await wpCli( [ 'post', 'delete', String( lateId ), '--force' ] );
				lateId = 0;
			}
			await wpCli( [ 'option', 'delete', 'stf_test_late_cpt_hook' ] );
		} );

		for ( const hook of [ 'init:99', 'wp_loaded' ] ) {
			test( `registered on ${ hook } is supported once opted in`, async ( { requestUtils, baseURL } ) => {
				await wpCliOk( [ 'option', 'update', 'stf_test_late_cpt_hook', hook ] );
				lateId = Number( ( await wpCliOk( [ 'post', 'create', `--post_type=${ LATE_CPT }`, '--post_status=publish', '--post_title=STF Late Item', '--post_name=stf-late-item', '--porcelain' ] ) ).trim() );
				// Query-var URLs: the type's rewrite rules are never flushed, and
				// ?p= would canonical-redirect to a pretty permalink that 404s.
				const single = `/?${ LATE_CPT }=stf-late-item`;
				const archive = `/?post_type=${ LATE_CPT }`;

				// Control, same test: unsupported by default, both stay in the head.
				expectLeftInHead( await fetchPlacement( baseURL, single ) );
				expectLeftInHead( await fetchPlacement( baseURL, archive ) );

				await setFilterOverrides( requestUtils, { scripts_to_footer_post_types: { append: [ LATE_CPT ] } } );

				expectMovedToFooter( await fetchPlacement( baseURL, single ) );
				expectMovedToFooter( await fetchPlacement( baseURL, archive ) );
			} );
		}
	} );

	test.describe( 'narrowing the supported types', () => {
		test( 'removing post leaves posts in the head while pages move', async ( { requestUtils, baseURL } ) => {
			await setFilterOverrides( requestUtils, { scripts_to_footer_post_types: { remove: [ 'post' ] } } );

			expectLeftInHead( await fetchPlacement( baseURL, baseline.postLink ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.pageLink ) );
		} );

		test( 'a non-array post types value supports no post type, singles only', async ( { requestUtils, baseURL } ) => {
			await setFilterOverrides( requestUtils, { scripts_to_footer_post_types: { set: false } } );

			expectLeftInHead( await fetchPlacement( baseURL, baseline.postLink ) );
			expectLeftInHead( await fetchPlacement( baseURL, baseline.pageLink ) );
			// Views that are not post type singles or archives are unaffected.
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.home ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.category ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.tag ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.date ) );
		} );

		test( 'a non-array taxonomies value supports no taxonomy archive', async ( { requestUtils, baseURL } ) => {
			await setFilterOverrides( requestUtils, { scripts_to_footer_taxonomies: { set: false } } );

			expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.category ) );
			expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.tag ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.postLink ) );
			expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.home ) );
		} );
	} );
} );
