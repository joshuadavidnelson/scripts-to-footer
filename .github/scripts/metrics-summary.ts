/**
 * Generates the PHPMetrics summaries the Quality workflow uploads.
 *
 *   node .github/scripts/metrics-summary.ts head   # this branch, via composer
 *   node .github/scripts/metrics-summary.ts base   # the base checkout in .base
 *
 * The PR's own phpmetrics binary measures the base sources, so both sides are
 * measured by the same tool and the base never runs code. Paths missing from
 * the base (a file the PR adds) are skipped.
 */

import fs from 'node:fs';

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeRunner } from './lib/io.ts';
import type { Output, Runner } from './lib/io.ts';

/** Summary written for this branch. */
export const HEAD_SUMMARY = 'reports/metrics-summary.json';
/** Summary written for the base branch. */
export const BASE_SUMMARY = 'reports/base-summary.json';
/** Where the base branch is checked out. */
export const BASE_DIR = '.base';
/** The plugin sources PHPMetrics measures. */
export const SOURCE_PATHS: readonly string[] = [ 'scripts-to-footer.php', 'uninstall.php', 'includes' ];

/**
 * Picks the sources that exist in the base checkout.
 *
 * @param exists  Whether a path exists.
 * @param baseDir Directory holding the base checkout.
 * @return The existing paths, prefixed with the base directory.
 */
export function baseSourcePaths( exists: ( p: string ) => boolean, baseDir: string = BASE_DIR ): string[] {
	return SOURCE_PATHS.map( ( p ) => `${ baseDir }/${ p }` ).filter( exists );
}

/**
 * The phpmetrics invocation for the base sources.
 *
 * @param paths The base source paths to measure.
 * @return Arguments for `php`.
 */
export function phpmetricsArgs( paths: readonly string[] ): string[] {
	return [
		'-d',
		'error_reporting=E_ALL & ~E_DEPRECATED',
		'./vendor/bin/phpmetrics',
		'--composer=false',
		`--report-summary-json=${ BASE_SUMMARY }`,
		paths.join( ',' ),
	];
}

/** Capabilities main() needs; tests pass fakes. */
export interface Deps {
	readonly run: Runner;
	readonly exists: ( p: string ) => boolean;
	/** Size in bytes of a file, or 0 when it is absent. */
	readonly size: ( p: string ) => number;
	readonly output: Output;
}

const realDeps: Deps = {
	run: nodeRunner,
	exists: ( p ) => fs.existsSync( p ),
	size: ( p ) => ( fs.existsSync( p ) ? fs.statSync( p ).size : 0 ),
	output: consoleOutput,
};

/**
 * Measures this branch and requires a non-empty summary.
 *
 * @param deps Process, filesystem and output capabilities.
 * @return The process exit code.
 */
export function generateHead( deps: Deps ): number {
	const result = deps.run( 'composer', [ 'run', 'phpmetrics-summary' ], { inherit: true } );
	if ( result.status !== 0 ) {
		return result.status ?? 1;
	}
	if ( deps.size( HEAD_SUMMARY ) === 0 ) {
		deps.output.err( annotation( 'error', 'PHPMetrics produced no summary for this branch.' ) );
		return 1;
	}
	return 0;
}

/**
 * Measures the base checkout, when it has any plugin sources.
 *
 * @param deps Process, filesystem and output capabilities.
 * @return The process exit code.
 */
export function generateBase( deps: Deps ): number {
	const paths = baseSourcePaths( deps.exists );
	if ( paths.length === 0 ) {
		deps.output.out(
			annotation( 'notice', 'The base branch has no plugin sources to measure; the report will omit the comparison.' )
		);
		return 0;
	}
	return deps.run( 'php', phpmetricsArgs( paths ), { inherit: true } ).status ?? 1;
}

/**
 * Runs the `head` or `base` command.
 *
 * @param argv Command-line arguments after the script name.
 * @param deps Process, filesystem and output capabilities.
 * @return The process exit code.
 */
export function main( argv: readonly string[] = process.argv.slice( 2 ), deps: Deps = realDeps ): number {
	switch ( argv[ 0 ] ) {
		case 'head':
			return generateHead( deps );
		case 'base':
			return generateBase( deps );
		default:
			deps.output.err( annotation( 'error', 'Usage: metrics-summary.ts <head|base>' ) );
			return 1;
	}
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
