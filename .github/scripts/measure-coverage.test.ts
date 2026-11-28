import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { captureOutput, recordingRunner } from './lib/fakes.ts';
import type { RunResult } from './lib/io.ts';
import { CLOVER_SCRIPT, hasCloverScript, main, parseArgs } from './measure-coverage.ts';
import type { Files } from './measure-coverage.ts';

const SCRIPT_LIST = `scripts:\n  phpunit               Runs the phpunit script\n  ${ CLOVER_SCRIPT }  Runs the ${ CLOVER_SCRIPT } script\n`;

/** A Files fake over a set of non-empty paths that records copies. */
function fakeFiles( present: readonly string[] ): Files & { copies: Array<[ string, string ]> } {
	const copies: Array<[ string, string ]> = [];
	return { copies, hasContent: ( file ) => present.includes( file ), copy: ( from, to ) => void copies.push( [ from, to ] ) };
}

/** A runner where `run-script --list` prints `list` and the commands in `failing` exit 1. */
function composerRunner( list: string, failing: readonly string[] = [] ) {
	return recordingRunner( ( _command, args ): Partial<RunResult> => {
		if ( args.includes( '--list' ) ) {
			return { stdout: list };
		}
		return failing.some( ( name ) => args.includes( name ) ) ? { status: 1 } : {};
	} );
}

describe( 'parseArgs', () => {
	test( 'defaults to this branch', () => {
		assert.deepEqual( parseArgs( [] ), { dir: '.', base: false } );
	} );

	test( 'reads --base with a directory', () => {
		assert.deepEqual( parseArgs( [ '--base', '.base' ] ), { dir: '.base', base: true } );
	} );

	test( 'rejects anything else', () => {
		assert.match( String( parseArgs( [ '--base' ] ) ), /^Usage:/ );
		assert.match( String( parseArgs( [ '--other', 'x' ] ) ), /^Usage:/ );
		assert.match( String( parseArgs( [ '--base', '' ] ) ), /^Usage:/ );
	} );
} );

describe( 'hasCloverScript', () => {
	test( 'lists the scripts in the given project', () => {
		const run = composerRunner( SCRIPT_LIST );
		assert.equal( hasCloverScript( '.base', run ), true );
		assert.deepEqual( run.calls, [ { command: 'composer', args: [ '--working-dir=.base', 'run-script', '--list', '--no-interaction' ] } ] );
	} );

	test( 'is false when the script is missing or only a prefix matches', () => {
		assert.equal( hasCloverScript( '.', composerRunner( 'scripts:\n  phpunit  Runs phpunit\n' ) ), false );
		assert.equal( hasCloverScript( '.', composerRunner( `  ${ CLOVER_SCRIPT }-html  Runs it\n` ) ), false );
	} );

	test( 'is false when Composer fails', () => {
		assert.equal( hasCloverScript( '.', recordingRunner( () => ( { status: 1, stdout: SCRIPT_LIST } ) ) ), false );
	} );
} );

describe( 'main for this branch', () => {
	test( 'runs the clover script and copies the report', () => {
		const run = composerRunner( SCRIPT_LIST );
		const files = fakeFiles( [ 'coverage/php-clover.xml' ] );
		const output = captureOutput();

		assert.equal( main( { argv: [], env: {}, run, files, output } ), 0 );
		assert.deepEqual( run.calls, [ { command: 'composer', args: [ '--working-dir=.', CLOVER_SCRIPT ] } ] );
		assert.deepEqual( files.copies, [ [ 'coverage/php-clover.xml', 'reports/coverage/php-clover.xml' ] ] );
		assert.deepEqual( output.stderr, [] );
	} );

	test( 'writes into REPORT_DIR when set', () => {
		const files = fakeFiles( [ 'coverage/php-clover.xml' ] );
		main( { argv: [], env: { REPORT_DIR: 'out' }, run: composerRunner( SCRIPT_LIST ), files, output: captureOutput() } );
		assert.deepEqual( files.copies, [ [ 'coverage/php-clover.xml', 'out/php-clover.xml' ] ] );
	} );

	test( 'fails when the suite fails', () => {
		const output = captureOutput();
		const files = fakeFiles( [ 'coverage/php-clover.xml' ] );
		assert.equal( main( { argv: [], env: {}, run: composerRunner( SCRIPT_LIST, [ CLOVER_SCRIPT ] ), files, output } ), 1 );
		assert.deepEqual( output.stderr, [ '::error::The unit suite failed for this branch.' ] );
		assert.deepEqual( files.copies, [] );
	} );

	test( 'fails when no report was written', () => {
		const output = captureOutput();
		assert.equal( main( { argv: [], env: {}, run: composerRunner( SCRIPT_LIST ), files: fakeFiles( [] ), output } ), 1 );
		assert.deepEqual( output.stderr, [ '::error::PHPUnit wrote no clover report for this branch (coverage/php-clover.xml).' ] );
	} );

	test( 'fails on bad arguments without running anything', () => {
		const run = composerRunner( SCRIPT_LIST );
		const output = captureOutput();
		assert.equal( main( { argv: [ '--nope' ], env: {}, run, files: fakeFiles( [] ), output } ), 1 );
		assert.deepEqual( run.calls, [] );
		assert.match( output.stderr[ 0 ] ?? '', /^::error::Usage:/ );
	} );
} );

describe( 'main for the base branch', () => {
	const argv = [ '--base', '.base' ];

	test( 'installs, measures and copies the base report', () => {
		const run = composerRunner( SCRIPT_LIST );
		const files = fakeFiles( [ '.base/coverage/php-clover.xml' ] );

		assert.equal( main( { argv, env: {}, run, files, output: captureOutput() } ), 0 );
		assert.deepEqual(
			run.calls.map( ( call ) => call.args ),
			[
				[ '--working-dir=.base', 'run-script', '--list', '--no-interaction' ],
				[ '--working-dir=.base', 'install', '--no-interaction', '--no-progress', '--prefer-dist' ],
				[ '--working-dir=.base', CLOVER_SCRIPT ],
			]
		);
		assert.deepEqual( files.copies, [ [ '.base/coverage/php-clover.xml', 'reports/coverage/php-base-clover.xml' ] ] );
	} );

	test( 'skips with a notice when the base has no clover script', () => {
		const run = composerRunner( 'scripts:\n  phpcs  Runs phpcs\n' );
		const files = fakeFiles( [] );
		const output = captureOutput();

		assert.equal( main( { argv, env: {}, run, files, output } ), 0 );
		assert.equal( run.calls.length, 1 );
		assert.deepEqual( files.copies, [] );
		assert.deepEqual( output.stdout, [ `::notice::The base branch has no ${ CLOVER_SCRIPT } script; the report will omit the coverage comparison.` ] );
	} );

	test( 'fails when composer install fails', () => {
		const output = captureOutput();
		const code = main( { argv, env: {}, run: composerRunner( SCRIPT_LIST, [ 'install' ] ), files: fakeFiles( [] ), output } );
		assert.equal( code, 1 );
		assert.deepEqual( output.stderr, [ '::error::composer install failed for the base branch.' ] );
	} );

	test( 'fails when the base suite fails', () => {
		const output = captureOutput();
		const code = main( { argv, env: {}, run: composerRunner( SCRIPT_LIST, [ CLOVER_SCRIPT ] ), files: fakeFiles( [] ), output } );
		assert.equal( code, 1 );
		assert.deepEqual( output.stderr, [ '::error::The unit suite failed for the base branch.' ] );
	} );
} );
