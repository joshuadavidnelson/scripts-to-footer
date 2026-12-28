import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { format, pct, shownChange } from './format.ts';

describe( 'format', () => {
	test( 'renders integers bare and everything else to two places', () => {
		assert.equal( format( 3 ), '3' );
		assert.equal( format( 7.456 ), '7.46' );
		assert.equal( format( 1.5 ), '1.50' );
	} );

	test( 'renders null and undefined as n/a', () => {
		assert.equal( format( null ), 'n/a' );
		assert.equal( format( undefined ), 'n/a' );
	} );
} );

describe( 'shownChange', () => {
	test( 'diffs the displayed values, not the raw ones', () => {
		// 7.004 and 7.006 display as 7.00 and 7.01; the raw gap is 0.002.
		assert.equal( shownChange( 7.004, 7.006 ), 0.01 );
		assert.equal( shownChange( 7.1, 7.456 ), 0.36 );
		assert.equal( shownChange( 6, 5 ), -1 );
	} );

	test( 'is zero when both values display the same', () => {
		assert.equal( shownChange( 7.001, 7.003 ), 0 );
	} );
} );

describe( 'pct', () => {
	test( 'renders a percentage cell, or n/a when unmeasured', () => {
		assert.equal( pct( { pct: 95 } ), '95%' );
		assert.equal( pct( { pct: 66.667 } ), '66.67%' );
		assert.equal( pct( null ), 'n/a' );
		assert.equal( pct( undefined ), 'n/a' );
	} );
} );
