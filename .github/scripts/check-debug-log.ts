/**
 * Scans a WordPress debug.log for PHP diagnostics after an end-to-end run.
 *
 *   node .github/scripts/check-debug-log.ts
 *
 * Environment: DEBUG_LOG (default artifacts/debug.log), LEG (a label for the
 * matrix leg, shown in annotations) and PLUGIN_PATH (default
 * /plugins/scripts-to-footer/, the path fragment that marks a line as coming
 * from the plugin).
 *
 * Warnings, deprecations and notices only annotate, so a green run still
 * surfaces them; a PHP fatal error fails the step.
 */

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeReader } from './lib/io.ts';
import type { Output, Reader } from './lib/io.ts';

/** The path fragment that marks a log line as coming from this plugin. */
export const DEFAULT_PLUGIN_PATH = '/plugins/scripts-to-footer/';

/** What the scan found, as unique lines with the log's timestamp prefix removed. */
export interface DebugLogFindings {
	/** Diagnostics raised from the plugin's own files. */
	readonly plugin: string[];
	/** Diagnostics from core, themes or fixtures. */
	readonly other: string[];
	/** PHP fatal errors. */
	readonly fatal: string[];
}

const DIAGNOSTIC = /PHP (Warning|Deprecated|Notice)/;
const FATAL = 'PHP Fatal error';
const TIMESTAMP = /^\[[^\]]*\] /;

/**
 * Sorts and de-duplicates lines.
 *
 * @param lines Lines to normalise.
 * @return Unique lines in sorted order.
 */
function uniqueSorted( lines: readonly string[] ): string[] {
	return [ ...new Set( lines ) ].sort();
}

/**
 * Classifies the lines of a debug log.
 *
 * @param log        The debug.log contents.
 * @param pluginPath Path fragment that marks a line as the plugin's.
 * @return The unique plugin, other and fatal lines.
 */
export function scanDebugLog( log: string, pluginPath: string = DEFAULT_PLUGIN_PATH ): DebugLogFindings {
	const lines = log.split( '\n' );
	const diagnostics = lines.filter( ( line ) => DIAGNOSTIC.test( line ) );
	return {
		plugin: uniqueSorted( diagnostics.filter( ( line ) => line.includes( pluginPath ) ).map( ( line ) => line.replace( TIMESTAMP, '' ) ) ),
		other: uniqueSorted( diagnostics.filter( ( line ) => ! line.includes( pluginPath ) ).map( ( line ) => line.replace( TIMESTAMP, '' ) ) ),
		fatal: uniqueSorted( lines.filter( ( line ) => line.includes( FATAL ) ) ),
	};
}

/** How many lines of each kind are listed. */
export const LIST_LIMITS = { plugin: 40, other: 20, fatal: 20 } as const;

/**
 * Reports the findings as annotations and listings.
 *
 * @param findings What scanDebugLog found.
 * @param leg      Label for the matrix leg.
 * @param output   Where to write.
 * @return Whether the log is free of fatal errors.
 */
export function reportFindings( findings: DebugLogFindings, leg: string, output: Output ): boolean {
	const prefix = leg ? `${ leg }: ` : '';

	if ( findings.plugin.length > 0 ) {
		output.out(
			annotation( 'warning', `${ prefix }scripts-to-footer logged PHP diagnostics; see the debug.log artifact.`, 'Plugin PHP diagnostics' )
		);
		findings.plugin.slice( 0, LIST_LIMITS.plugin ).forEach( output.out );
	}

	if ( findings.other.length > 0 ) {
		output.out(
			annotation( 'warning', `${ prefix }core, theme or fixture code logged PHP diagnostics; see the debug.log artifact.`, 'Other PHP diagnostics' )
		);
		findings.other.slice( 0, LIST_LIMITS.other ).forEach( output.out );
	}

	if ( findings.fatal.length > 0 ) {
		output.out( annotation( 'error', 'A PHP fatal error was logged during the run.', 'PHP fatal' ) );
		findings.fatal.slice( 0, LIST_LIMITS.fatal ).forEach( output.out );
		return false;
	}
	return true;
}

/** Inputs for main(). */
export interface MainOptions {
	readonly env?: Readonly<Record<string, string | undefined>>;
	readonly reader?: Reader;
	readonly output?: Output;
}

/**
 * Scans the debug log named by the environment.
 *
 * @param options Environment, filesystem and output to use.
 * @return The process exit code.
 */
export function main( { env = process.env, reader = nodeReader, output = consoleOutput }: MainOptions = {} ): number {
	const logPath = env.DEBUG_LOG || 'artifacts/debug.log';

	const log = reader.exists( logPath ) ? reader.read( logPath ) : '';
	if ( log === '' ) {
		output.out( 'debug.log is empty: nothing was logged.' );
		return 0;
	}

	return reportFindings( scanDebugLog( log, env.PLUGIN_PATH || DEFAULT_PLUGIN_PATH ), env.LEG ?? '', output ) ? 0 : 1;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
