import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { hasMetricsBaseline, renderMetricsSection, value } from './metrics-section.ts';
import type { MetricsSummary } from './metrics-section.ts';

const MAX = { critical: 0, error: 2, avgCyclomaticComplexityByClass: 14, avgEfferentCoupling: 2 };
const CC = ( n: number ): MetricsSummary => ( { Complexity: { avgCyclomaticComplexityByClass: n } } );

const input = ( head: MetricsSummary = {}, base: MetricsSummary = {}, max: Record<string, number> = MAX ) => ( {
	head: { OOP: { classes: 5 }, ...head },
	base: { OOP: { classes: 5 }, ...base },
	max,
} );
const row = ( body: string, label: string ): string | undefined => body.split( '\n' ).find( ( line ) => line.startsWith( `| ${ label } |` ) );
const CC_LABEL = 'Avg cyclomatic complexity / class';

describe( 'value and hasMetricsBaseline', () => {
	test( 'treat missing or non-numeric data as absent', () => {
		assert.equal( value( { Violations: { error: 2 } }, 'Violations', 'error' ), 2 );
		assert.equal( value( { Violations: { error: '3' } }, 'Violations', 'error' ), null );
		assert.equal( value( null, 'Violations', 'error' ), null );
		assert.equal( hasMetricsBaseline( { OOP: { classes: 3 } } ), true );
		assert.equal( hasMetricsBaseline( { OOP: { classes: 0 } } ), false );
	} );
} );

describe( 'renderMetricsSection', () => {
	test( 'shows a diff table and the informational note against a comparable base', () => {
		const body = renderMetricsSection( input( CC( 6 ), CC( 6 ) ) );
		assert.match( body, /\| Metric \| Base \| PR \| Δ \| Max \|/ );
		assert.match( body, /Targets are informational; PHPMD enforces the limits\./ );
		assert.match( body, /✅ All within target\./ );
		assert.equal( row( body, CC_LABEL ), `| ${ CC_LABEL } | 6 | 6 | — | 14 ✅ |` );
	} );

	test( 'warns, never fails, when a value rose but is still within target', () => {
		const body = renderMetricsSection( input( CC( 7.5 ), CC( 6 ) ) );
		assert.match( body, /⚠️ 1 regressed vs base\./ );
		assert.equal( row( body, CC_LABEL ), `| ${ CC_LABEL } | 6 | 7.50 | +1.50 | 14 ⚠️ |` );
		assert.doesNotMatch( body, /❌/ );
	} );

	test( 'warns when above target even if unchanged', () => {
		const same = { Violations: { error: 3 } };
		const body = renderMetricsSection( input( same, same ) );
		assert.equal( row( body, 'Violations: error' ), '| Violations: error | 3 | 3 | — | 2 ⚠️ |' );
		assert.match( body, /⚠️ 1 above target\./ );
		assert.doesNotMatch( body, /❌/ );
	} );

	test( 'counts both conditions and does not flag a metric that fell', () => {
		const body = renderMetricsSection( input( { ...CC( 5 ), Violations: { error: 4 } }, { ...CC( 6 ), Violations: { error: 3 } } ) );
		assert.match( body, /1 above target, 1 regressed vs base\./ );
		assert.equal( row( body, CC_LABEL ), `| ${ CC_LABEL } | 6 | 5 | -1 | 14 ✅ |` );
	} );

	test( 'omits a metric absent from both summaries and shows n/a for one missing side', () => {
		const body = renderMetricsSection( input( {}, { Coupling: { avgEfferentCoupling: 1 } } ) );
		assert.equal( row( body, 'Violations: error' ), undefined );
		assert.equal( row( body, 'Avg efferent coupling' ), '| Avg efferent coupling | 1 | n/a | — | 2 |' );
	} );

	test( 'falls back to a three-column table when the base declares no classes', () => {
		const body = renderMetricsSection( { head: { OOP: { classes: 5 }, Violations: { error: 3 } }, base: {}, max: MAX } );
		assert.match( body, /ℹ️|⚠️/ );
		assert.match( body, /Showing this branch on its own/ );
		assert.equal( row( body, 'Violations: error' ), '| Violations: error | 3 | 2 ⚠️ |' );
	} );

	test( 'throws a clear error for an unknown key in metrics.max', () => {
		assert.throws( () => renderMetricsSection( input( {}, {}, { bogus: 1 } ) ), /not in CATALOGUE/ );
	} );
} );
