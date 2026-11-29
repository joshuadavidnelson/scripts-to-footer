/**
 * The "Coverage" section of the PR report.
 */

import type { ProjectCoverage } from '../coverage.ts';
import { format, pct, shownChange } from './format.ts';

/** Input for renderCoverageSection. */
export interface CoverageInput {
	/** PHP coverage for the PR branch. */
	readonly head: Partial<ProjectCoverage>;
	/** PHP coverage for the base branch (`{}` when unavailable). */
	readonly base: Partial<ProjectCoverage>;
	/** quality-thresholds.json's `coverage.php`: floors by metric. */
	readonly floors: Readonly<Record<string, number>>;
}

const FIELDS = [
	[ 'lines', 'Lines' ],
	[ 'methods', 'Methods' ],
	[ 'branches', 'Branches' ],
] as const;

/**
 * Whether a coverage report has any real data.
 *
 * @param report PHP coverage.
 * @return True when at least one metric was measured.
 */
export function hasCoverage( report: Partial<ProjectCoverage> ): boolean {
	return Object.values( report ).some( ( metric ) => metric !== null && metric !== undefined );
}

/**
 * Builds the Coverage section: coverage against its floor. A metric neither
 * side measured is left out (PHP branch coverage is never measured, and a row
 * that can only say "no data" is noise).
 *
 * @param input Head and base coverage and the floors.
 * @return Markdown for the section, or '' when nothing was measured.
 */
export function renderCoverageSection( { head, base, floors }: CoverageInput ): string {
	// A base with no data would otherwise render every row as a drop to 0%.
	const comparable = hasCoverage( base );

	const rows: string[] = [];
	for ( const [ key, label ] of FIELDS ) {
		const before = base[ key ] ?? null;
		const after = head[ key ] ?? null;
		if ( before === null && after === null ) {
			continue;
		}

		const floor = floors[ key ];
		const floorCell = after !== null && typeof floor === 'number' ? `${ format( floor ) }% ${ after.pct >= floor ? '✅' : '❌' }` : '—';
		if ( ! comparable ) {
			rows.push( `| ${ label } | ${ pct( after ) } | ${ floorCell } |` );
			continue;
		}

		const change = before !== null && after !== null ? shownChange( before.pct, after.pct ) : 0;
		const delta = change === 0 ? '—' : `${ change > 0 ? '+' : '-' }${ format( Math.abs( change ) ) }%`;
		rows.push( `| ${ label } | ${ pct( before ) } | ${ pct( after ) } | ${ delta } | ${ floorCell } |` );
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
