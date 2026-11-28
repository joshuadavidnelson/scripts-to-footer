import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { captureOutput, recordingRunner } from './lib/fakes.ts';
import { HEAD_SUMMARY, baseSourcePaths, generateBase, generateHead, main, phpmetricsArgs } from './metrics-summary.ts';
import type { Deps } from './metrics-summary.ts';

const deps = ( over: Partial<Deps> = {} ): Deps & { output: ReturnType<typeof captureOutput> } => ( {
	run: recordingRunner(),
	exists: () => true,
	size: () => 10,
	...over,
	output: captureOutput(),
} );

describe( 'baseSourcePaths', () => {
	test( 'keeps only the sources that exist in the base checkout', () => {
		const present = new Set( [ '.base/uninstall.php', '.base/includes' ] );
		assert.deepEqual( baseSourcePaths( ( p ) => present.has( p ) ), [ '.base/uninstall.php', '.base/includes' ] );
	} );

	test( 'returns nothing for an empty checkout', () => {
		assert.deepEqual( baseSourcePaths( () => false ), [] );
	} );
} );

describe( 'phpmetricsArgs', () => {
	test( 'joins the paths with commas and silences deprecations', () => {
		const args = phpmetricsArgs( [ '.base/a.php', '.base/includes' ] );
		assert.deepEqual( args.slice( 0, 2 ), [ '-d', 'error_reporting=E_ALL & ~E_DEPRECATED' ] );
		assert.equal( args.at( -1 ), '.base/a.php,.base/includes' );
		assert.ok( args.includes( '--report-summary-json=reports/base-summary.json' ) );
	} );
} );

describe( 'generateHead', () => {
	test( 'runs the composer script and accepts a non-empty summary', () => {
		const d = deps();
		assert.equal( generateHead( d ), 0 );
		assert.deepEqual( ( d.run as ReturnType<typeof recordingRunner> ).calls, [ { command: 'composer', args: [ 'run', 'phpmetrics-summary' ] } ] );
	} );

	test( 'fails with an annotation when the summary is empty or missing', () => {
		const d = deps( { size: ( p ) => ( p === HEAD_SUMMARY ? 0 : 1 ) } );
		assert.equal( generateHead( d ), 1 );
		assert.deepEqual( d.output.stderr, [ '::error::PHPMetrics produced no summary for this branch.' ] );
	} );

	test( 'passes composer’s own exit status through', () => {
		assert.equal( generateHead( deps( { run: recordingRunner( () => ( { status: 3 } ) ) } ) ), 3 );
		assert.equal( generateHead( deps( { run: recordingRunner( () => ( { status: null } ) ) } ) ), 1 );
	} );
} );

describe( 'generateBase', () => {
	test( 'measures the base sources that exist', () => {
		const d = deps( { exists: ( p ) => p === '.base/includes' } );
		assert.equal( generateBase( d ), 0 );
		const [ call ] = ( d.run as ReturnType<typeof recordingRunner> ).calls;
		assert.equal( call?.command, 'php' );
		assert.equal( call?.args.at( -1 ), '.base/includes' );
	} );

	test( 'skips with a notice when the base has no plugin sources', () => {
		const d = deps( { exists: () => false } );
		assert.equal( generateBase( d ), 0 );
		assert.equal( ( d.run as ReturnType<typeof recordingRunner> ).calls.length, 0 );
		assert.match( d.output.stdout[ 0 ] ?? '', /^::notice::The base branch has no plugin sources/ );
	} );

	test( 'passes phpmetrics’ exit status through', () => {
		assert.equal( generateBase( deps( { run: recordingRunner( () => ( { status: 2 } ) ) } ) ), 2 );
		assert.equal( generateBase( deps( { run: recordingRunner( () => ( { status: null } ) ) } ) ), 1 );
	} );
} );

describe( 'main', () => {
	test( 'dispatches head and base', () => {
		const head = deps();
		assert.equal( main( [ 'head' ], head ), 0 );
		assert.equal( ( head.run as ReturnType<typeof recordingRunner> ).calls[ 0 ]?.command, 'composer' );
		const base = deps();
		assert.equal( main( [ 'base' ], base ), 0 );
		assert.equal( ( base.run as ReturnType<typeof recordingRunner> ).calls[ 0 ]?.command, 'php' );
	} );

	test( 'prints usage for anything else', () => {
		const d = deps();
		assert.equal( main( [], d ), 1 );
		assert.match( d.output.stderr[ 0 ] ?? '', /Usage/ );
	} );
} );
