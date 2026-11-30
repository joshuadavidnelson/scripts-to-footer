/**
 * The upgrade check: on an admin page load (never on the front end) the
 * plugin records its version in `stf_version`, and the version it replaced
 * in `stf_previous_version`.
 *
 * It runs on `is_admin()` requests only, which WP-CLI and REST are not, so
 * the admin loads here go through the browser.
 */
import { test, expect } from '../../config/test';

/**
 * Internal dependencies
 */
import { getPluginState } from '../../config/plugin-state';
import { PLUGIN_FILE } from '../../config/roles';
import { wpCli, wpCliOk } from '../../config/wp-cli';
import { visitorContext } from '../../config/scripts';

test.describe( 'Upgrade check', () => {
	let currentVersion = '';

	test.beforeAll( async () => {
		currentVersion = ( await wpCliOk( [ 'plugin', 'get', PLUGIN_FILE.split( '/' )[ 0 ], '--field=version' ] ) ).trim();
		expect( currentVersion ).toMatch( /^\d+\.\d+/ );
	} );

	test.afterEach( async () => {
		// Leave the site as an up-to-date install.
		await wpCliOk( [ 'option', 'update', 'stf_version', currentVersion ] );
		await wpCli( [ 'option', 'delete', 'stf_previous_version' ] );
	} );

	test( 'an admin load after an upgrade records both versions; a front-end load does not', async ( { page, requestUtils, baseURL } ) => {
		await wpCliOk( [ 'option', 'update', 'stf_version', '0.0.1' ] );
		await wpCli( [ 'option', 'delete', 'stf_previous_version' ] );

		const visitor = await visitorContext( baseURL );
		try {
			expect( ( await visitor.get( '/' ) ).status() ).toBe( 200 );
		} finally {
			await visitor.dispose();
		}
		let state = await getPluginState( requestUtils );
		expect( state.stf_version ).toBe( '0.0.1' );
		expect( state.stf_previous_version ).toBeNull();

		await page.goto( '/wp-admin/' );

		state = await getPluginState( requestUtils );
		expect( state.stf_version ).toBe( currentVersion );
		expect( state.stf_previous_version ).toBe( '0.0.1' );
	} );

	test( 'an admin load on a site with no stored version records it, and no previous version', async ( { page, requestUtils } ) => {
		await wpCli( [ 'option', 'delete', 'stf_version' ] );
		await wpCli( [ 'option', 'delete', 'stf_previous_version' ] );

		await page.goto( '/wp-admin/' );

		const state = await getPluginState( requestUtils );
		expect( state.stf_version ).toBe( currentVersion );
		expect( state.stf_previous_version ).toBeNull();
	} );
} );
