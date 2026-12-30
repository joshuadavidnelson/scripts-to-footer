/**
 * With no callbacks and default options, no view logs a PHP diagnostic from
 * or about the plugin. The per-test debug-log check (config/test.ts) is what
 * fails these tests; each also asserts it directly, per view.
 */
import { test, expect } from '../../config/test';

/**
 * Internal dependencies
 */
import { fetchPlacement } from '../../config/front';
import { ensureBaseline, resetSite } from '../../config/seed';
import type { Baseline } from '../../config/seed';
import { debugLogSize, pluginDiagnostics, readDebugLogSince } from '../../config/debug-log';

test.describe( 'No plugin notices by default', () => {
	let baseline: Baseline;

	test.beforeAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
		baseline = await ensureBaseline( requestUtils );
	} );

	test( 'every view and single logs nothing from or about the plugin', async ( { requestUtils, baseURL } ) => {
		const targets: Array< [ string, string, number ] > = [
			...Object.entries( baseline.urls ).map( ( [ name, url ] ): [ string, string, number ] => [ name, url, name === 'notFound' ? 404 : 200 ] ),
			[ 'post', baseline.postLink, 200 ],
			[ 'page', baseline.pageLink, 200 ],
			[ 'cpt single', baseline.itemLink, 200 ],
		];

		for ( const [ name, url, status ] of targets ) {
			await test.step( name, async () => {
				const offset = await debugLogSize( requestUtils );
				await fetchPlacement( baseURL, url, status );
				expect( pluginDiagnostics( await readDebugLogSince( requestUtils, offset ) ), name ).toEqual( [] );
			} );
		}
	} );
} );
