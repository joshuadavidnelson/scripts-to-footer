import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { MetricsSummary } from '../lib/types.ts';
import { hasMetricsBaseline, renderMetricsSection } from './metrics-section.ts';

const MAX = {
	critical: 0,
	error: 2,
	avgCyclomaticComplexityByClass: 14,
	logicalLinesByMethod: 14,
	lackCohesionOfMethods: 2.5,
	avgEfferentCoupling: 2,
};

const input = ( head: MetricsSummary = {}, base: MetricsSummary = {}, max: Record<string, number> = MAX ) => ( {
	head: { OOP: { classes: 5 }, ...head },
	base: { OOP: { classes: 5 }, ...base },
	max,
} );
const row = ( body: string, label: string ): string | undefined => body.split( '\n' ).find( ( line ) => line.startsWith( `| ${ label } |` ) );

describe( 'hasMetricsBaseline', () => {
	test( 'requires a base that declares classes', () => {
		assert.equal( hasMetricsBaseline( { OOP: { classes: 3 } } ), true );
		assert.equal( hasMetricsBaseline( { OOP: { classes: 0 } } ), false );
		assert.equal( hasMetricsBaseline( {} ), false );
		assert.equal( hasMetricsBaseline( null ), false );
	} );
} );

describe( 'renderMetricsSection', () => {
	test( 'renders a five-column diff table against a comparable base', () => {
		const body = renderMetricsSection( input() );
		assert.match( body, /### Code Metrics/ );
		assert.match( body, /\| Metric \| Base \| PR \| Δ \| Max \|/ );
	} );

	test( 'reports no regression and no breach when nothing moved', () => {
		const same = { Complexity: { avgCyclomaticComplexityByClass: 6 } };
		const body = renderMetricsSection( input( same, same ) );
		assert.match( body, /✅ No metric moved in the wrong direction\. All within threshold\./ );
		assert.equal( row( body, 'Avg cyclomatic complexity / class' ), '| Avg cyclomatic complexity / class | 6 | 6 | — | 14 ✅ |' );
	} );

	test( 'flags a metric that rose while still under its ceiling', () => {
		const body = renderMetricsSection(
			input( { Complexity: { avgCyclomaticComplexityByClass: 7.5 } }, { Complexity: { avgCyclomaticComplexityByClass: 6 } } )
		);
		assert.match( body, /⚠️ 1 metric moved in the wrong direction\. All within threshold\./ );
		assert.equal( row( body, 'Avg cyclomatic complexity / class' ), '| Avg cyclomatic complexity / class | 6 | 7.50 | ⚠️ +1.50 | 14 ✅ |' );
	} );

	test( 'pluralises the count of regressions', () => {
		const body = renderMetricsSection(
			input( { Violations: { error: 2 }, LOC: { logicalLinesByMethod: 9 } }, { Violations: { error: 1 }, LOC: { logicalLinesByMethod: 8 } } )
		);
		assert.match( body, /2 metrics moved in the wrong direction\./ );
	} );

	test( 'does not flag a metric that fell', () => {
		const body = renderMetricsSection(
			input( { Complexity: { avgCyclomaticComplexityByClass: 5 } }, { Complexity: { avgCyclomaticComplexityByClass: 6 } } )
		);
		assert.match( row( body, 'Avg cyclomatic complexity / class' ) ?? '', /\| -1 \|/ );
		assert.match( body, /No metric moved in the wrong direction/ );
	} );

	test( 'flags a breach of a ceiling with a cross', () => {
		const same = { Violations: { error: 3 } };
		const body = renderMetricsSection( input( same, same ) );
		assert.equal( row( body, 'Violations: error' ), '| Violations: error | 3 | 3 | — | 2 ❌ |' );
		assert.match( body, /❌ No metric moved in the wrong direction\. 1 metric breached threshold\./ );
	} );

	test( 'pluralises the count of breaches', () => {
		const same = { Violations: { critical: 1, error: 3 } };
		assert.match( renderMetricsSection( input( same, same ) ), /2 metrics breached threshold\./ );
	} );

	test( 'omits a metric absent from both summaries and shows n/a when only the base has it', () => {
		const body = renderMetricsSection( input( {}, { Coupling: { avgEfferentCoupling: 1 } } ) );
		assert.equal( row( body, 'Lack of cohesion of methods' ), undefined );
		assert.match( row( body, 'Avg efferent coupling' ) ?? '', /\| 1 \| n\/a \| — \| 2 \|/ );
	} );

	test( 'throws a clear error for an unknown key in metrics.max', () => {
		assert.throws( () => renderMetricsSection( input( {}, {}, { bogus: 1 } ) ), /no entry in CATALOGUE/ );
	} );

	test( 'falls back to a three-column table when the base declares no classes', () => {
		const body = renderMetricsSection( {
			head: { OOP: { classes: 5 }, Violations: { error: 3 } },
			base: { OOP: { classes: 0 } },
			max: MAX,
		} );
		assert.match( body, /Showing this branch on its own/ );
		assert.match( body, /\| Metric \| PR \| Max \|/ );
		assert.equal( row( body, 'Violations: error' ), '| Violations: error | 3 | 2 ❌ |' );
	} );

	test( 'shows only the ceiling when the PR does not report a metric', () => {
		const body = renderMetricsSection( { head: { OOP: { classes: 5 } }, base: { OOP: { classes: 0 }, Violations: { error: 1 } }, max: MAX } );
		assert.equal( row( body, 'Violations: error' ), '| Violations: error | n/a | 2 |' );
	} );
} );
