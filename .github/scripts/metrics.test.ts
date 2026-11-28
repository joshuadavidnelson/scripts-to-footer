import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CATALOGUE, checkGate, entryFor, value } from './metrics.ts';
import type { MetricsSummary } from './lib/types.ts';

const MAX = { critical: 0, error: 2, avgCyclomaticComplexityByClass: 14 };
const summary = ( critical: number, error: number ): MetricsSummary => ( {
	Violations: { critical, error },
	Complexity: { avgCyclomaticComplexityByClass: 99 },
} );

describe( 'value', () => {
	test( 'reads a numeric metric', () => {
		assert.equal( value( summary( 1, 2 ), 'Violations', 'error' ), 2 );
	} );

	test( 'treats missing groups, keys, non-numbers and a missing report as absent', () => {
		assert.equal( value( {}, 'Violations', 'error' ), null );
		assert.equal( value( summary( 1, 2 ), 'Violations', 'nope' ), null );
		assert.equal( value( { Violations: { error: '3' } }, 'Violations', 'error' ), null );
		assert.equal( value( null, 'Violations', 'error' ), null );
		assert.equal( value( undefined, 'Violations', 'error' ), null );
	} );
} );

describe( 'entryFor', () => {
	test( 'returns the catalogue entry', () => {
		assert.deepEqual( entryFor( 'error' ), CATALOGUE.error );
	} );

	test( 'throws for an uncatalogued key, including inherited object keys', () => {
		assert.throws( () => entryFor( 'nope' ), /no entry in CATALOGUE/ );
		assert.throws( () => entryFor( 'constructor' ), /no entry in CATALOGUE/ );
	} );
} );

describe( 'checkGate', () => {
	test( 'passes values at or under their ceilings', () => {
		const results = checkGate( summary( 0, 2 ), MAX, [ 'critical', 'error' ] );
		assert.deepEqual( results.map( ( r ) => r.ok ), [ true, true ] );
	} );

	test( 'fails a gated value over its ceiling', () => {
		const results = checkGate( summary( 1, 2 ), MAX, [ 'critical', 'error' ] );
		assert.deepEqual( results.map( ( r ) => r.ok ), [ false, true ] );
	} );

	test( 'does not gate a metric that is not listed in gate', () => {
		assert.equal( checkGate( summary( 0, 0 ), MAX, [ 'critical' ] ).length, 1 );
	} );

	test( 'fails a gated metric the summary does not report', () => {
		const [ result ] = checkGate( {}, MAX, [ 'error' ] );
		assert.equal( result?.value, null );
		assert.equal( result?.ok, false );
	} );

	test( 'throws for a gate key with no catalogue entry or no ceiling', () => {
		assert.throws( () => checkGate( summary( 0, 0 ), MAX, [ 'nope' ] ), /no entry in CATALOGUE/ );
		assert.throws( () => checkGate( summary( 0, 0 ), {}, [ 'critical' ] ), /no ceiling/ );
	} );
} );
