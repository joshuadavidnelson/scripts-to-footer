/**
 * Cell formatting shared by the PR report sections.
 */

import type { CoverageMetric } from '../lib/types.ts';

/**
 * Formats a number for the table: integers bare, everything else to 2dp.
 *
 * @param n The value.
 * @return The rendered cell.
 */
export function format( n: number | null | undefined ): string {
	if ( n === null || n === undefined ) {
		return 'n/a';
	}
	return Number.isInteger( n ) ? String( n ) : n.toFixed( 2 );
}

/**
 * The change between two values, measured on what the table actually shows.
 *
 * Rounding the raw values and rounding the difference are not the same
 * operation, so computing the delta from the inputs lets it contradict the
 * cells beside it. Diffing the displayed numbers keeps the columns telling
 * one story.
 *
 * @param before Base value.
 * @param after  PR value.
 * @return The change, to the same precision as the cells.
 */
export function shownChange( before: number, after: number ): number {
	return Number( ( Number( format( after ) ) - Number( format( before ) ) ).toFixed( 2 ) );
}

/**
 * Formats a coverage metric as a percentage cell.
 *
 * @param metric The coverage metric, or null/undefined if unmeasured.
 * @return The rendered cell.
 */
export function pct( metric: Pick<CoverageMetric, 'pct'> | null | undefined ): string {
	return metric === null || metric === undefined ? 'n/a' : `${ format( metric.pct ) }%`;
}
