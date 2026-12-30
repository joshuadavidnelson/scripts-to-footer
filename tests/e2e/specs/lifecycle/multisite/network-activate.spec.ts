/**
 * Activating the plugin for the whole network, and deactivating it again.
 */
import { test, expect } from '../../../config/test';

/**
 * Internal dependencies
 */
import { fetchPlacement } from '../../../config/front';
import { reseedNetwork, SITES } from '../../../config/network';
import { PLUGIN_FILE } from '../../../config/roles';
import { expectLeftInHead, expectMovedToFooter } from '../../../config/scripts';
import { ensureBaseline, resetSite } from '../../../config/seed';

test.describe( 'Network activation', () => {
	test.beforeAll( async ( { requestUtils } ) => {
		await ensureBaseline( requestUtils );
		await resetSite( requestUtils );
	} );

	test.afterAll( async () => {
		await reseedNetwork();
	} );

	test( 'covers every site, and undoing it keeps each site’s own activation', async ( { page, baseURL } ) => {
		const row = page.locator( `tr[data-plugin="${ PLUGIN_FILE }"]` );
		const notice = page.locator( '#message, .notice' );
		expectLeftInHead( await fetchPlacement( baseURL, SITES.third ) );

		await page.goto( '/wp-admin/network/plugins.php' );
		await row.locator( '.activate a' ).click();
		await expect( notice.filter( { hasText: 'Plugin activated.' } ) ).toBeVisible();
		await expect( page.getByText( /generated \d+ characters of unexpected output/ ) ).toHaveCount( 0 );
		for ( const path of Object.values( SITES ) ) {
			expectMovedToFooter( await fetchPlacement( baseURL, path ) );
		}

		await row.locator( '.deactivate a' ).click();
		await expect( notice.filter( { hasText: 'Plugin deactivated.' } ) ).toBeVisible();
		expectMovedToFooter( await fetchPlacement( baseURL, SITES.second ) );
		expectLeftInHead( await fetchPlacement( baseURL, SITES.third ) );
	} );
} );
