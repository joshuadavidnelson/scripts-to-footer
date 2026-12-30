/**
 * Uninstalling the plugin on a network removes its data from every site.
 *
 * !!! The plugin directory is the bind-mounted git checkout. The uninstall
 * must pass `--skip-delete`, or WP-CLI deletes the repository source. For the
 * same reason, never click Delete on the network Plugins screen.
 */
import { test, expect } from '../../../config/test';

/**
 * Internal dependencies
 */
import { reseedNetwork, SITES, wpOnSite } from '../../../config/network';
import type { Site } from '../../../config/network';
import { PLUGIN_SLUG } from '../../../config/roles';
import { expectCliSuccess, wpCli, wpCliOk } from '../../../config/wp-cli';

const SITE_NAMES = Object.keys( SITES ) as Site[];

/** Store plugin data on a site, whether or not the plugin is active there. */
const SEED = `
update_option( 'scripts-to-footer', array( 'stf_exclude_home' => 1 ) );
update_option( 'stf_version', '0.0.1' );
update_post_meta( get_page_by_path( 'stf-e2e-post', OBJECT, 'post' )->ID, 'stf_exclude', 1 );`;

/** Print what the plugin has stored on a site, as JSON. */
const READ = `
echo wp_json_encode( array(
	'options' => get_option( 'scripts-to-footer' ),
	'version' => get_option( 'stf_version' ),
	'meta'    => get_post_meta( get_page_by_path( 'stf-e2e-post', OBJECT, 'post' )->ID, 'stf_exclude', true ),
) );`;

test.describe( 'Network uninstall', () => {
	test.afterEach( async () => {
		await reseedNetwork();
	} );

	for ( const networkActive of [ false, true ] ) {
		test( `removes settings, version and exclude meta from every site when ${ networkActive ? 'network active' : 'active on some sites' }`, async ( { baseURL } ) => {
			if ( networkActive ) {
				await wpCliOk( [ 'plugin', 'activate', PLUGIN_SLUG, '--network' ] );
			}
			const stored = async ( site: Site ) => JSON.parse( await wpOnSite( baseURL, site, [ 'eval', READ ] ) );

			for ( const site of SITE_NAMES ) {
				await wpOnSite( baseURL, site, [ 'eval', SEED ] );
				expect( await stored( site ), `${ site } before` ).toEqual( {
					options: { stf_exclude_home: 1 },
					version: '0.0.1',
					meta: '1',
				} );
			}

			expectCliSuccess(
				await wpCli( [ 'plugin', 'uninstall', PLUGIN_SLUG, '--deactivate', '--skip-delete', '--user=admin' ] ),
				'plugin uninstall'
			);

			for ( const site of SITE_NAMES ) {
				expect( await stored( site ), `${ site } after` ).toEqual( { options: false, version: false, meta: '' } );
			}
		} );
	}
} );
