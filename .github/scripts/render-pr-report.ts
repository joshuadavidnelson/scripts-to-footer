/**
 * Renders the "PR Report" sticky comment: code metric and coverage deltas.
 *
 * Called by the report job in .github/workflows/ci.yml, which downloads the
 * report-* artifacts the Quality and Tests workflows upload. A section is left
 * out when its artifact is absent. Needs `npm ci --omit=dev` first.
 *
 *   node .github/scripts/render-pr-report.ts
 *
 * Environment: HEAD_SHA, BASE_SHA and RUN_URL (required); REPORTS_DIR (default
 * reports), THRESHOLDS (default quality-thresholds.json), OUTPUT (default
 * <REPORTS_DIR>/pr-report.md), QUALITY_RESULT and TESTS_RESULT.
 */

import fs from 'node:fs';
import path from 'node:path';

import * as core from '@actions/core';

import { parseClover } from './coverage.ts';
import type { CoverageInput } from './report/coverage-section.ts';
import type { MetricsInput, MetricsSummary } from './report/metrics-section.ts';
import { renderPrReport } from './report/render.ts';

/** The parts of quality-thresholds.json the report reads. */
export interface Thresholds {
	readonly coverage?: { readonly php?: Record<string, number> };
	readonly metrics?: { readonly max?: Record<string, number> };
}

/**
 * Finds a report file. download-artifact puts each report-* artifact in its
 * own subdirectory; a file directly in the reports directory works for local
 * runs.
 */
function findReport( dir: string, artifact: string, file: string ): string | undefined {
	return [ path.join( dir, artifact, file ), path.join( dir, file ) ].find( ( candidate ) => fs.existsSync( candidate ) );
}

/**
 * Reads whichever report sections exist.
 *
 * @param dir        Directory holding the downloaded report-* artifacts.
 * @param thresholds Parsed quality-thresholds.json.
 * @return The input for each section, null where its artifact is absent.
 */
export function loadReports( dir: string, thresholds: Thresholds ): { metrics: MetricsInput | null; coverage: CoverageInput | null } {
	const readJson = ( file: string ): MetricsSummary | null => {
		const found = findReport( dir, 'report-metrics', file );
		return found ? ( JSON.parse( fs.readFileSync( found, 'utf8' ) ) as MetricsSummary ) : null;
	};
	const head = readJson( 'metrics-summary.json' );
	const metrics = head ? { head, base: readJson( 'base-summary.json' ) ?? {}, max: thresholds.metrics?.max ?? {} } : null;

	// Absent until the Tests workflow uploads report-coverage.
	const headClover = findReport( dir, 'report-coverage', 'php-clover.xml' );
	const baseClover = findReport( dir, 'report-coverage', 'php-base-clover.xml' );
	const coverage = headClover
		? {
				head: parseClover( fs.readFileSync( headClover, 'utf8' ) ),
				base: baseClover ? parseClover( fs.readFileSync( baseClover, 'utf8' ) ) : {},
				floors: thresholds.coverage?.php ?? {},
			}
		: null;

	return { metrics, coverage };
}

if ( import.meta.main ) {
	const { env } = process;
	const missing = [ 'HEAD_SHA', 'BASE_SHA', 'RUN_URL' ].filter( ( name ) => ! env[ name ] );
	if ( missing.length > 0 ) {
		core.setFailed( `${ missing.join( ', ' ) } not set` );
	} else {
		const reportsDir = env.REPORTS_DIR ?? 'reports';
		const thresholds = JSON.parse( fs.readFileSync( env.THRESHOLDS ?? 'quality-thresholds.json', 'utf8' ) ) as Thresholds;
		const body = renderPrReport( {
			...loadReports( reportsDir, thresholds ),
			headSha: env.HEAD_SHA as string,
			baseSha: env.BASE_SHA as string,
			runUrl: env.RUN_URL as string,
			qualityResult: env.QUALITY_RESULT,
			testsResult: env.TESTS_RESULT,
		} );
		fs.writeFileSync( env.OUTPUT ?? path.join( reportsDir, 'pr-report.md' ), body );
		if ( env.GITHUB_STEP_SUMMARY ) {
			await core.summary.addRaw( body ).write();
		}
	}
}
