/**
 * The "Code Metrics" section of the PR report.
 *
 * Informational only: PHPMD enforces the complexity limits, and the targets
 * in quality-thresholds.json (`metrics.max`) never fail a build.
 */

import { format, shownChange } from './format.ts';

/** A PHPMetrics summary: groups of named values. */
export type MetricsSummary = Record<string, Record<string, unknown> | undefined>;

/** Input for renderMetricsSection. */
export interface MetricsInput {
	/** PHPMetrics summary for the PR branch. */
	readonly head: MetricsSummary;
	/** PHPMetrics summary for the base branch (empty when unavailable). */
	readonly base: MetricsSummary;
	/** quality-thresholds.json's `metrics.max`: informational targets. */
	readonly max: Readonly<Record<string, number>>;
}

/**
 * Where each target in `metrics.max` lives in a PHPMetrics summary, and what
 * to call it. A key missing here is a config error, not silently dropped.
 */
export const CATALOGUE: Readonly<Record<string, { section: string; label: string }>> = {
	critical: { section: 'Violations', label: 'Violations: critical' },
	error: { section: 'Violations', label: 'Violations: error' },
	avgCyclomaticComplexityByClass: { section: 'Complexity', label: 'Avg cyclomatic complexity / class' },
	logicalLinesByMethod: { section: 'LOC', label: 'Logical lines per method' },
	lackCohesionOfMethods: { section: 'OOP', label: 'Lack of cohesion of methods' },
	avgEfferentCoupling: { section: 'Coupling', label: 'Avg efferent coupling' },
};

/**
 * Reads one metric, treating anything non-numeric as absent.
 *
 * @param report  A PHPMetrics summary.
 * @param section Top-level group, e.g. 'Complexity'.
 * @param key     Metric name within the group.
 * @return The value, or null when the report omits it.
 */
export function value( report: MetricsSummary | null | undefined, section: string, key: string ): number | null {
	const found = report?.[ section ]?.[ key ];
	return typeof found === 'number' ? found : null;
}

/**
 * Whether the base summary can be diffed against. Every metric derives from
 * classes, so a base with none reports 0 across the board, and diffing
 * against that would render everything as a regression from zero.
 *
 * @param base A PHPMetrics summary for the base branch.
 * @return True when the base declares classes to measure.
 */
export function hasMetricsBaseline( base: MetricsSummary | null | undefined ): boolean {
	return ( value( base, 'OOP', 'classes' ) ?? 0 ) > 0;
}

/**
 * Builds the Code Metrics section. Every metric is "lower is better", so a
 * row is flagged when the PR is above its target or higher than the base.
 *
 * @param input Head and base summaries and the targets.
 * @return Markdown for the section, including its own headline.
 * @throws {Error} When `max` has a key that is not in CATALOGUE.
 */
export function renderMetricsSection( { head, base, max }: MetricsInput ): string {
	const comparable = hasMetricsBaseline( base );
	const rows: string[] = [];
	let above = 0;
	let regressed = 0;

	for ( const [ key, target ] of Object.entries( max ) ) {
		const entry = Object.hasOwn( CATALOGUE, key ) ? CATALOGUE[ key ] : undefined;
		if ( ! entry ) {
			throw new Error( `"${ key }" is in quality-thresholds.json's metrics.max but not in CATALOGUE (report/metrics-section.ts).` );
		}
		const before = value( base, entry.section, key );
		const after = value( head, entry.section, key );
		if ( before === null && after === null ) {
			continue;
		}

		const change = comparable && before !== null && after !== null ? shownChange( before, after ) : 0;
		const isAbove = after !== null && after > target;
		above += isAbove ? 1 : 0;
		regressed += change > 0 ? 1 : 0;
		const status = after === null ? '' : ` ${ isAbove || change > 0 ? '⚠️' : '✅' }`;
		const maxCell = `${ format( target ) }${ status }`;

		if ( ! comparable ) {
			rows.push( `| ${ entry.label } | ${ format( after ) } | ${ maxCell } |` );
			continue;
		}
		const delta = change === 0 ? '—' : `${ change > 0 ? '+' : '-' }${ format( Math.abs( change ) ) }`;
		rows.push( `| ${ entry.label } | ${ format( before ) } | ${ format( after ) } | ${ delta } | ${ maxCell } |` );
	}

	const flagged = [ above && `${ above } above target`, regressed && `${ regressed } regressed vs base` ].filter( Boolean ).join( ', ' );
	const headline = [
		comparable ? '' : 'No class-based baseline to diff against (a push, or a base with no classes). Showing this branch on its own.',
		flagged ? `${ flagged }.` : 'All within target.',
	]
		.filter( Boolean )
		.join( ' ' );

	return [
		'### Code Metrics',
		`${ flagged ? '⚠️' : comparable ? '✅' : 'ℹ️' } ${ headline }`,
		'_Targets are informational; PHPMD enforces the limits._',
		'',
		...( comparable
			? [ '| Metric | Base | PR | Δ | Max |', '| --- | ---: | ---: | ---: | ---: |' ]
			: [ '| Metric | PR | Max |', '| --- | ---: | ---: |' ] ),
		...rows,
	].join( '\n' );
}
