/**
 * Assembles the "PR Report" sticky comment from its sections.
 */

import { renderCoverageSection } from './coverage-section.ts';
import type { CoverageInput } from './coverage-section.ts';
import { renderMetricsSection } from './metrics-section.ts';
import type { MetricsInput } from './metrics-section.ts';

/** Input for renderPrReport. A null section is left out. */
export interface PrReportInput {
	readonly metrics: MetricsInput | null;
	readonly coverage: CoverageInput | null;
	/** Full SHA of the PR head. */
	readonly headSha: string;
	/** Full SHA of the base. */
	readonly baseSha: string;
	/** Link to the workflow run holding the report artifacts. */
	readonly runUrl: string;
	/** Result of the Quality workflow job (success, failure, ...). */
	readonly qualityResult?: string | undefined;
	/** Result of the Tests workflow job. */
	readonly testsResult?: string | undefined;
}

/**
 * Assembles the full PR Report comment from whichever sections have data.
 *
 * @param input Section data, SHAs, run URL and job results.
 * @return Markdown body.
 */
export function renderPrReport( { metrics, coverage, headSha, baseSha, runUrl, qualityResult, testsResult }: PrReportInput ): string {
	const sections = [ metrics && renderMetricsSection( metrics ), coverage && renderCoverageSection( coverage ) ].filter( Boolean );
	const skipped = testsResult === 'skipped' && qualityResult === 'failure' ? [ '> ⏭️ Tests skipped because Quality failed.', '' ] : [];

	return [
		'## 📊 PR Report',
		'',
		`\`${ baseSha.slice( 0, 7 ) }\` (base) → \`${ headSha.slice( 0, 7 ) }\` (PR)`,
		'',
		...skipped,
		...sections.flatMap( ( section ) => [ section, '' ] ),
		`<sub>Report data is attached to [the CI run](${ runUrl }) as \`report-*\` artifacts.</sub>`,
	].join( '\n' );
}
