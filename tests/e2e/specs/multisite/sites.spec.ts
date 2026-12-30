/**
 * The plugin on a network where some sites use it and others don't.
 */
import { test, expect } from '../../config/test';
import type { Page } from '@playwright/test';

/**
 * Internal dependencies
 */
import { fetchPlacement } from '../../config/front';
import { networkPostUrl, SITE_ADMIN, SITES, wpOnSite } from '../../config/network';
import { PLUGIN_FILE } from '../../config/roles';
import { expectLeftInHead, expectMovedToFooter } from '../../config/scripts';
import { ensureBaseline, resetSite } from '../../config/seed';

const ROW_META = [ 'Support', 'Documentation', 'Donate' ];

/**
 * The plugin's row on a Plugins screen.
 *
 * @param page Admin page.
 * @param url  URL of the screen.
 */
async function pluginRow( page: Page, url: string ) {
	await page.goto( url );
	const row = page.locator( `tr[data-plugin="${ PLUGIN_FILE }"]` );
	await expect( row ).toHaveCount( 1 );
	return row;
}

test.describe( 'Sites on a network', () => {
	test.beforeAll( async ( { requestUtils } ) => {
		await ensureBaseline( requestUtils );
		await resetSite( requestUtils );
	} );

	test( 'scripts move on a sub-site where the plugin is active', async ( { baseURL } ) => {
		expectMovedToFooter( await fetchPlacement( baseURL, SITES.second ) );
		expectMovedToFooter( await fetchPlacement( baseURL, networkPostUrl( 'second' ) ) );
	} );

	test( 'scripts stay in the head on a sub-site where it is inactive', async ( { baseURL } ) => {
		expectLeftInHead( await fetchPlacement( baseURL, SITES.third ) );
		expectLeftInHead( await fetchPlacement( baseURL, networkPostUrl( 'third' ) ) );
	} );

	test( 'the network Plugins screen shows the row meta links but no Settings link', async ( { page } ) => {
		const row = await pluginRow( page, '/wp-admin/network/plugins.php' );

		for ( const text of ROW_META ) {
			await expect( row.locator( '.plugin-version-author-uri a', { hasText: text } ), text ).toHaveCount( 1 );
		}
		// Settings are per site, so there is no network page to link to.
		await expect( row.locator( '.row-actions a', { hasText: 'Settings' } ) ).toHaveCount( 0 );
	} );

	test.describe( 'as a site administrator who is not a super admin', () => {
		test.use( { storageState: { cookies: [], origins: [] } } );

		test.beforeEach( async ( { page } ) => {
			await page.goto( `${ SITES.second }wp-login.php` );
			await page.locator( '#user_login' ).fill( SITE_ADMIN.username );
			await page.locator( '#user_pass' ).fill( SITE_ADMIN.password );
			await page.locator( '#wp-submit' ).click();
			await expect( page.locator( '#wpadminbar' ) ).toBeVisible();
		} );

		test.afterEach( async ( { baseURL } ) => {
			await wpOnSite( baseURL, 'second', [ 'eval', "delete_option( 'scripts-to-footer' );" ] );
		} );

		test( 'settings saved on a sub-site apply to that site only', async ( { page, baseURL } ) => {
			await page.goto( `${ SITES.second }wp-admin/options-general.php?page=scripts-to-footer` );
			const box = page.locator( 'input[name="scripts-to-footer[stf_exclude_home]"]' );
			await box.check();
			await page.getByRole( 'button', { name: 'Save Changes' } ).click();
			await expect( page.locator( '#setting-error-settings_updated' ) ).toBeVisible();
			await expect( box ).toBeChecked();

			expectLeftInHead( await fetchPlacement( baseURL, SITES.second ) );
			expectMovedToFooter( await fetchPlacement( baseURL, networkPostUrl( 'second' ) ) );
			expectMovedToFooter( await fetchPlacement( baseURL, SITES.main ) );
		} );

		test( "the Plugins screen links to that site's settings, without the row meta links", async ( { page } ) => {
			const row = await pluginRow( page, `${ SITES.second }wp-admin/plugins.php` );
			for ( const text of ROW_META ) {
				await expect( row.locator( '.plugin-version-author-uri a', { hasText: text } ), text ).toHaveCount( 0 );
			}

			await row.locator( '.row-actions a', { hasText: 'Settings' } ).click();
			await expect( page.getByRole( 'heading', { name: 'Scripts to Footer Settings' } ) ).toBeVisible();
			expect( new URL( page.url() ).pathname ).toBe( `${ SITES.second }wp-admin/options-general.php` );
		} );
	} );
} );
