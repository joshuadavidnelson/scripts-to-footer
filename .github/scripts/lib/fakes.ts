/**
 * Test doubles for the capabilities in io.ts.
 */

import type { Output, Reader, RunResult, Runner } from './io.ts';

/** An Output that records what was written. */
export interface CapturedOutput extends Output {
	readonly stdout: string[];
	readonly stderr: string[];
}

/**
 * Creates an Output that collects lines instead of printing them.
 *
 * @return The capturing output.
 */
export function captureOutput(): CapturedOutput {
	const stdout: string[] = [];
	const stderr: string[] = [];
	return { stdout, stderr, out: ( line ) => void stdout.push( line ), err: ( line ) => void stderr.push( line ) };
}

/**
 * Creates a Reader over an in-memory set of files.
 *
 * @param files File contents keyed by path.
 * @return The reader.
 */
export function memoryReader( files: Readonly<Record<string, string>> ): Reader {
	return {
		exists: ( path ) => Object.hasOwn( files, path ),
		read: ( path ) => {
			const content = files[ path ];
			if ( content === undefined ) {
				throw new Error( `ENOENT: ${ path }` );
			}
			return content;
		},
	};
}

/** A Runner that records its calls and answers from a function. */
export interface RecordingRunner extends Runner {
	readonly calls: Array<{ command: string; args: readonly string[] }>;
}

/**
 * Creates a Runner that records calls and returns canned results.
 *
 * @param answer Maps a call to its result; defaults to success.
 * @return The recording runner.
 */
export function recordingRunner( answer: ( command: string, args: readonly string[] ) => Partial<RunResult> = () => ( {} ) ): RecordingRunner {
	const calls: RecordingRunner[ 'calls' ] = [];
	const runner = ( ( command: string, args: readonly string[] ): RunResult => {
		calls.push( { command, args } );
		return { status: 0, stdout: '', ...answer( command, args ) };
	} ) as RecordingRunner;
	Object.defineProperty( runner, 'calls', { value: calls } );
	return runner;
}
