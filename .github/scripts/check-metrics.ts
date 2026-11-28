/**
 * Fails the build when a gated PHPMetrics value exceeds its ceiling.
 *
 * The gated keys are quality-thresholds.json's `metrics.gate`; their
 * ceilings are in `metrics.max`. Other metrics in `metrics.max` only
 * annotate the PR report.
 *
 *   node .github/scripts/check-metrics.ts
 *
 * Reads HEAD_SUMMARY (default reports/metrics-summary.json) and THRESHOLDS
 * (default quality-thresholds.json).
 */

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeReader } from './lib/io.ts';
import type { Output, Reader } from './lib/io.ts';
import type { MetricsSummary, Thresholds } from './lib/types.ts';
import { checkGate } from './metrics.ts';

/**
 * Checks a metrics summary against the gate in the thresholds.
 *
 * @param summary    PHPMetrics summary for this branch.
 * @param thresholds Parsed quality-thresholds.json.
 * @param output     Where to write the per-metric lines and annotations.
 * @return Whether every gated metric is within its ceiling.
 */
export function checkMetrics( summary: MetricsSummary, thresholds: Thresholds, output: Output ): boolean {
	const { metrics = {} } = thresholds;

	let ok = true;
	for ( const result of checkGate( summary, metrics.max ?? {}, metrics.gate ?? [] ) ) {
		if ( result.value === null ) {
			ok = false;
			output.err( annotation( 'error', `${ result.label } is missing from the metrics summary` ) );
		} else if ( ! result.ok ) {
			ok = false;
			output.err( annotation( 'error', `${ result.label } is ${ result.value } (max ${ result.max })` ) );
		} else {
			output.out( `${ result.label }: ${ result.value } (max ${ result.max }) OK` );
		}
	}
	return ok;
}

/** Inputs for main(). */
export interface MainOptions {
	readonly env?: Readonly<Record<string, string | undefined>>;
	readonly reader?: Reader;
	readonly output?: Output;
}

/**
 * Runs the gate against the files named by the environment.
 *
 * @param options Environment, filesystem and output to use.
 * @return The process exit code.
 */
export function main( { env = process.env, reader = nodeReader, output = consoleOutput }: MainOptions = {} ): number {
	const headSummary = env.HEAD_SUMMARY || 'reports/metrics-summary.json';
	const thresholdsPath = env.THRESHOLDS || 'quality-thresholds.json';

	if ( ! reader.exists( headSummary ) ) {
		output.err( annotation( 'error', `Metrics summary not found: ${ headSummary }` ) );
		return 1;
	}

	const thresholds = JSON.parse( reader.read( thresholdsPath ) ) as Thresholds;
	const summary = JSON.parse( reader.read( headSummary ) ) as MetricsSummary;
	return checkMetrics( summary, thresholds, output ) ? 0 : 1;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
