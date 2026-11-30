/**
 * The deprecated `scripts_to_footer_exclude_page` filter still excludes a
 * singular post for any truthy value, through core's
 * apply_filters_deprecated(), so core logs its deprecated-hook notice
 * whenever a callback is hooked and the filter runs.
 */
import { test, expect } from '../../config/test';

/**
 * Internal dependencies
 */
import { expectLeftInHead, expectMovedToFooter } from '../../config/scripts';
import { fetchPlacement } from '../../config/front';
import { ensureBaseline, resetBaselineMeta, resetSite } from '../../config/seed';
import type { Baseline } from '../../config/seed';
import { setFilterOverrides } from '../../config/filter-overrides';
import { setExcludeMeta } from '../../config/plugin-state';
import { debugLogSize, pluginDiagnostics, readDebugLogSince } from '../../config/debug-log';

/**
 * Core's deprecated-hook notice for this filter, as WordPress 6.2 through
 * current write it to debug.log (WP_DEBUG and WP_DEBUG_LOG on). Update this
 * one pattern if the wording changes.
 *
 * Core raises it from wp-includes/functions.php, but it names one of the
 * plugin's hooks, so the per-test debug-log check (config/test.ts) counts
 * it: the tests that hook a callback allow it explicitly, and the tests that
 * don't must not log it.
 */
const DEPRECATION =
	/PHP Deprecated: {1,2}Hook scripts_to_footer_exclude_page is (?:<strong>)?deprecated(?:<\/strong>)? since version 0\.6\.0! Use stf_\{\$post_type\} instead\./;

/** Filter values that exclude the post, and ones that don't. */
const TRUTHY = [ true, 'on', 1, 'yes' ] as const;
const FALSY = [ false, null, 0, '' ] as const;

test.describe( 'scripts_to_footer_exclude_page (deprecated)', () => {
	let baseline: Baseline;

	test.beforeAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
		baseline = await ensureBaseline( requestUtils );
	} );

	test.afterEach( async ( { requestUtils } ) => {
		await resetBaselineMeta( requestUtils, baseline );
		await resetSite( requestUtils );
	} );

	test.afterAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
	} );

	/**
	 * Fetch the baseline post and return the debug log written meanwhile.
	 *
	 * @param requestUtils Admin request utils.
	 * @param baseURL      Site base URL.
	 * @param expectExcluded Whether the post should keep its scripts in the head.
	 */
	async function fetchPostAndLog( requestUtils: Parameters< typeof setFilterOverrides >[ 0 ], baseURL: string | undefined, expectExcluded: boolean ): Promise< string > {
		const offset = await debugLogSize( requestUtils );
		const placement = await fetchPlacement( baseURL, baseline.postLink );
		if ( expectExcluded ) {
			expectLeftInHead( placement );
		} else {
			expectMovedToFooter( placement );
		}
		return readDebugLogSince( requestUtils, offset );
	}

	test( 'without a callback the post moves and core logs nothing', async ( { requestUtils, baseURL } ) => {
		expect( await fetchPostAndLog( requestUtils, baseURL, false ) ).not.toMatch( DEPRECATION );
	} );

	test.describe( 'with a callback hooked', () => {
		test.use( { allowedPluginDiagnostics: [ DEPRECATION ] } );

		for ( const value of TRUTHY ) {
			test( `${ JSON.stringify( value ) } excludes the post and core logs the deprecation`, async ( { requestUtils, baseURL } ) => {
				await setFilterOverrides( requestUtils, { scripts_to_footer_exclude_page: { set: value } } );

				const log = await fetchPostAndLog( requestUtils, baseURL, true );
				expect( log ).toMatch( DEPRECATION );
				// The per-test check counts this notice as the plugin's, which is
				// why this block allows it.
				expect( pluginDiagnostics( log ) ).toEqual( [ expect.stringMatching( DEPRECATION ) ] );
			} );
		}

		for ( const value of FALSY ) {
			test( `${ JSON.stringify( value ) } does not exclude, but core still logs the deprecation`, async ( { requestUtils, baseURL } ) => {
				await setFilterOverrides( requestUtils, { scripts_to_footer_exclude_page: { set: value } } );

				expect( await fetchPostAndLog( requestUtils, baseURL, false ) ).toMatch( DEPRECATION );
			} );
		}

		test( 'is not consulted when the post\'s stf_exclude meta already excludes it', async ( { requestUtils, baseURL } ) => {
			await setFilterOverrides( requestUtils, { scripts_to_footer_exclude_page: { set: false } } );
			// Control, same test: with the meta unset the hooked filter runs and logs.
			expect( await fetchPostAndLog( requestUtils, baseURL, false ) ).toMatch( DEPRECATION );

			await setExcludeMeta( requestUtils, baseline.postId, 1 );

			expect( await fetchPostAndLog( requestUtils, baseURL, true ) ).not.toMatch( DEPRECATION );
		} );
	} );
} );
