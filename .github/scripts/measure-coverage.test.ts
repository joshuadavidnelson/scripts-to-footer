import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CLOVER_FILE, CLOVER_SCRIPT, REPORT_FILE, measure } from './measure-coverage.ts';
import type { Steps } from './measure-coverage.ts';

/** Steps over a set of present files, recording Composer calls and copies. */
function fakeSteps( { present = [] as string[], suitePasses = true } = {} ) {
	const composerCalls: string[] = [];
	const copies: Array<[ string, string ]> = [];
	const steps: Steps = {
		composer: ( script ) => {
			composerCalls.push( script );
			return suitePasses;
		},
		hasContent: ( file ) => present.includes( file ),
		copy: ( from, to ) => void copies.push( [ from, to ] ),
	};
	return { steps, composerCalls, copies };
}

describe( 'measure', () => {
	test( 'runs the clover script and copies the report', () => {
		const { steps, composerCalls, copies } = fakeSteps( { present: [ CLOVER_FILE ] } );
		assert.deepEqual( measure( steps ), { status: 'copied', to: REPORT_FILE } );
		assert.deepEqual( composerCalls, [ CLOVER_SCRIPT ] );
		assert.deepEqual( copies, [ [ CLOVER_FILE, REPORT_FILE ] ] );
	} );

	test( 'fails when the suite fails, even if an old report exists', () => {
		const { steps, copies } = fakeSteps( { present: [ CLOVER_FILE ], suitePasses: false } );
		assert.equal( measure( steps ).status, 'failed' );
		assert.deepEqual( copies, [] );
	} );

	test( 'fails when no report was written', () => {
		const { steps, copies } = fakeSteps();
		assert.equal( measure( steps ).status, 'failed' );
		assert.deepEqual( copies, [] );
	} );
} );
