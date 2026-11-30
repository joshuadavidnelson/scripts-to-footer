/**
 * Responses that are not themed HTML pages: feeds, the REST index, the login
 * screen and the oEmbed view. None of them prints the fixture scripts, and
 * none may log a plugin diagnostic (the per-test debug-log check).
 */
import { test, expect } from '../../config/test';

/**
 * Internal dependencies
 */
import { ensureBaseline, resetSite } from '../../config/seed';
import type { Baseline } from '../../config/seed';
import { parsePlacement, visitorContext } from '../../config/scripts';

test.describe( 'Non-HTML endpoints', () => {
	let baseline: Baseline;

	test.beforeAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
		baseline = await ensureBaseline( requestUtils );
	} );

	const ENDPOINTS: Array< [ string, ( b: Baseline ) => string ] > = [
		[ 'the RSS feed', () => '/?feed=rss2' ],
		[ 'a search feed', () => '/?s=x&feed=rss2' ],
		[ 'the REST index', () => '/wp-json/' ],
		[ 'the login screen', () => '/wp-login.php' ],
		[ 'a post\'s oEmbed view', ( b ) => `${ b.postLink.replace( /\/?$/, '/' ) }embed/` ],
	];

	for ( const [ label, url ] of ENDPOINTS ) {
		test( `${ label } responds 200 and prints none of the fixture scripts`, async ( { baseURL } ) => {
			const visitor = await visitorContext( baseURL );
			try {
				const response = await visitor.get( url( baseline ) );
				expect( response.status() ).toBe( 200 );

				const body = await response.text();
				expect( body ).not.toMatch( /id=["']stf-test-[\w-]+-js["']/ );
				if ( /<\/head\s*>/i.test( body ) ) {
					const placement = parsePlacement( response.url(), response.status(), body );
					expect( [ ...placement.headIds, ...placement.bodyIds ].filter( ( id ) => id.startsWith( 'stf-test-' ) ) ).toEqual( [] );
				}
			} finally {
				await visitor.dispose();
			}
		} );
	}
} );
