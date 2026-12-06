/**
 * Runs the PHP unit suite with coverage and copies its clover report to
 * reports/coverage/php-clover.xml, where the PR report and the stable
 * coverage artifact read it. A failed suite or a missing or empty report
 * fails the step.
 *
 *   node .github/scripts/measure-coverage.ts
 *
 * Needs `npm ci --omit=dev` first.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import * as core from '@actions/core';

/** The Composer script that writes the clover report. */
export const CLOVER_SCRIPT = 'phpunit:coverage-clover';

/** Where PHPUnit writes the clover report. */
export const CLOVER_FILE = 'coverage/php-clover.xml';

/** Where the report is copied for the CI artifacts. */
export const REPORT_FILE = 'reports/coverage/php-clover.xml';

/** What measure() needs from Composer and the filesystem. */
export interface Steps {
	/** Runs a Composer script; true when it exits 0. */
	readonly composer: ( script: string ) => boolean;
	/** Whether a file exists and is not empty. */
	readonly hasContent: ( file: string ) => boolean;
	/** Copies a file, creating the destination directory. */
	readonly copy: ( from: string, to: string ) => void;
}

/** How a measurement ended. */
export type Outcome =
	| { readonly status: 'copied'; readonly to: string }
	| { readonly status: 'failed'; readonly message: string };

/**
 * Measures coverage and copies the clover report.
 *
 * @param steps Composer and filesystem operations.
 * @return The outcome.
 */
export function measure( steps: Steps ): Outcome {
	if ( ! steps.composer( CLOVER_SCRIPT ) ) {
		return { status: 'failed', message: 'The unit suite failed.' };
	}

	if ( ! steps.hasContent( CLOVER_FILE ) ) {
		return { status: 'failed', message: `PHPUnit wrote no clover report (${ CLOVER_FILE }).` };
	}

	steps.copy( CLOVER_FILE, REPORT_FILE );
	return { status: 'copied', to: REPORT_FILE };
}

if ( import.meta.main ) {
	const outcome = measure( {
		composer: ( script ) => spawnSync( 'composer', [ script ], { stdio: 'inherit' } ).status === 0,
		hasContent: ( file ) => fs.existsSync( file ) && fs.statSync( file ).size > 0,
		copy: ( from, to ) => {
			fs.mkdirSync( path.dirname( to ), { recursive: true } );
			fs.copyFileSync( from, to );
		},
	} );

	if ( outcome.status === 'copied' ) {
		core.info( `Copied the clover report to ${ outcome.to }` );
	} else {
		core.setFailed( outcome.message );
	}
}
