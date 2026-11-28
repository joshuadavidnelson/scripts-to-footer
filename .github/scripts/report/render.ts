/**
 * Assembles the "PR Report" sticky comment from its sections.
 */

import type { QualityReport } from '../lib/types.ts';
import { renderCoverageSection } from './coverage-section.ts';
import type { CoverageInput } from './coverage-section.ts';
import { renderMetricsSection } from './metrics-section.ts';
import type { MetricsInput } from './metrics-section.ts';
import { renderQualitySection } from './quality-section.ts';

/** Input for renderPrReport. A null section is left out. */
export interface PrReportInput {
	/** The report-quality artifact. */
	readonly quality: QualityReport | null;
	/** Metrics section input. */
	readonly metrics: MetricsInput | null;
	/** Coverage section input. */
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
export function renderPrReport( { quality, metrics, coverage, headSha, baseSha, runUrl, qualityResult, testsResult }: PrReportInput ): string {
	const shortHead = headSha.slice( 0, 7 );
	const shortBase = baseSha.slice( 0, 7 );

	const sections: string[] = [];
	if ( quality ) {
		sections.push( renderQualitySection( quality ), '' );
	}
	if ( metrics ) {
		sections.push( renderMetricsSection( metrics ), '' );
	}
	if ( coverage ) {
		const section = renderCoverageSection( coverage );
		if ( section ) {
			sections.push( section, '' );
		}
	}

	const notes: string[] = [];
	if ( testsResult === 'skipped' && qualityResult === 'failure' ) {
		notes.push( '> ⏭️ Tests skipped because Quality failed.', '' );
	}

	return [
		'## 📊 PR Report',
		'',
		`\`${ shortBase }\` (base) → \`${ shortHead }\` (PR)`,
		'',
		...notes,
		...sections,
		`<sub>Report data is attached to [the CI run](${ runUrl }) as \`report-*\` artifacts.</sub>`,
	].join( '\n' );
}
