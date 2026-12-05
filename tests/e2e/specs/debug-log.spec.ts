/**
 * The per-test debug-log check in config/test.ts: which entries count as the
 * plugin's, and proof against the live site that it fails a test.
 */
import { test, expect } from '../config/test';

/**
 * Internal dependencies
 */
import { appendDebugLogLine, debugLogSize, logEntries, pluginDiagnostics, readDebugLogSince } from '../config/debug-log';

const PLUGIN_FILE = '/var/www/html/wp-content/plugins/scripts-to-footer/includes/class-scripts-to-footer.php';
const CORE_FILE = '/var/www/html/wp-includes/functions.php';
const at = ( entry: string, ts = '29-Nov-2026 10:00:00 UTC' ) => `[${ ts }] ${ entry }`;

/** A plugin notice that no real code path raises, so injecting it is unambiguous. */
const INJECTED = `PHP Notice:  stf-e2e injected notice in ${ PLUGIN_FILE } on line 1`;

test.describe( 'Debug log check: classification', () => {
	test( 'flags every PHP diagnostic level raised from the plugin\'s files', () => {
		const levels = [ 'Fatal error', 'Parse error', 'Warning', 'Notice', 'Deprecated', 'User Notice', 'User Deprecated' ];
		const log = levels.map( ( level ) => at( `PHP ${ level }:  boom in ${ PLUGIN_FILE } on line 7` ) ).join( '\n' );
		expect( pluginDiagnostics( log ) ).toHaveLength( levels.length );
	} );

	test( 'ignores core, theme, fixture and other-plugin diagnostics', () => {
		const log = [
			at( `PHP Deprecated:  old thing in ${ CORE_FILE } on line 6121` ),
			at( 'PHP Warning:  x in /var/www/html/wp-content/themes/twentytwentyone/functions.php on line 3' ),
			at( 'PHP Notice:  x in /var/www/html/wp-content/mu-plugins/stf-test-api.php on line 9' ),
			at( 'PHP Warning:  x in /var/www/html/wp-content/plugins/scripts-to-footer-extra/a.php on line 1' ),
		].join( '\n' );
		expect( pluginDiagnostics( log ) ).toEqual( [] );
	} );

	test( 'flags core notices about the plugin\'s hooks, functions and classes', () => {
		const log = [
			at( `PHP Deprecated:  Hook scripts_to_footer_exclude_page is <strong>deprecated</strong> since version 0.6.0! Use stf_{$post_type} instead. in ${ CORE_FILE } on line 6121` ),
			at( `PHP Deprecated:  Function stf_get_option is <strong>deprecated</strong> since version 0.8.0! in ${ CORE_FILE } on line 6031` ),
			at( `PHP Notice:  Function stf_register_type was called <strong>incorrectly</strong>. Reserved name. in ${ CORE_FILE } on line 6085` ),
			at( `PHP Deprecated:  Class STF_Public is <strong>deprecated</strong> since version 0.8.0! in ${ CORE_FILE } on line 6200` ),
			at( `PHP Deprecated:  Method ScriptsToFooter\\Plugin::run is <strong>deprecated</strong> since version 0.9.0! in ${ CORE_FILE } on line 6300` ),
		].join( '\n' );
		expect( pluginDiagnostics( log ) ).toHaveLength( 5 );
	} );

	test( 'ignores core notices about other code, even when they mention the plugin later on', () => {
		const log = [
			at( `PHP Notice:  Function _load_textdomain_just_in_time was called <strong>incorrectly</strong>. in ${ CORE_FILE } on line 6121` ),
			at( `PHP Deprecated:  Hook other_plugin_stf_thing is <strong>deprecated</strong> since version 1.0! in ${ CORE_FILE } on line 6121` ),
			at( `PHP Deprecated:  Function get_stuff is <strong>deprecated</strong>! Use stf_get_option() instead. in ${ CORE_FILE } on line 6031` ),
		].join( '\n' );
		expect( pluginDiagnostics( log ) ).toEqual( [] );
	} );

	test( 'ignores lines that name the plugin but are not PHP diagnostics', () => {
		expect( pluginDiagnostics( at( `Scripts-to-Footer debug: loaded ${ PLUGIN_FILE }` ) ) ).toEqual( [] );
	} );

	test( 'flags a fatal raised in core when its stack trace passes through the plugin', () => {
		const log = [
			at( `PHP Fatal error:  Uncaught TypeError: bad in ${ CORE_FILE }:12` ),
			'Stack trace:',
			`#0 ${ PLUGIN_FILE }(40): wp_thing()`,
			'#1 {main}',
			at( `PHP Notice:  unrelated in ${ CORE_FILE } on line 1` ),
		].join( '\n' );
		expect( logEntries( log ) ).toHaveLength( 2 );
		expect( pluginDiagnostics( log ) ).toEqual( [ expect.stringContaining( 'Uncaught TypeError' ) ] );
	} );

	test( 'skips entries matching an allowed pattern, and only those', () => {
		const log = [ at( `PHP Deprecated:  expected in ${ PLUGIN_FILE }` ), at( `PHP Warning:  surprise in ${ PLUGIN_FILE }` ) ].join( '\n' );
		expect( pluginDiagnostics( log, [ /expected/ ] ) ).toEqual( [ `PHP Warning:  surprise in ${ PLUGIN_FILE }` ] );
	} );
} );

test.describe( 'Debug log check: live site', () => {
	test( 'reads back what was logged after an offset', async ( { requestUtils } ) => {
		const offset = await debugLogSize( requestUtils );
		await appendDebugLogLine( requestUtils, 'stf-e2e marker line' );

		const since = await readDebugLogSince( requestUtils, offset );
		// Each REST request may add core notices around the marker, so look for it rather than for an exact log.
		expect( logEntries( since ) ).toContain( 'stf-e2e marker line' );
		expect( await debugLogSize( requestUtils ) ).toBeGreaterThan( offset );
	} );

	// Proof the automatic check works end to end: the test body passes, and
	// the fixture's teardown must fail it because of the injected notice.
	// `test.fail()` turns that expected failure into a pass, and would itself
	// fail if the check ever stopped catching it.
	test( 'fails a test whose run logged a plugin notice', async ( { requestUtils } ) => {
		test.fail();
		await appendDebugLogLine( requestUtils, INJECTED );
	} );

	test.describe( 'with the notice allowed', () => {
		test.use( { allowedPluginDiagnostics: [ /stf-e2e injected notice/ ] } );

		test( 'passes a test that allows exactly that notice', async ( { requestUtils } ) => {
			await appendDebugLogLine( requestUtils, INJECTED );
		} );
	} );
} );
