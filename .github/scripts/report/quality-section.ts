/**
 * The "PHP code quality" section of the PR report.
 */

import type { QualityReport } from '../lib/types.ts';

/**
 * The tools in the table, in display order, keyed by their property in the
 * report-quality artifact.
 */
export const QUALITY_CHECKS: ReadonlyArray<readonly [ key: string, label: string ]> = [
	[ 'phpcs', 'PHPCS' ],
	[ 'phpstan', 'PHPStan' ],
	[ 'phpmd', 'PHPMD' ],
];

/** The table cell for each step outcome the report knows how to show. */
export const OUTCOME_CELLS: Readonly<Record<string, string>> = {
	success: '✅',
	failure: '❌',
	skipped: '⏭️ Skipped',
	cancelled: '🚫 Cancelled',
};

/**
 * Builds the PHP code quality section: one pass/fail row per tool.
 *
 * @param quality The report-quality artifact: `{ phpcs: { outcome }, ... }`.
 * @return Markdown for the section.
 */
export function renderQualitySection( quality: QualityReport | null | undefined ): string {
	const rows = QUALITY_CHECKS.map( ( [ key, label ] ) => {
		const outcome = quality?.[ key ]?.outcome;
		const cell = outcome !== undefined && Object.hasOwn( OUTCOME_CELLS, outcome ) ? OUTCOME_CELLS[ outcome ] : undefined;
		return `| ${ label } | ${ cell || '—' } |`;
	} );

	return [ '### PHP code quality', '| Check | Result |', '| --- | --- |', ...rows ].join( '\n' );
}
