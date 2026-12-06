/**
 * The suite's `test`: WordPress's e2e `test`, plus an automatic per-test
 * check of the debug log.
 *
 * Every test fails if, while it ran (its beforeEach/afterEach hooks
 * included), the plugin's own files logged a PHP fatal error, warning,
 * notice or deprecation, or core logged one about a plugin hook, function or
 * class (see `pluginDiagnostics()` in debug-log.ts). Other core, theme and
 * plugin entries are ignored.
 *
 * A test that expects one of the plugin's notices lists it explicitly:
 *
 *   test.use( { allowedPluginDiagnostics: [ /expected notice/ ] } );
 *
 * Specs import `test` and `expect` from here, not from
 * `@wordpress/e2e-test-utils-playwright`.
 */
import { test as base, expect } from '@wordpress/e2e-test-utils-playwright';

/**
 * Internal dependencies
 */
import { debugLogSize, pluginDiagnostics, readDebugLogSince } from './debug-log';

export interface DebugLogFixtures {
	/** Plugin diagnostics this test expects; matching entries don't fail it. */
	allowedPluginDiagnostics: RegExp[];
	/** The automatic debug-log check (no value; it runs around every test). */
	pluginDebugLogCheck: void;
}

export const test = base.extend< DebugLogFixtures >( {
	allowedPluginDiagnostics: [ [], { option: true } ],

	pluginDebugLogCheck: [
		async ( { requestUtils, allowedPluginDiagnostics }, use, testInfo ) => {
			const offset = await debugLogSize( requestUtils );

			await use();

			const found = pluginDiagnostics( await readDebugLogSince( requestUtils, offset ), allowedPluginDiagnostics );
			if ( found.length > 0 ) {
				await testInfo.attach( 'plugin-diagnostics.log', { body: found.join( '\n' ), contentType: 'text/plain' } );
			}
			expect( found, 'PHP diagnostics from or about the plugin logged during this test' ).toEqual( [] );
		},
		{ auto: true },
	],
} );

export { expect };
