/**
 * The Quality workflow's report section and its final gate.
 *
 *   node .github/scripts/quality-report.ts write   # env: PHPCS, PHPSTAN, PHPMD
 *   node .github/scripts/quality-report.ts check   # reads reports/quality.json
 *
 * `write` records each tool's step outcome as the report-quality artifact the
 * PR report renders. `check` runs after the tools (which are allowed to fail
 * individually so every result is reported) and fails the job if any did.
 */

import fs from 'node:fs';
import path from 'node:path';

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeReader } from './lib/io.ts';
import type { Output, Reader } from './lib/io.ts';
import type { QualityReport } from './lib/types.ts';
import { QUALITY_CHECKS } from './report/quality-section.ts';

/** Where the report section is written, relative to the repository root. */
export const QUALITY_JSON = 'reports/quality.json';

/**
 * Builds the report-quality artifact content from the step outcomes.
 *
 * @param env Environment holding PHPCS, PHPSTAN and PHPMD outcomes.
 * @return The artifact object, one `{ outcome }` per tool.
 */
export function buildQualityReport( env: Readonly<Record<string, string | undefined>> ): QualityReport {
	const report: QualityReport = {};
	for ( const [ key ] of QUALITY_CHECKS ) {
		report[ key ] = { outcome: env[ key.toUpperCase() ] ?? '' };
	}
	return report;
}

/**
 * Formats the failure message listing every tool's outcome.
 *
 * @param report The report-quality artifact.
 * @return The message, e.g. "PHPCS: failure, PHPStan: success, PHPMD: success".
 */
export function summarizeOutcomes( report: QualityReport ): string {
	return QUALITY_CHECKS.map( ( [ key, label ] ) => `${ label }: ${ report[ key ]?.outcome ?? '' }` ).join( ', ' );
}

/**
 * Whether any tool in the report failed.
 *
 * @param report The report-quality artifact.
 * @return True when at least one outcome is "failure".
 */
export function anyFailed( report: QualityReport ): boolean {
	return QUALITY_CHECKS.some( ( [ key ] ) => report[ key ]?.outcome === 'failure' );
}

/** Inputs for main(). */
export interface MainOptions {
	readonly argv?: readonly string[];
	readonly env?: Readonly<Record<string, string | undefined>>;
	readonly reader?: Reader;
	readonly write?: ( file: string, body: string ) => void;
	readonly output?: Output;
}

/**
 * Runs the `write` or `check` command.
 *
 * @param options Arguments, environment, filesystem and output to use.
 * @return The process exit code.
 */
export function main( {
	argv = process.argv.slice( 2 ),
	env = process.env,
	reader = nodeReader,
	write = ( file, body ) => {
		fs.mkdirSync( path.dirname( file ), { recursive: true } );
		fs.writeFileSync( file, body );
	},
	output = consoleOutput,
}: MainOptions = {} ): number {
	const [ command ] = argv;

	if ( command === 'write' ) {
		write( QUALITY_JSON, `${ JSON.stringify( buildQualityReport( env ), null, 2 ) }\n` );
		return 0;
	}

	if ( command === 'check' ) {
		if ( ! reader.exists( QUALITY_JSON ) ) {
			output.err( annotation( 'error', `${ QUALITY_JSON } not found: the report section was not written.` ) );
			return 1;
		}
		const report = JSON.parse( reader.read( QUALITY_JSON ) ) as QualityReport;
		if ( anyFailed( report ) ) {
			output.err( annotation( 'error', summarizeOutcomes( report ) ) );
			return 1;
		}
		return 0;
	}

	output.err( annotation( 'error', 'Usage: quality-report.ts <write|check>' ) );
	return 1;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
