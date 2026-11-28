/**
 * Runs the PHP unit suite with coverage and copies its clover report to where
 * the PR report reads it.
 *
 *   node .github/scripts/measure-coverage.ts               # this branch
 *   node .github/scripts/measure-coverage.ts --base .base  # the PR's base branch
 *
 * This branch's report goes to reports/coverage/php-clover.xml, and a missing
 * or empty report fails the step. With --base the Composer project in that
 * directory is installed and measured, and its report goes to
 * reports/coverage/php-base-clover.xml. A base that has no
 * phpunit:coverage-clover script predates the test suite, so it is skipped
 * with a notice and the PR report shows this branch's numbers alone.
 *
 * Environment: REPORT_DIR (default reports/coverage).
 */

import fs from 'node:fs';
import path from 'node:path';

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeRunner } from './lib/io.ts';
import type { Output, Runner } from './lib/io.ts';

/** The Composer script that writes the clover report. */
export const CLOVER_SCRIPT = 'phpunit:coverage-clover';

/** Where the Composer script writes the report, relative to its project. */
export const CLOVER_PATH = 'coverage/php-clover.xml';

/** The filesystem operations this script needs. */
export interface Files {
	/** Whether a file exists and is not empty. */
	readonly hasContent: ( file: string ) => boolean;
	/** Copies a file, creating the destination directory. */
	readonly copy: ( from: string, to: string ) => void;
}

/** The node:fs-backed Files. */
export const nodeFiles: Files = {
	hasContent: ( file ) => fs.existsSync( file ) && fs.statSync( file ).size > 0,
	copy: ( from, to ) => {
		fs.mkdirSync( path.dirname( to ), { recursive: true } );
		fs.copyFileSync( from, to );
	},
};

/** What to measure, parsed from the command line. */
export interface Target {
	/** The Composer project directory. */
	readonly dir: string;
	/** Whether this is the PR's base branch. */
	readonly base: boolean;
}

/**
 * Parses the command line.
 *
 * @param argv Arguments after the script name.
 * @return The target, or an error message.
 */
export function parseArgs( argv: readonly string[] ): Target | string {
	if ( argv.length === 0 ) {
		return { dir: '.', base: false };
	}
	if ( argv[ 0 ] === '--base' && argv.length === 2 && argv[ 1 ] ) {
		return { dir: argv[ 1 ], base: true };
	}
	return `Usage: measure-coverage.ts [--base <dir>] (got: ${ argv.join( ' ' ) })`;
}

/**
 * Runs Composer in a project directory, passing its output through.
 *
 * @param dir  The Composer project directory.
 * @param args Composer arguments.
 * @param run  Process runner.
 * @return Whether Composer exited 0.
 */
function composer( dir: string, args: readonly string[], run: Runner ): boolean {
	return run( 'composer', [ `--working-dir=${ dir }`, ...args ], { inherit: true } ).status === 0;
}

/**
 * Whether the Composer project defines the clover script.
 *
 * @param dir The Composer project directory.
 * @param run Process runner.
 * @return True when `composer run-script --list` names it.
 */
export function hasCloverScript( dir: string, run: Runner = nodeRunner ): boolean {
	const result = run( 'composer', [ `--working-dir=${ dir }`, 'run-script', '--list', '--no-interaction' ] );
	return result.status === 0 && result.stdout.split( '\n' ).some( ( line ) => line.trim().split( /\s+/ )[ 0 ] === CLOVER_SCRIPT );
}

/** Inputs for main(). */
export interface MainOptions {
	readonly argv?: readonly string[];
	readonly env?: Readonly<Record<string, string | undefined>>;
	readonly run?: Runner;
	readonly files?: Files;
	readonly output?: Output;
}

/**
 * Measures coverage for this branch or the base branch.
 *
 * @param options Arguments, environment, process runner, filesystem and output to use.
 * @return The process exit code.
 */
export function main( {
	argv = process.argv.slice( 2 ),
	env = process.env,
	run = nodeRunner,
	files = nodeFiles,
	output = consoleOutput,
}: MainOptions = {} ): number {
	const target = parseArgs( argv );
	if ( typeof target === 'string' ) {
		output.err( annotation( 'error', target ) );
		return 1;
	}

	const which = target.base ? 'the base branch' : 'this branch';
	const destination = path.join( env.REPORT_DIR || 'reports/coverage', target.base ? 'php-base-clover.xml' : 'php-clover.xml' );

	if ( target.base ) {
		if ( ! hasCloverScript( target.dir, run ) ) {
			output.out( annotation( 'notice', `The base branch has no ${ CLOVER_SCRIPT } script; the report will omit the coverage comparison.` ) );
			return 0;
		}
		if ( ! composer( target.dir, [ 'install', '--no-interaction', '--no-progress', '--prefer-dist' ], run ) ) {
			output.err( annotation( 'error', `composer install failed for ${ which }.` ) );
			return 1;
		}
	}

	if ( ! composer( target.dir, [ CLOVER_SCRIPT ], run ) ) {
		output.err( annotation( 'error', `The unit suite failed for ${ which }.` ) );
		return 1;
	}

	const clover = path.join( target.dir, CLOVER_PATH );
	if ( ! files.hasContent( clover ) ) {
		output.err( annotation( 'error', `PHPUnit wrote no clover report for ${ which } (${ clover }).` ) );
		return 1;
	}

	files.copy( clover, destination );
	output.out( `Copied ${ clover } to ${ destination }` );
	return 0;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
