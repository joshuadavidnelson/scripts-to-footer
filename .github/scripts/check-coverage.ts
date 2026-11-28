/**
 * Fails the build when PHP coverage drops below the floors in
 * quality-thresholds.json.
 *
 * Run as a CI step after the test suite has written its clover report:
 *
 *   node .github/scripts/check-coverage.ts
 *
 * Reads PHP_CLOVER (default coverage/php-clover.xml) and THRESHOLDS
 * (default quality-thresholds.json).
 */

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeReader } from './lib/io.ts';
import type { Output, Reader } from './lib/io.ts';
import type { Thresholds } from './lib/types.ts';
import { checkFloors, parseClover } from './coverage.ts';
import type { FloorResult } from './coverage.ts';

/**
 * Formats one checkFloors() result as a single readable output line.
 *
 * @param result One entry from checkFloors().
 * @return The line to print.
 */
export function formatResult( result: FloorResult ): string {
	const { metric, pct, floor, ok } = result;
	if ( pct === null ) {
		return `PHP ${ metric }: n/a — not measured`;
	}
	return `PHP ${ metric }: ${ pct.toFixed( 2 ) }% (floor ${ floor }%) ${ ok ? 'OK' : 'FAIL' }`;
}

/**
 * Checks a clover report against the PHP floors.
 *
 * @param cloverXml  Clover XML contents.
 * @param thresholds Parsed quality-thresholds.json.
 * @param output     Where to write the per-metric lines and annotations.
 * @return Whether every floor passed.
 */
export function checkCoverage( cloverXml: string, thresholds: Thresholds, output: Output ): boolean {
	const actual = parseClover( cloverXml );

	let ok = true;
	for ( const result of checkFloors( actual, thresholds.coverage?.php ?? {} ) ) {
		output.out( formatResult( result ) );
		if ( ! result.ok ) {
			ok = false;
			output.err( annotation( 'error', `PHP ${ result.metric } is ${ result.pct }% (floor ${ result.floor }%)` ) );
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
 * Reads the report and thresholds named by the environment and checks them.
 *
 * @param options Environment, filesystem and output to use.
 * @return The process exit code.
 */
export function main( { env = process.env, reader = nodeReader, output = consoleOutput }: MainOptions = {} ): number {
	const phpClover = env.PHP_CLOVER || 'coverage/php-clover.xml';
	const thresholdsPath = env.THRESHOLDS || 'quality-thresholds.json';

	// A missing report means the test step never ran, or ran and silently
	// failed to write it. Skipping the check would let a broken pipeline
	// report green, so it is a hard failure.
	if ( ! reader.exists( phpClover ) ) {
		output.err( annotation( 'error', `PHP coverage file not found: ${ phpClover }` ) );
		return 1;
	}

	const thresholds = JSON.parse( reader.read( thresholdsPath ) ) as Thresholds;
	return checkCoverage( reader.read( phpClover ), thresholds, output ) ? 0 : 1;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
