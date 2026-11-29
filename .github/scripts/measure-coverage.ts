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
 * reports/coverage/php-base-clover.xml. A base without the
 * phpunit:coverage-clover script predates the test suite, so it is skipped
 * with a notice and the PR report shows this branch's numbers alone.
 *
 * Needs `npm ci --omit=dev` first.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import * as core from '@actions/core';

/** The Composer script that writes the clover report. */
export const CLOVER_SCRIPT = 'phpunit:coverage-clover';

/** What measure() needs from Composer and the filesystem. */
export interface Steps {
	/** Runs Composer in the project directory; true when it exits 0. */
	readonly composer: ( args: readonly string[] ) => boolean;
	/** The output of `composer run-script --list`, or null when it fails. */
	readonly listScripts: () => string | null;
	/** Whether a file exists and is not empty. */
	readonly hasContent: ( file: string ) => boolean;
	/** Copies a file, creating the destination directory. */
	readonly copy: ( from: string, to: string ) => void;
}

/** How a measurement ended. */
export type Outcome =
	| { readonly status: 'copied'; readonly to: string }
	| { readonly status: 'skipped'; readonly message: string }
	| { readonly status: 'failed'; readonly message: string };

/**
 * Whether `composer run-script --list` output names the clover script.
 *
 * @param list The command's output.
 * @return True when one line's first word is exactly the script name.
 */
export function listsCloverScript( list: string ): boolean {
	return list.split( '\n' ).some( ( line ) => line.trim().split( /\s+/ )[ 0 ] === CLOVER_SCRIPT );
}

/**
 * Measures one Composer project and copies its clover report.
 *
 * @param dir   The Composer project directory.
 * @param base  Whether it is the PR's base branch.
 * @param steps Composer and filesystem operations.
 * @return The outcome.
 */
export function measure( dir: string, base: boolean, steps: Steps ): Outcome {
	const which = base ? 'the base branch' : 'this branch';

	if ( base ) {
		const list = steps.listScripts();
		if ( list === null || ! listsCloverScript( list ) ) {
			return { status: 'skipped', message: `The base branch has no ${ CLOVER_SCRIPT } script; the report will omit the coverage comparison.` };
		}
		if ( ! steps.composer( [ 'install', '--no-interaction', '--no-progress', '--prefer-dist' ] ) ) {
			return { status: 'failed', message: `composer install failed for ${ which }.` };
		}
	}

	if ( ! steps.composer( [ CLOVER_SCRIPT ] ) ) {
		return { status: 'failed', message: `The unit suite failed for ${ which }.` };
	}

	const clover = path.join( dir, 'coverage/php-clover.xml' );
	if ( ! steps.hasContent( clover ) ) {
		return { status: 'failed', message: `PHPUnit wrote no clover report for ${ which } (${ clover }).` };
	}

	const to = path.join( 'reports/coverage', base ? 'php-base-clover.xml' : 'php-clover.xml' );
	steps.copy( clover, to );
	return { status: 'copied', to };
}

if ( import.meta.main ) {
	const [ flag, baseDir ] = process.argv.slice( 2 );
	const base = flag === '--base';
	const dir = base ? baseDir : '.';

	if ( ( flag !== undefined && ! base ) || dir === undefined || dir === '' ) {
		core.setFailed( 'Usage: measure-coverage.ts [--base <dir>]' );
	} else {
		const composer = ( args: readonly string[], inherit = true ) =>
			spawnSync( 'composer', [ `--working-dir=${ dir }`, ...args ], { encoding: 'utf8', stdio: inherit ? 'inherit' : [ 'ignore', 'pipe', 'inherit' ] } );

		const outcome = measure( dir, base, {
			composer: ( args ) => composer( args ).status === 0,
			listScripts: () => {
				const result = composer( [ 'run-script', '--list', '--no-interaction' ], false );
				return result.status === 0 ? result.stdout : null;
			},
			hasContent: ( file ) => fs.existsSync( file ) && fs.statSync( file ).size > 0,
			copy: ( from, to ) => {
				fs.mkdirSync( path.dirname( to ), { recursive: true } );
				fs.copyFileSync( from, to );
			},
		} );

		if ( outcome.status === 'copied' ) {
			core.info( `Copied the clover report to ${ outcome.to }` );
		} else if ( outcome.status === 'skipped' ) {
			core.notice( outcome.message );
		} else {
			core.setFailed( outcome.message );
		}
	}
}
