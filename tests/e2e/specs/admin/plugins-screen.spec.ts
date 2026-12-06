/**
 * The plugin's row on the Plugins screen: its Settings action link, and the
 * Support / Documentation / Donate row meta links shown to users who can
 * install plugins.
 */
import { test, expect } from '../../config/test';
import type { Page } from '@playwright/test';

/**
 * Internal dependencies
 */
import { PLUGIN_FILE, storageStatePath } from '../../config/roles';

/** The settings page, as the Settings action link points to it. */
const SETTINGS_HREF = 'options-general.php?page=scripts-to-footer';

/** The row meta links, exactly as the plugin prints them. */
const ROW_META = [
	{ text: 'Support', href: 'http://wordpress.org/support/plugin/scripts-to-footerphp', target: null },
	{ text: 'Documentation', href: 'https://github.com/joshuadavidnelson/scripts-to-footer/wiki', target: '_blank' },
	{ text: 'Donate', href: 'http://joshuadnelson.com/donate', target: null },
];

/**
 * Open the Plugins screen and return the plugin's row.
 *
 * @param page Admin page.
 */
async function pluginRow( page: Page ) {
	await page.goto( '/wp-admin/plugins.php' );
	const row = page.locator( `tr[data-plugin="${ PLUGIN_FILE }"]` );
	await expect( row ).toHaveCount( 1 );
	return row;
}

test.describe( 'Plugins screen', () => {
	test( 'an administrator sees Settings first, then the row meta links', async ( { page } ) => {
		const row = await pluginRow( page );

		const first = row.locator( '.row-actions a' ).first();
		await expect( first ).toHaveText( 'Settings' );
		expect( await first.getAttribute( 'href' ) ).toMatch( new RegExp( `${ SETTINGS_HREF.replace( /[?.]/g, '\\$&' ) }$` ) );

		for ( const link of ROW_META ) {
			const anchor = row.locator( '.plugin-version-author-uri a', { hasText: link.text } );
			await expect( anchor, link.text ).toHaveCount( 1 );
			expect( await anchor.getAttribute( 'href' ), link.text ).toBe( link.href );
			expect( await anchor.getAttribute( 'target' ), link.text ).toBe( link.target );
		}
	} );

	test.describe( 'as a user who can activate but not install plugins', () => {
		test.use( { storageState: storageStatePath( 'plugin_manager' ) } );

		test( 'sees the Settings link but no row meta links', async ( { page } ) => {
			const row = await pluginRow( page );

			await expect( row.locator( '.row-actions a' ).first() ).toHaveText( 'Settings' );
			for ( const link of ROW_META ) {
				await expect( row.locator( '.plugin-version-author-uri a', { hasText: link.text } ), link.text ).toHaveCount( 0 );
			}
		} );
	} );
} );
