/**
 * The "Code Metrics" section of the PR report.
 */

import type { MetricsSummary } from '../lib/types.ts';
import { entryFor, value } from '../metrics.ts';
import { format, shownChange } from './format.ts';

/** Input for renderMetricsSection. */
export interface MetricsInput {
	/** PHPMetrics summary for the PR branch. */
	readonly head: MetricsSummary;
	/** PHPMetrics summary for the base branch (empty when unavailable). */
	readonly base: MetricsSummary;
	/** quality-thresholds.json's `metrics.max`. */
	readonly max: Readonly<Record<string, number>>;
}

/**
 * Whether the base summary can be diffed against.
 *
 * Every metric PHPMetrics summarises derives from classes, so a base with
 * none reports 0 across the board. Diffing against that would render the
 * whole table as a regression from zero.
 *
 * @param base A PHPMetrics summary for the base branch.
 * @return True when the base declares classes to measure.
 */
export function hasMetricsBaseline( base: MetricsSummary | null | undefined ): boolean {
	return ( value( base, 'OOP', 'classes' ) ?? 0 ) > 0;
}

/**
 * Builds the Code Metrics section: PHPMetrics values against their
 * configured ceilings.
 *
 * @param input Head and base summaries and the ceilings.
 * @return Markdown for the section, including its own headline.
 * @throws {Error} When `max` has a key that is not in the metrics catalogue.
 */
export function renderMetricsSection( { head, base, max }: MetricsInput ): string {
	const comparable = hasMetricsBaseline( base );

	const rows: string[] = [];
	let regressions = 0;
	let breaches = 0;

	for ( const key of Object.keys( max ) ) {
		const { section, label } = entryFor( key );
		const ceiling = max[ key ] as number;

		const before = value( base, section, key );
		const after = value( head, section, key );
		if ( before === null && after === null ) {
			continue;
		}

		// Distinct from the Δ column: a metric can regress against the base
		// while still sitting under its ceiling, and both need to show.
		const breached = after !== null && after > ceiling;
		if ( breached ) {
			breaches++;
		}
		const maxCell = after === null ? format( ceiling ) : `${ format( ceiling ) } ${ breached ? '❌' : '✅' }`;

		if ( ! comparable ) {
			rows.push( `| ${ label } | ${ format( after ) } | ${ maxCell } |` );
			continue;
		}

		let delta = '—';
		if ( before !== null && after !== null ) {
			const change = shownChange( before, after );
			if ( change !== 0 ) {
				// Every thresholded metric is a ceiling, so worse means higher.
				const worse = change > 0;
				if ( worse ) {
					regressions++;
				}
				delta = `${ worse ? '⚠️ ' : '' }${ change > 0 ? '+' : '-' }${ format( Math.abs( change ) ) }`;
			}
		}
		rows.push( `| ${ label } | ${ format( before ) } | ${ format( after ) } | ${ delta } | ${ maxCell } |` );
	}

	const icon = breaches > 0 ? '❌' : comparable ? ( regressions > 0 ? '⚠️' : '✅' ) : 'ℹ️';
	const baselineSentence = comparable
		? regressions === 0
			? 'No metric moved in the wrong direction.'
			: `${ regressions } metric${ regressions === 1 ? '' : 's' } moved in the wrong direction.`
		: 'No class-based baseline to diff against (a push, or a base with no classes). Showing this branch on its own.';
	const thresholdSentence =
		breaches === 0 ? 'All within threshold.' : `${ breaches } metric${ breaches === 1 ? '' : 's' } breached threshold.`;

	return [
		'### Code Metrics',
		`${ icon } ${ baselineSentence } ${ thresholdSentence }`,
		'',
		...( comparable
			? [ '| Metric | Base | PR | Δ | Max |', '| --- | ---: | ---: | ---: | ---: |' ]
			: [ '| Metric | PR | Max |', '| --- | ---: | ---: |' ] ),
		...rows,
	].join( '\n' );
}
