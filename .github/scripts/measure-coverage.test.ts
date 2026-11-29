import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CLOVER_SCRIPT, listsCloverScript, measure } from './measure-coverage.ts';
import type { Steps } from './measure-coverage.ts';

const LIST = `scripts:\n  phpunit               Runs the phpunit script\n  ${ CLOVER_SCRIPT }  Runs the ${ CLOVER_SCRIPT } script\n`;

/** Steps over a script list and a set of present files, recording Composer calls and copies. */
function fakeSteps( { list = LIST, present = [] as string[], failing = [] as string[] } = {} ) {
	const composerCalls: string[][] = [];
	const copies: Array<[ string, string ]> = [];
	const steps: Steps = {
		composer: ( args ) => {
			composerCalls.push( [ ...args ] );
			return ! failing.includes( args[ 0 ] ?? '' );
		},
		listScripts: () => list,
		hasContent: ( file ) => present.includes( file ),
		copy: ( from, to ) => void copies.push( [ from, to ] ),
	};
	return { steps, composerCalls, copies };
}

describe( 'listsCloverScript', () => {
	test( 'finds the script by its exact name only', () => {
		assert.equal( listsCloverScript( LIST ), true );
		assert.equal( listsCloverScript( 'scripts:\n  phpunit  Runs phpunit\n' ), false );
		assert.equal( listsCloverScript( `  ${ CLOVER_SCRIPT }-html  Runs it\n` ), false );
	} );
} );

describe( 'measure this branch', () => {
	test( 'runs the clover script and copies the report', () => {
		const { steps, composerCalls, copies } = fakeSteps( { present: [ 'coverage/php-clover.xml' ] } );
		assert.deepEqual( measure( '.', false, steps ), { status: 'copied', to: 'reports/coverage/php-clover.xml' } );
		assert.deepEqual( composerCalls, [ [ CLOVER_SCRIPT ] ] );
		assert.deepEqual( copies, [ [ 'coverage/php-clover.xml', 'reports/coverage/php-clover.xml' ] ] );
	} );

	test( 'fails when no report was written', () => {
		const { steps, copies } = fakeSteps();
		assert.equal( measure( '.', false, steps ).status, 'failed' );
		assert.deepEqual( copies, [] );
	} );
} );

describe( 'measure the base branch', () => {
	test( 'installs, measures and copies the base report', () => {
		const { steps, composerCalls, copies } = fakeSteps( { present: [ '.base/coverage/php-clover.xml' ] } );
		assert.deepEqual( measure( '.base', true, steps ), { status: 'copied', to: 'reports/coverage/php-base-clover.xml' } );
		assert.deepEqual( composerCalls.map( ( args ) => args[ 0 ] ), [ 'install', CLOVER_SCRIPT ] );
		assert.deepEqual( copies, [ [ '.base/coverage/php-clover.xml', 'reports/coverage/php-base-clover.xml' ] ] );
	} );

	test( 'skips a base that predates the clover script without running anything', () => {
		const { steps, composerCalls } = fakeSteps( { list: 'scripts:\n  phpcs  Runs phpcs\n' } );
		assert.equal( measure( '.base', true, steps ).status, 'skipped' );
		assert.deepEqual( composerCalls, [] );
	} );

	test( 'fails when the base suite fails', () => {
		const { steps, copies } = fakeSteps( { failing: [ CLOVER_SCRIPT ], present: [ '.base/coverage/php-clover.xml' ] } );
		assert.equal( measure( '.base', true, steps ).status, 'failed' );
		assert.deepEqual( copies, [] );
	} );
} );
