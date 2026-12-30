/**
 * The plugin under a block (full site editing) theme. The theme is switched
 * in `beforeAll` and always restored in `afterAll`.
 */
import { test } from '../../config/test';

/**
 * Internal dependencies
 */
import { expectInFooter, expectInHead, expectLeftInHead, expectMovedToFooter, FIXTURE_HEADER_HANDLES, FOOTER_HANDLE } from '../../config/scripts';
import { fetchPlacement } from '../../config/front';
import { ensureBaseline, resetSite, useStaticFrontPage, CPT, TAX } from '../../config/seed';
import type { Baseline } from '../../config/seed';
import { setPluginOptions } from '../../config/plugin-state';
import { setFilterOverrides } from '../../config/filter-overrides';
import { BLOCK_THEME_SLUG, THEME_SLUG } from '../../config/roles';

test.describe( 'Block theme', () => {
	let baseline: Baseline;

	test.beforeAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
		baseline = await ensureBaseline( requestUtils );
		await requestUtils.activateTheme( BLOCK_THEME_SLUG );
	} );

	test.afterEach( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
	} );

	test.afterAll( async ( { requestUtils } ) => {
		try {
			await resetSite( requestUtils );
		} finally {
			await requestUtils.activateTheme( THEME_SLUG );
		}
	} );

	const views: Array< [ string, ( b: Baseline ) => string, number? ] > = [
		[ 'home', ( b ) => b.urls.home ],
		[ 'a post', ( b ) => b.postLink ],
		[ 'a page', ( b ) => b.pageLink ],
		[ 'search', ( b ) => b.urls.search ],
		[ 'a category archive', ( b ) => b.categoryLink ],
		[ 'a tag archive', ( b ) => b.urls.tag ],
		[ 'an author archive', ( b ) => b.urls.author ],
		[ 'a date archive', ( b ) => b.urls.date ],
		[ 'a 404', ( b ) => b.urls.notFound, 404 ],
	];

	for ( const [ label, url, status ] of views ) {
		test( `${ label } moves scripts to the footer`, async ( { baseURL } ) => {
			expectMovedToFooter( await fetchPlacement( baseURL, url( baseline ), status ?? 200 ) );
		} );
	}

	test( 'stf_exclude_home leaves only the home view in the head', async ( { requestUtils, baseURL } ) => {
		await setPluginOptions( requestUtils, { stf_exclude_home: 1 } );

		expectLeftInHead( await fetchPlacement( baseURL, baseline.urls.home ) );
		expectMovedToFooter( await fetchPlacement( baseURL, baseline.postLink ) );
	} );

	test( 'opted-in CPT and taxonomy archives move', async ( { requestUtils, baseURL } ) => {
		await setFilterOverrides( requestUtils, {
			scripts_to_footer_post_types: { append: [ CPT ] },
			scripts_to_footer_taxonomies: { append: [ TAX ] },
		} );

		expectMovedToFooter( await fetchPlacement( baseURL, baseline.itemLink ) );
		expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.cptArchive ) );
		expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.taxArchive ) );
	} );

	test( 'a static front page and posts page follow their options', async ( { requestUtils, baseURL } ) => {
		await useStaticFrontPage( requestUtils, baseline );
		await setPluginOptions( requestUtils, { stf_exclude_home: 1 } );

		expectMovedToFooter( await fetchPlacement( baseURL, baseline.urls.home ) );
		expectLeftInHead( await fetchPlacement( baseURL, baseline.blogPageLink ) );
	} );

	test( 'keep jQuery in the header leaves jQuery in the head and moves the rest', async ( { requestUtils, baseURL } ) => {
		await setPluginOptions( requestUtils, { stf_jquery_header: 1 } );

		const placement = await fetchPlacement( baseURL, baseline.postLink );
		expectInHead( placement, [ 'jquery-core', 'jquery-migrate' ] );
		expectInFooter( placement, [ ...FIXTURE_HEADER_HANDLES, FOOTER_HANDLE ] );
	} );
} );
