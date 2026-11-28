/**
 * Requires the tagged commit to be on the stable branch.
 *
 *   node .github/scripts/verify-stable.ts
 *
 * Environment: GITHUB_SHA (the tagged commit) and optionally STABLE_REF
 * (default origin/stable). The checkout needs full history.
 */

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput, nodeRunner } from './lib/io.ts';
import type { Output, Runner } from './lib/io.ts';

/** The message shown when the tag is not on stable. */
export const NOT_ON_STABLE_MESSAGE =
	'The tag must point at a commit on stable. Merge the release into stable, then tag the stable commit.';

/**
 * Whether a commit is an ancestor of (or equal to) a ref.
 *
 * @param sha Commit to test.
 * @param ref Ref it must be reachable from.
 * @param run Process runner.
 * @return True when `git merge-base --is-ancestor` exits 0.
 */
export function isAncestor( sha: string, ref: string, run: Runner = nodeRunner ): boolean {
	return run( 'git', [ 'merge-base', '--is-ancestor', sha, ref ] ).status === 0;
}

/** Inputs for main(). */
export interface MainOptions {
	readonly env?: Readonly<Record<string, string | undefined>>;
	readonly run?: Runner;
	readonly output?: Output;
}

/**
 * Checks the tagged commit is on stable.
 *
 * @param options Environment, process runner and output to use.
 * @return The process exit code.
 */
export function main( { env = process.env, run = nodeRunner, output = consoleOutput }: MainOptions = {} ): number {
	const sha = env.GITHUB_SHA;
	if ( ! sha ) {
		output.err( annotation( 'error', 'GITHUB_SHA is not set' ) );
		return 1;
	}
	if ( ! isAncestor( sha, env.STABLE_REF || 'origin/stable', run ) ) {
		output.err( annotation( 'error', NOT_ON_STABLE_MESSAGE ) );
		return 1;
	}
	return 0;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = main();
}
