/**
 * Keeps the workflows thin: every `run:` step is at most a few lines and
 * `actions/github-script` is not used. Anything longer belongs in a tested
 * script under .github/scripts/.
 *
 *   node .github/scripts/check-workflows.ts [--inventory]
 *
 * Environment: WORKFLOWS_DIR (default .github/workflows). With --inventory
 * every `run:` block is listed, not only the offenders.
 */

import fs from 'node:fs';
import path from 'node:path';

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput } from './lib/io.ts';
import type { Output } from './lib/io.ts';

/** The most lines a `run:` block may have. */
export const MAX_RUN_LINES = 3;

/** One `run:` step found in a workflow file. */
export interface RunBlock {
	readonly file: string;
	/** 1-based line of the `run:` key. */
	readonly line: number;
	/** Number of non-blank command lines. */
	readonly lines: number;
	/** First command line, for display. */
	readonly first: string;
}

/**
 * Finds the `run:` blocks in a workflow's text. A line-based reading is
 * enough here: a block scalar (`|` or `>`) is every following line indented
 * deeper than the key, and a plain value is one line.
 *
 * @param file Display name of the workflow file.
 * @param text The workflow's YAML text.
 * @return The run blocks in file order.
 */
export function findRunBlocks( file: string, text: string ): RunBlock[] {
	const lines = text.split( '\n' );
	const blocks: RunBlock[] = [];

	lines.forEach( ( raw, index ) => {
		const match = /^(\s*)(?:- )?run:\s*(.*)$/.exec( raw );
		if ( ! match ) {
			return;
		}
		const keyIndent = ( match[ 1 ] ?? '' ).length + ( raw.trimStart().startsWith( '- ' ) ? 2 : 0 );
		const value = ( match[ 2 ] ?? '' ).trim();

		if ( ! /^[|>][+-]?\d*$/.test( value ) ) {
			blocks.push( { file, line: index + 1, lines: 1, first: value } );
			return;
		}

		const body: string[] = [];
		for ( const next of lines.slice( index + 1 ) ) {
			if ( next.trim() !== '' && next.length - next.trimStart().length <= keyIndent ) {
				break;
			}
			body.push( next );
		}
		const commands = body.filter( ( l ) => l.trim() !== '' );
		blocks.push( { file, line: index + 1, lines: commands.length, first: ( commands[ 0 ] ?? '' ).trim() } );
	} );

	return blocks;
}

/**
 * Whether a workflow uses actions/github-script.
 *
 * @param text The workflow's YAML text.
 * @return True when a step uses it.
 */
export function usesGithubScript( text: string ): boolean {
	return /^\s*(?:- )?uses:\s*["']?actions\/github-script@/m.test( text );
}

/**
 * Lists what breaks the thin-workflow rules.
 *
 * @param workflows Workflow file names and their text.
 * @param max       The most lines a run block may have.
 * @return One message per offending run block or file.
 */
export function findViolations( workflows: ReadonlyArray<readonly [ string, string ]>, max: number = MAX_RUN_LINES ): string[] {
	const violations: string[] = [];
	for ( const [ file, text ] of workflows ) {
		for ( const block of findRunBlocks( file, text ) ) {
			if ( block.lines > max ) {
				violations.push( `${ file }:${ block.line }: run block has ${ block.lines } lines (max ${ max }); move it into .github/scripts/` );
			}
		}
		if ( usesGithubScript( text ) ) {
			violations.push( `${ file }: uses actions/github-script; move the logic into .github/scripts/` );
		}
	}
	return violations;
}

/** Inputs for main(). */
export interface MainOptions {
	readonly argv?: readonly string[];
	readonly env?: Readonly<Record<string, string | undefined>>;
	readonly output?: Output;
}

/**
 * Checks every workflow in the workflows directory.
 *
 * @param options Arguments, environment and output to use.
 * @return The process exit code.
 */
export function main( { argv = process.argv.slice( 2 ), env = process.env, output = consoleOutput }: MainOptions = {} ): number {
	const dir = env.WORKFLOWS_DIR || '.github/workflows';
	const workflows = fs
		.readdirSync( dir )
		.filter( ( name ) => /\.ya?ml$/.test( name ) )
		.sort()
		.map( ( name ) => [ name, fs.readFileSync( path.join( dir, name ), 'utf8' ) ] as const );

	if ( argv.includes( '--inventory' ) ) {
		for ( const [ file, text ] of workflows ) {
			for ( const block of findRunBlocks( file, text ) ) {
				output.out( `${ file }:${ block.line }\t${ block.lines } line${ block.lines === 1 ? '' : 's' }\t${ block.first }` );
			}
		}
	}

	const violations = findViolations( workflows );
	violations.forEach( ( message ) => output.err( annotation( 'error', message ) ) );
	return violations.length === 0 ? 0 : 1;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
