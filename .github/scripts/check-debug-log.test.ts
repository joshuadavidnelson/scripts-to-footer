import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { DEFAULT_PLUGIN_PATH, LIST_LIMITS, main, reportFindings, scanDebugLog } from './check-debug-log.ts';
import { captureOutput, memoryReader } from './lib/fakes.ts';

const P = '/var/www/html/wp-content/plugins/scripts-to-footer/includes/a.php';
const CORE = '/var/www/html/wp-includes/b.php';
const line = ( msg: string, ts = '28-Nov-2026 10:00:00 UTC' ) => `[${ ts }] ${ msg }`;

describe( 'scanDebugLog', () => {
	test( 'splits plugin and other diagnostics and strips the timestamp', () => {
		const log = [
			line( `PHP Warning:  Undefined variable $x in ${ P } on line 3` ),
			line( `PHP Deprecated:  old thing in ${ CORE } on line 9` ),
			line( `PHP Notice:  hmm in ${ CORE } on line 1` ),
			'unrelated line',
		].join( '\n' );
		const found = scanDebugLog( log );
		assert.deepEqual( found.plugin, [ `PHP Warning:  Undefined variable $x in ${ P } on line 3` ] );
		assert.deepEqual( found.other, [ `PHP Deprecated:  old thing in ${ CORE } on line 9`, `PHP Notice:  hmm in ${ CORE } on line 1` ] );
		assert.deepEqual( found.fatal, [] );
	} );

	test( 'de-duplicates lines that differ only by timestamp', () => {
		const log = [ line( `PHP Warning:  w in ${ P }`, 'a' ), line( `PHP Warning:  w in ${ P }`, 'b' ) ].join( '\n' );
		assert.equal( scanDebugLog( log ).plugin.length, 1 );
	} );

	test( 'collects fatal errors', () => {
		const found = scanDebugLog( line( `PHP Fatal error:  Uncaught Error in ${ P }` ) );
		assert.equal( found.fatal.length, 1 );
		assert.deepEqual( found.plugin, [] );
	} );

	test( 'honours a custom plugin path', () => {
		assert.equal( scanDebugLog( line( 'PHP Warning:  x in /srv/other-plugin/a.php' ), '/srv/other-plugin/' ).plugin.length, 1 );
	} );

	test( 'finds nothing in a clean log', () => {
		assert.deepEqual( scanDebugLog( 'nothing to see\n' ), { plugin: [], other: [], fatal: [] } );
	} );
} );

describe( 'reportFindings', () => {
	test( 'annotates plugin and other diagnostics as warnings and passes', () => {
		const output = captureOutput();
		const ok = reportFindings( { plugin: [ 'p1' ], other: [ 'o1' ], fatal: [] }, 'WP 6.8 / PHP 8.3', output );
		assert.equal( ok, true );
		assert.deepEqual( output.stdout, [
			'::warning title=Plugin PHP diagnostics::WP 6.8 / PHP 8.3: scripts-to-footer logged PHP diagnostics; see the debug.log artifact.',
			'p1',
			'::warning title=Other PHP diagnostics::WP 6.8 / PHP 8.3: core, theme or fixture code logged PHP diagnostics; see the debug.log artifact.',
			'o1',
		] );
	} );

	test( 'fails on a fatal error', () => {
		const output = captureOutput();
		assert.equal( reportFindings( { plugin: [], other: [], fatal: [ 'f1' ] }, '', output ), false );
		assert.deepEqual( output.stdout, [ '::error title=PHP fatal::A PHP fatal error was logged during the run.', 'f1' ] );
	} );

	test( 'caps each listing', () => {
		const many = ( n: number ) => Array.from( { length: n }, ( _, i ) => `l${ i }` );
		const output = captureOutput();
		reportFindings( { plugin: many( 100 ), other: many( 100 ), fatal: many( 100 ) }, '', output );
		assert.equal( output.stdout.length, 3 + LIST_LIMITS.plugin + LIST_LIMITS.other + LIST_LIMITS.fatal );
	} );

	test( 'prints nothing for a clean log', () => {
		const output = captureOutput();
		assert.equal( reportFindings( { plugin: [], other: [], fatal: [] }, '', output ), true );
		assert.deepEqual( output.stdout, [] );
	} );
} );

describe( 'main', () => {
	test( 'passes quietly when the log is empty or missing', () => {
		for ( const files of [ { 'artifacts/debug.log': '' }, {} ] as Array<Record<string, string>> ) {
			const output = captureOutput();
			assert.equal( main( { env: {}, reader: memoryReader( files ), output } ), 0 );
			assert.deepEqual( output.stdout, [ 'debug.log is empty: nothing was logged.' ] );
		}
	} );

	test( 'fails on a fatal error in the named log', () => {
		const reader = memoryReader( { 'my.log': line( 'PHP Fatal error:  boom' ) } );
		assert.equal( main( { env: { DEBUG_LOG: 'my.log' }, reader, output: captureOutput() } ), 1 );
	} );

	test( 'passes with warnings only, using the default plugin path', () => {
		const reader = memoryReader( { 'artifacts/debug.log': line( `PHP Warning:  x in ${ P }` ) } );
		const output = captureOutput();
		assert.equal( main( { env: { LEG: 'leg' }, reader, output } ), 0 );
		assert.ok( P.includes( DEFAULT_PLUGIN_PATH ) );
		assert.match( output.stdout[ 0 ] ?? '', /^::warning title=Plugin PHP diagnostics::leg: / );
	} );
} );
