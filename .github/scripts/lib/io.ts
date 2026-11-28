/**
 * The small set of side-effecting capabilities the CLIs take as arguments, so
 * tests can pass fakes instead of touching the real filesystem or console.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

/** Where a script writes its human-readable output. */
export interface Output {
	/** Writes a line to stdout. */
	readonly out: ( line: string ) => void;
	/** Writes a line to stderr. */
	readonly err: ( line: string ) => void;
}

/** The console-backed Output the CLIs use. */
export const consoleOutput: Output = {
	out: ( line ) => console.log( line ),
	err: ( line ) => console.error( line ),
};

/** The read side of the filesystem. */
export interface Reader {
	/** Whether a path exists. */
	readonly exists: ( path: string ) => boolean;
	/** Reads a UTF-8 text file. */
	readonly read: ( path: string ) => string;
}

/** The filesystem-backed Reader. */
export const nodeReader: Reader = {
	exists: ( path ) => fs.existsSync( path ),
	read: ( path ) => fs.readFileSync( path, 'utf8' ),
};

/** Outcome of running a child process. */
export interface RunResult {
	/** Exit status, or null when the process could not be started or was killed. */
	readonly status: number | null;
	/** Captured stdout (empty when output was inherited). */
	readonly stdout: string;
}

/** Options for a Runner call. */
export interface RunOptions {
	/** Pass the child's stdio through to this process instead of capturing stdout. */
	readonly inherit?: boolean;
}

/** Runs a command without a shell. */
export type Runner = ( command: string, args: readonly string[], options?: RunOptions ) => RunResult;

/** The child_process-backed Runner. */
export const nodeRunner: Runner = ( command, args, options = {} ) => {
	const result = spawnSync( command, [ ...args ], {
		encoding: 'utf8',
		stdio: options.inherit ? 'inherit' : [ 'ignore', 'pipe', 'inherit' ],
	} );
	return { status: result.status, stdout: result.stdout ?? '' };
};
