/**
 * Requires the CI workflows to have passed on the tagged commit.
 *
 *   node .github/scripts/verify-ci-runs.ts
 *
 * Environment: GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_SHA and optionally
 * GITHUB_API_URL (default https://api.github.com). The token needs
 * `actions: read`.
 */

import { annotation } from './lib/annotations.ts';
import { isMain } from './lib/entrypoint.ts';
import { consoleOutput } from './lib/io.ts';
import type { Output } from './lib/io.ts';

/**
 * Named workflows rather than a check-run count: the count changes every
 * time a matrix leg is added, and a stale threshold silently lets a tag
 * through on partial CI.
 */
export const REQUIRED: readonly string[] = [ 'CI', 'E2E Tests', 'WP Plugin Check' ];

/** The parts of a workflow run this check reads. */
export interface WorkflowRun {
	readonly name: string | null;
	readonly status: string | null;
	readonly conclusion: string | null;
	readonly created_at?: string;
}

/** The subset of `fetch` the API client uses. */
export type FetchLike = ( url: string, init: { headers: Record<string, string> } ) => Promise<{
	ok: boolean;
	status: number;
	statusText?: string;
	json: () => Promise<unknown>;
}>;

/** Where and how to reach the GitHub API. */
export interface ApiConfig {
	readonly fetch: FetchLike;
	readonly apiUrl: string;
	readonly repository: string;
	readonly token: string;
}

/** Runs requested per page; the API maximum. */
export const PER_PAGE = 100;

/**
 * Lists every workflow run for a commit, following pagination.
 *
 * @param config API access.
 * @param sha    Commit SHA to list runs for.
 * @return All runs, in the order the API returned them (newest first).
 * @throws {Error} When the API answers with a non-2xx status or an unexpected body.
 */
export async function listRunsForSha( config: ApiConfig, sha: string ): Promise<WorkflowRun[]> {
	const runs: WorkflowRun[] = [];
	for ( let page = 1; ; page++ ) {
		const url = `${ config.apiUrl }/repos/${ config.repository }/actions/runs?head_sha=${ encodeURIComponent( sha ) }&per_page=${ PER_PAGE }&page=${ page }`;
		const response = await config.fetch( url, {
			headers: {
				Accept: 'application/vnd.github+json',
				Authorization: `Bearer ${ config.token }`,
				'X-GitHub-Api-Version': '2022-11-28',
			},
		} );
		if ( ! response.ok ) {
			throw new Error( `GitHub API request failed: ${ response.status } ${ response.statusText ?? '' } (${ url })`.trim() );
		}
		const body = ( await response.json() ) as { workflow_runs?: WorkflowRun[] };
		if ( ! Array.isArray( body.workflow_runs ) ) {
			throw new Error( `GitHub API returned no workflow_runs list (${ url })` );
		}
		runs.push( ...body.workflow_runs );
		if ( body.workflow_runs.length < PER_PAGE ) {
			return runs;
		}
	}
}

/**
 * Picks the newest run of a workflow. A re-run updates its run in place, so
 * the newest run by creation time is the one whose result counts.
 *
 * @param runs Runs to search.
 * @param name Workflow name.
 * @return The newest matching run, or undefined when there is none.
 */
export function latestRun( runs: readonly WorkflowRun[], name: string ): WorkflowRun | undefined {
	let latest: WorkflowRun | undefined;
	for ( const run of runs ) {
		if ( run.name !== name ) {
			continue;
		}
		if ( ! latest || ( run.created_at ?? '' ) > ( latest.created_at ?? '' ) ) {
			latest = run;
		}
	}
	return latest;
}

/**
 * Lists what is wrong with each required workflow's latest run.
 *
 * @param runs     Every run for the commit.
 * @param required Workflow names that must have succeeded.
 * @return One message per workflow that is missing, unfinished or unsuccessful.
 */
export function findProblems( runs: readonly WorkflowRun[], required: readonly string[] = REQUIRED ): string[] {
	const problems: string[] = [];
	for ( const name of required ) {
		const run = latestRun( runs, name );
		if ( ! run ) {
			problems.push( `${ name }: never ran on this commit` );
		} else if ( run.status !== 'completed' ) {
			problems.push( `${ name }: still ${ run.status }` );
		} else if ( run.conclusion !== 'success' ) {
			problems.push( `${ name }: ${ run.conclusion }` );
		}
	}
	return problems;
}

/**
 * Formats the failure message for a set of problems.
 *
 * @param problems Messages from findProblems.
 * @return The multi-line message.
 */
export function formatFailure( problems: readonly string[] ): string {
	return (
		'CI is not green on the tagged commit. Push the branch, let CI finish, then tag.\n' +
		problems.map( ( problem ) => `  - ${ problem }` ).join( '\n' )
	);
}

/** Inputs for main(). */
export interface MainOptions {
	readonly env?: Readonly<Record<string, string | undefined>>;
	readonly fetch?: FetchLike;
	readonly output?: Output;
}

/**
 * Verifies the required workflows passed on GITHUB_SHA.
 *
 * @param options Environment, fetch function and output to use.
 * @return The process exit code.
 */
export async function main( { env = process.env, fetch = globalThis.fetch as FetchLike, output = consoleOutput }: MainOptions = {} ): Promise<number> {
	const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repository, GITHUB_SHA: sha } = env;
	for ( const [ name, set ] of Object.entries( { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repository, GITHUB_SHA: sha } ) ) {
		if ( ! set ) {
			output.err( annotation( 'error', `${ name } is not set` ) );
			return 1;
		}
	}

	let runs: WorkflowRun[];
	try {
		runs = await listRunsForSha(
			{
				fetch,
				apiUrl: ( env.GITHUB_API_URL || 'https://api.github.com' ).replace( /\/+$/, '' ),
				repository: repository as string,
				token: token as string,
			},
			sha as string
		);
	} catch ( error ) {
		output.err( annotation( 'error', error instanceof Error ? error.message : String( error ) ) );
		return 1;
	}

	const problems = findProblems( runs );
	if ( problems.length > 0 ) {
		output.err( annotation( 'error', formatFailure( problems ) ) );
		return 1;
	}
	output.out( `${ REQUIRED.join( ', ' ) } all passed on ${ sha }.` );
	return 0;
}

if ( isMain( import.meta.url ) ) {
	process.exitCode = await main();
}
