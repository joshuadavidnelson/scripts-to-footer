/**
 * The plugin activated for the whole network. The other multisite specs run
 * with it activated site by site.
 */
import { test, expect } from '../../../config/test';

/**
 * Internal dependencies
 */
import { fetchPlacement } from '../../../config/front';
import { openMetaBoxes, saveWithMetaBoxes, excludeCheckbox } from '../../../config/editor';
import { networkPostUrl, reseedNetwork, SITES, wpOnSite } from '../../../config/network';
import { PLUGIN_FILE, PLUGIN_SLUG, THEME_SLUG } from '../../../config/roles';
import { expectLeftInHead, expectMovedToFooter } from '../../../config/scripts';
import { ensureBaseline, resetSite } from '../../../config/seed';
import { wpCliOk } from '../../../config/wp-cli';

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

	test.describe( 'while network active', () => {
		test.beforeAll( async () => {
			await wpCliOk( [ 'plugin', 'activate', PLUGIN_SLUG, '--network' ] );
		} );

		test( 'each site keeps its own settings', async ( { page, baseURL } ) => {
			await page.goto( `${ SITES.third }wp-admin/options-general.php?page=scripts-to-footer` );
			await page.locator( 'input[name="scripts-to-footer[stf_exclude_home]"]' ).check();
			await page.getByRole( 'button', { name: 'Save Changes' } ).click();
			await expect( page.locator( '#setting-error-settings_updated' ) ).toBeVisible();

			expectLeftInHead( await fetchPlacement( baseURL, SITES.third ) );
			expectMovedToFooter( await fetchPlacement( baseURL, networkPostUrl( 'third' ) ) );
			expectMovedToFooter( await fetchPlacement( baseURL, SITES.second ) );
			expectMovedToFooter( await fetchPlacement( baseURL, SITES.main ) );
		} );

		test( 'the meta box turns the plugin off for one post on one site', async ( { page, editor, baseURL } ) => {
			const id = await wpOnSite( baseURL, 'third', [ 'post', 'list', '--name=stf-e2e-post', '--field=ID' ] );
			await page.goto( `${ SITES.third }wp-admin/post.php?post=${ id }&action=edit` );
			await editor.setPreferences( 'core/edit-post', { welcomeGuide: false, fullscreenMode: false } );
			await openMetaBoxes( page );
			await excludeCheckbox( page ).check();
			await saveWithMetaBoxes( page );

			expectLeftInHead( await fetchPlacement( baseURL, networkPostUrl( 'third' ) ) );
			expectMovedToFooter( await fetchPlacement( baseURL, networkPostUrl( 'second' ) ) );
			expectMovedToFooter( await fetchPlacement( baseURL, networkPostUrl( 'main' ) ) );
		} );

		test( 'a site added later is covered from the start', async ( { baseURL } ) => {
			const id = await wpCliOk( [ 'site', 'create', '--slug=added-later', '--porcelain' ] );
			try {
				await wpCliOk( [ 'theme', 'activate', THEME_SLUG, `--url=${ new URL( '/added-later/', baseURL ).href }` ] );
				expectMovedToFooter( await fetchPlacement( baseURL, '/added-later/' ) );
			} finally {
				await wpCliOk( [ 'site', 'delete', id, '--yes' ] );
			}
		} );
	} );
} );
