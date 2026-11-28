/**
 * Fails when the committed translation template is stale.
 *
 * Regenerates the template with WP-CLI and compares the set of source strings
 * (the `msgid` lines) with the committed file. Reference comments and
 * headers are ignored, so only a change to the translatable strings counts.
 *
 *   node .github/scripts/check-pot.ts <slug>
 *
 * The committed template is languages/<slug>.pot. Environment: RUNNER_TEMP
 * (scratch directory, default the OS temp directory).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeRunner } from './lib/io.ts';
import type { Output, Runner } from './lib/io.ts';

/** Where the WP-CLI phar is downloaded from. */
export const WP_CLI_PHAR_URL = 'https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar';

/** The difference between two sets of source strings. */
export interface MsgidDiff {
	/** Strings in the committed template but not the fresh one. */
	readonly removed: string[];
	/** Strings in the fresh template but not the committed one. */
	readonly added: string[];
}

/**
 * Extracts the unique, sorted `msgid` lines of a template.
 *
 * @param pot Template contents.
 * @return The `msgid "..."` lines, de-duplicated and sorted.
 */
export function extractMsgids( pot: string ): string[] {
	return [ ...new Set( pot.split( '\n' ).filter( ( line ) => line.startsWith( 'msgid ' ) ) ) ].sort();
}

/**
 * Compares two templates by their source strings.
 *
 * @param committed The committed template.
 * @param fresh     The freshly generated template.
 * @return The strings only in one side or the other.
 */
export function diffMsgids( committed: string, fresh: string ): MsgidDiff {
	const before = extractMsgids( committed );
	const after = extractMsgids( fresh );
	const beforeSet = new Set( before );
	const afterSet = new Set( after );
	return {
		removed: before.filter( ( line ) => ! afterSet.has( line ) ),
		added: after.filter( ( line ) => ! beforeSet.has( line ) ),
	};
}

/**
 * Whether a diff has no differences.
 *
 * @param diff Result of diffMsgids.
 * @return True when the templates have the same source strings.
 */
export function isFresh( diff: MsgidDiff ): boolean {
	return diff.removed.length === 0 && diff.added.length === 0;
}

/**
 * Formats a diff for the log, `-` for strings the committed file has and the
 * fresh one lacks, `+` for the reverse.
 *
 * @param diff        Result of diffMsgids.
 * @param committedAs Label for the committed file.
 * @param freshAs     Label for the fresh file.
 * @return Lines to print.
 */
export function formatDiff( diff: MsgidDiff, committedAs: string, freshAs: string ): string[] {
	return [ `--- ${ committedAs }`, `+++ ${ freshAs }`, ...diff.removed.map( ( l ) => `-${ l }` ), ...diff.added.map( ( l ) => `+${ l }` ) ];
}

/**
 * The message shown when the template is stale.
 *
 * @param potFile The committed template path.
 * @param slug    The plugin slug.
 * @return The annotation message.
 */
export function staleMessage( potFile: string, slug: string ): string {
	return `${ potFile } is stale. Run \`wp i18n make-pot . ${ potFile } --slug=${ slug }\` and commit the result.`;
}

/** Capabilities the check needs; tests pass fakes. */
export interface Deps {
	readonly fetch: ( url: string ) => Promise<{ ok: boolean; status: number; arrayBuffer: () => Promise<ArrayBuffer> }>;
	readonly run: Runner;
	readonly readFile: ( file: string ) => string;
	readonly writeFile: ( file: string, data: Uint8Array ) => void;
	readonly output: Output;
}

const realDeps: Deps = {
	fetch: ( url ) => fetch( url ),
	run: nodeRunner,
	readFile: ( file ) => fs.readFileSync( file, 'utf8' ),
	writeFile: ( file, data ) => fs.writeFileSync( file, data ),
	output: consoleOutput,
};

/**
 * Regenerates the template and compares it with the committed one.
 *
 * @param slug    The plugin slug.
 * @param tempDir Scratch directory for the phar and the fresh template.
 * @param deps    Network, process, filesystem and output capabilities.
 * @return The process exit code.
 */
export async function checkPot( slug: string, tempDir: string, deps: Deps ): Promise<number> {
	const pharPath = path.join( tempDir, 'wp-cli.phar' );
	const freshPath = path.join( tempDir, 'fresh.pot' );
	const potFile = `languages/${ slug }.pot`;

	// A non-2xx response must fail here, rather than reaching php and
	// surfacing as a baffling parse error.
	const response = await deps.fetch( WP_CLI_PHAR_URL );
	if ( ! response.ok ) {
		deps.output.err( annotation( 'error', `Could not download WP-CLI (HTTP ${ response.status }): ${ WP_CLI_PHAR_URL }` ) );
		return 1;
	}
	deps.writeFile( pharPath, new Uint8Array( await response.arrayBuffer() ) );

	const made = deps.run( 'php', [ pharPath, 'i18n', 'make-pot', '.', freshPath, `--slug=${ slug }` ], { inherit: true } );
	if ( made.status !== 0 ) {
		return made.status ?? 1;
	}

	const diff = diffMsgids( deps.readFile( potFile ), deps.readFile( freshPath ) );
	if ( ! isFresh( diff ) ) {
		formatDiff( diff, 'committed-msgids', 'fresh-msgids' ).forEach( deps.output.out );
		deps.output.err( annotation( 'error', staleMessage( potFile, slug ) ) );
		return 1;
	}
	return 0;
}

/**
 * Runs the check for the slug given on the command line.
 *
 * @param argv Command-line arguments after the script name.
 * @param env  Environment variables.
 * @param deps Capabilities to use.
 * @return The process exit code.
 */
export async function main(
	argv: readonly string[] = process.argv.slice( 2 ),
	env: Readonly<Record<string, string | undefined>> = process.env,
	deps: Deps = realDeps
): Promise<number> {
	const [ slug ] = argv;
	if ( ! slug ) {
		deps.output.err( annotation( 'error', 'Usage: check-pot.ts <slug>' ) );
		return 1;
	}
	return checkPot( slug, env.RUNNER_TEMP || os.tmpdir(), deps );
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = await main();
}
