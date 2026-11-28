/**
 * The "Coverage" section of the PR report.
 */

import type { CoverageMetricKey, CoverageReport } from '../lib/types.ts';
import { format, pct, shownChange } from './format.ts';

/** Input for renderCoverageSection. */
export interface CoverageInput {
	/** Coverage for the PR branch. */
	readonly head: CoverageReport;
	/** Coverage for the base branch (`{ php: {} }` when unavailable). */
	readonly base: CoverageReport;
	/** quality-thresholds.json's `coverage`. */
	readonly floors: Readonly<Record<string, Readonly<Record<string, number>> | undefined>> | undefined;
}

type SuiteKey = keyof CoverageReport;

/**
 * Every field the PHP suite can report. A field neither side measured is
 * left out of the table rather than shown as `n/a`: PHP branch coverage is
 * permanently unmeasured (Xdebug does not populate clover's conditionals),
 * and a row that can only ever say "no data" is noise.
 */
export const COVERAGE_SUITES: ReadonlyArray<
	readonly [ key: SuiteKey, label: string, fields: ReadonlyArray<readonly [ key: CoverageMetricKey, label: string ]> ]
> = [
	[
		'php',
		'PHP',
		[
			[ 'lines', 'Lines' ],
			[ 'methods', 'Methods' ],
			[ 'branches', 'Branches' ],
		],
	],
];

/**
 * Whether a coverage report has any real data.
 *
 * @param report A coverage report.
 * @return True when at least one metric was measured.
 */
export function hasCoverage( report: CoverageReport | null | undefined ): boolean {
	if ( ! report ) {
		return false;
	}
	return Object.values( report.php ?? {} ).some( ( m ) => m !== null && m !== undefined );
}

/**
 * Rejects a floor this renderer would not apply to anything.
 *
 * An unrecognised suite or metric key renders as "no floor configured",
 * which is indistinguishable from a deliberate decision not to gate it, so a
 * typo in quality-thresholds.json fails loudly instead.
 *
 * @param floors quality-thresholds.json's `coverage`.
 * @throws {Error} When a suite or metric key is not one this renderer knows.
 */
export function assertKnownFloors( floors: CoverageInput[ 'floors' ] ): void {
	for ( const [ suiteKey, suiteFloors ] of Object.entries( floors ?? {} ) ) {
		const suite = COVERAGE_SUITES.find( ( [ key ] ) => key === suiteKey );
		if ( ! suite ) {
			throw new Error(
				`render-pr-report: "${ suiteKey }" is not a coverage suite (expected ${ COVERAGE_SUITES.map( ( [ key ] ) => key ).join( ', ' ) }).`
			);
		}

		const known: string[] = suite[ 2 ].map( ( [ key ] ) => key );
		for ( const metricKey of Object.keys( suiteFloors ?? {} ) ) {
			if ( ! known.includes( metricKey ) ) {
				throw new Error(
					`render-pr-report: "${ suiteKey }.${ metricKey }" is not a metric this suite reports (expected ${ known.join( ', ' ) }).`
				);
			}
		}
	}
}

/**
 * Builds the Coverage section: coverage against its configured floor.
 *
 * @param input Head and base coverage and the floors.
 * @return Markdown for the section, or '' when nothing was measured.
 * @throws {Error} When the floors name an unknown suite or metric.
 */
export function renderCoverageSection( { head, base, floors }: CoverageInput ): string {
	assertKnownFloors( floors );

	// A base with no coverage data at all would otherwise render every row
	// as a drop to 0%.
	const comparable = hasCoverage( base );

	const rows: string[] = [];
	for ( const [ suiteKey, , fields ] of COVERAGE_SUITES ) {
		const suiteFloors = floors?.[ suiteKey ] ?? {};

		for ( const [ metricKey, metricLabel ] of fields ) {
			const before = base?.[ suiteKey ]?.[ metricKey ] ?? null;
			const after = head?.[ suiteKey ]?.[ metricKey ] ?? null;
			const floor = suiteFloors[ metricKey ];

			if ( before === null && after === null ) {
				continue;
			}

			// An unmeasured metric has nothing to gate on, and a metric with
			// no configured floor isn't gated either — both render as "—".
			let floorCell = '—';
			if ( after !== null && typeof floor === 'number' ) {
				floorCell = `${ format( floor ) }% ${ after.pct >= floor ? '✅' : '❌' }`;
			}

			if ( ! comparable ) {
				rows.push( `| ${ metricLabel } | ${ pct( after ) } | ${ floorCell } |` );
				continue;
			}

			let delta = '—';
			if ( before !== null && after !== null ) {
				const change = shownChange( before.pct, after.pct );
				if ( change !== 0 ) {
					delta = `${ change > 0 ? '+' : '-' }${ format( Math.abs( change ) ) }%`;
				}
			}
			rows.push( `| ${ metricLabel } | ${ pct( before ) } | ${ pct( after ) } | ${ delta } | ${ floorCell } |` );
		}
	}

	if ( ! rows.length ) {
		return '';
	}

	return [
		'### Coverage',
		...( comparable ? [] : [ "ℹ️ No coverage data for the base branch. Showing the PR's numbers alone.", '' ] ),
		...( comparable
			? [ '| Metric | Base | PR | Δ | Floor |', '| --- | ---: | ---: | ---: | ---: |' ]
			: [ '| Metric | PR | Floor |', '| --- | ---: | ---: |' ] ),
		...rows,
	].join( '\n' );
}
