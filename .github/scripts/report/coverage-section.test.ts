import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { CoverageMetric } from '../coverage.ts';
import { hasCoverage, renderCoverageSection } from './coverage-section.ts';

const FLOORS = { lines: 90, methods: 90 };
const metric = ( covered: number, total: number, pct: number ): CoverageMetric => ( { covered, total, pct } );
const row = ( body: string, label: string ): string | undefined => body.split( '\n' ).find( ( line ) => line.startsWith( `| ${ label } |` ) );

const head = { lines: metric( 95, 100, 95 ), methods: metric( 8, 10, 80 ), branches: null };
const base = { lines: metric( 94, 100, 94 ), methods: metric( 8, 10, 80 ), branches: null };

describe( 'hasCoverage', () => {
	test( 'is true only when at least one metric was measured', () => {
		assert.equal( hasCoverage( head ), true );
		assert.equal( hasCoverage( {} ), false );
		assert.equal( hasCoverage( { lines: null } ), false );
	} );
} );

describe( 'renderCoverageSection', () => {
	test( 'renders a diff table with floors, and omits a metric neither side measured', () => {
		const body = renderCoverageSection( { head, base, floors: FLOORS } );
		assert.match( body, /\| Metric \| Base \| PR \| Δ \| Floor \|/ );
		assert.equal( row( body, 'Lines' ), '| Lines | 94% | 95% | +1% | 90% ✅ |' );
		assert.equal( row( body, 'Methods' ), '| Methods | 80% | 80% | — | 90% ❌ |' );
		assert.equal( row( body, 'Branches' ), undefined );
	} );

	test( 'shows a drop with a minus sign', () => {
		const body = renderCoverageSection( { head: base, base: head, floors: FLOORS } );
		assert.equal( row( body, 'Lines' ), '| Lines | 95% | 94% | -1% | 90% ✅ |' );
	} );

	test( 'renders a dash when a metric has no floor', () => {
		assert.equal( row( renderCoverageSection( { head, base, floors: { lines: 90 } } ), 'Methods' ), '| Methods | 80% | 80% | — | — |' );
	} );

	test( 'falls back to the PR alone when the base has no coverage', () => {
		const body = renderCoverageSection( { head, base: {}, floors: FLOORS } );
		assert.match( body, /No coverage data for the base branch/ );
		assert.equal( row( body, 'Lines' ), '| Lines | 95% | 90% ✅ |' );
	} );

	test( 'returns an empty string when nothing was measured', () => {
		assert.equal( renderCoverageSection( { head: {}, base: {}, floors: FLOORS } ), '' );
	} );
} );
