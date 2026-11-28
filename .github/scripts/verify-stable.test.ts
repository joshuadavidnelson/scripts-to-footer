import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { captureOutput, recordingRunner } from './lib/fakes.ts';
import { NOT_ON_STABLE_MESSAGE, isAncestor, main } from './verify-stable.ts';

describe( 'isAncestor', () => {
	test( 'asks git whether the commit is an ancestor of the ref', () => {
		const run = recordingRunner();
		assert.equal( isAncestor( 'abc', 'origin/stable', run ), true );
		assert.deepEqual( run.calls, [ { command: 'git', args: [ 'merge-base', '--is-ancestor', 'abc', 'origin/stable' ] } ] );
	} );

	test( 'is false for any non-zero exit', () => {
		assert.equal( isAncestor( 'abc', 'origin/stable', recordingRunner( () => ( { status: 1 } ) ) ), false );
		assert.equal( isAncestor( 'abc', 'origin/stable', recordingRunner( () => ( { status: null } ) ) ), false );
	} );
} );

describe( 'main', () => {
	test( 'passes when the commit is on stable', () => {
		assert.equal( main( { env: { GITHUB_SHA: 'abc' }, run: recordingRunner(), output: captureOutput() } ), 0 );
	} );

	test( 'checks against STABLE_REF when set', () => {
		const run = recordingRunner();
		main( { env: { GITHUB_SHA: 'abc', STABLE_REF: 'origin/main' }, run, output: captureOutput() } );
		assert.equal( run.calls[ 0 ]?.args.at( -1 ), 'origin/main' );
	} );

	test( 'fails with the explanatory error when the commit is not on stable', () => {
		const output = captureOutput();
		const code = main( { env: { GITHUB_SHA: 'abc' }, run: recordingRunner( () => ( { status: 1 } ) ), output } );
		assert.equal( code, 1 );
		assert.deepEqual( output.stderr, [ `::error::${ NOT_ON_STABLE_MESSAGE }` ] );
	} );

	test( 'fails when GITHUB_SHA is not set', () => {
		const output = captureOutput();
		assert.equal( main( { env: {}, run: recordingRunner(), output } ), 1 );
		assert.deepEqual( output.stderr, [ '::error::GITHUB_SHA is not set' ] );
	} );
} );
