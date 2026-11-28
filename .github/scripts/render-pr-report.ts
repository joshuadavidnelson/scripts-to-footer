/**
 * Renders the "PR Report" sticky comment: PHP code quality, code metric
 * deltas and coverage deltas in one comment.
 *
 * Called by the report job in .github/workflows/ci.yml, which downloads the
 * report-* artifacts the Quality and Tests workflows upload. Each section is
 * left out when its artifact is absent.
 *
 *   node .github/scripts/render-pr-report.ts
 *
 * Environment: HEAD_SHA, BASE_SHA and RUN_URL are required; REPORTS_DIR
 * (default reports), THRESHOLDS (default quality-thresholds.json), OUTPUT
 * (default <REPORTS_DIR>/pr-report.md), QUALITY_RESULT and TESTS_RESULT are
 * optional.
 */

import fs from 'node:fs';
import path from 'node:path';

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeReader } from './lib/io.ts';
import type { Output, Reader } from './lib/io.ts';
import type { Thresholds } from './lib/types.ts';
import { loadReports } from './report/load.ts';
import { renderPrReport } from './report/render.ts';

/** Inputs for main(). */
export interface MainOptions {
	readonly env?: Readonly<Record<string, string | undefined>>;
	readonly reader?: Reader;
	readonly write?: ( file: string, body: string ) => void;
	readonly output?: Output;
}

/**
 * Renders the report described by the environment and writes it out.
 *
 * @param options Environment, filesystem and output to use.
 * @return The process exit code.
 */
export function main( {
	env = process.env,
	reader = nodeReader,
	write = ( file, body ) => fs.writeFileSync( file, body ),
	output = consoleOutput,
}: MainOptions = {} ): number {
	const reportsDir = env.REPORTS_DIR ?? 'reports';
	const thresholdsPath = env.THRESHOLDS ?? 'quality-thresholds.json';
	const outputPath = env.OUTPUT ?? path.join( reportsDir, 'pr-report.md' );

	const required = { HEAD_SHA: env.HEAD_SHA, BASE_SHA: env.BASE_SHA, RUN_URL: env.RUN_URL };
	for ( const [ name, set ] of Object.entries( required ) ) {
		if ( ! set ) {
			output.err( annotation( 'error', `${ name } is not set` ) );
			return 1;
		}
	}

	const thresholds = JSON.parse( reader.read( thresholdsPath ) ) as Thresholds;
	const { quality, metrics, coverage } = loadReports( reader, reportsDir, thresholds );

	write(
		outputPath,
		renderPrReport( {
			quality,
			metrics,
			coverage,
			headSha: required.HEAD_SHA as string,
			baseSha: required.BASE_SHA as string,
			runUrl: required.RUN_URL as string,
			qualityResult: env.QUALITY_RESULT,
			testsResult: env.TESTS_RESULT,
		} )
	);
	return 0;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
