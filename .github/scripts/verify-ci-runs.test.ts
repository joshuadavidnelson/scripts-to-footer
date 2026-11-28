import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { captureOutput } from './lib/fakes.ts';
import { PER_PAGE, REQUIRED, findProblems, formatFailure, latestRun, listRunsForSha, main } from './verify-ci-runs.ts';
import type { FetchLike, WorkflowRun } from './verify-ci-runs.ts';

const run = ( name: string, status: string, conclusion: string | null, created_at = '2026-01-01T00:00:00Z' ): WorkflowRun => ( {
	name,
	status,
	conclusion,
	created_at,
} );
const green = ( created_at?: string ): WorkflowRun[] => REQUIRED.map( ( name ) => run( name, 'completed', 'success', created_at ) );

/** A fake fetch serving the given pages of runs, recording the URLs requested. */
const fakeFetch = ( pages: WorkflowRun[][], status = 200 ): FetchLike & { urls: string[]; headers: Array<Record<string, string>> } => {
	const urls: string[] = [];
	const headers: Array<Record<string, string>> = [];
	const fn = ( ( url, init ) => {
		urls.push( url );
		headers.push( init.headers );
		const index = Number( new URL( url ).searchParams.get( 'page' ) ) - 1;
		return Promise.resolve( {
			ok: status === 200,
			status,
			statusText: status === 200 ? 'OK' : 'Forbidden',
			json: () => Promise.resolve( { workflow_runs: pages[ index ] ?? [] } ),
		} );
	} ) as FetchLike & { urls: string[]; headers: Array<Record<string, string>> };
	fn.urls = urls;
	fn.headers = headers;
	return fn;
};

const config = ( f: FetchLike ) => ( { fetch: f, apiUrl: 'https://api.example.test', repository: 'o/r', token: 't0ken' } );

describe( 'listRunsForSha', () => {
	test( 'requests the runs for the sha with the token and returns them', async () => {
		const f = fakeFetch( [ green() ] );
		const runs = await listRunsForSha( config( f ), 'abc123' );
		assert.equal( runs.length, 3 );
		assert.equal( f.urls.length, 1 );
		assert.equal( f.urls[ 0 ], `https://api.example.test/repos/o/r/actions/runs?head_sha=abc123&per_page=${ PER_PAGE }&page=1` );
		assert.equal( f.headers[ 0 ]?.Authorization, 'Bearer t0ken' );
	} );

	test( 'follows pagination until a short page', async () => {
		const full = Array.from( { length: PER_PAGE }, () => run( 'Other', 'completed', 'success' ) );
		const f = fakeFetch( [ full, full, green() ] );
		const runs = await listRunsForSha( config( f ), 'abc' );
		assert.equal( f.urls.length, 3 );
		assert.equal( runs.length, PER_PAGE * 2 + 3 );
	} );

	test( 'stops after an exactly full final page that is followed by an empty one', async () => {
		const full = Array.from( { length: PER_PAGE }, () => run( 'Other', 'completed', 'success' ) );
		const f = fakeFetch( [ full ] );
		assert.equal( ( await listRunsForSha( config( f ), 'abc' ) ).length, PER_PAGE );
		assert.equal( f.urls.length, 2 );
	} );

	test( 'throws on an HTTP error', async () => {
		await assert.rejects( listRunsForSha( config( fakeFetch( [], 403 ) ), 'abc' ), /failed: 403 Forbidden/ );
	} );

	test( 'throws when the body has no workflow_runs list', async () => {
		const bad: FetchLike = () => Promise.resolve( { ok: true, status: 200, json: () => Promise.resolve( {} ) } );
		await assert.rejects( listRunsForSha( config( bad ), 'abc' ), /no workflow_runs/ );
	} );
} );

describe( 'latestRun', () => {
	test( 'picks the newest run with the name, whatever the order', () => {
		const runs = [ run( 'CI', 'completed', 'failure', '2026-01-01T00:00:00Z' ), run( 'CI', 'completed', 'success', '2026-01-02T00:00:00Z' ), run( 'Other', 'completed', 'success' ) ];
		assert.equal( latestRun( runs, 'CI' )?.conclusion, 'success' );
		assert.equal( latestRun( [ ...runs ].reverse(), 'CI' )?.conclusion, 'success' );
	} );

	test( 'keeps the first of runs with equal timestamps, and returns undefined for no match', () => {
		const tied = [ run( 'CI', 'completed', 'success' ), run( 'CI', 'completed', 'failure' ) ];
		assert.equal( latestRun( tied, 'CI' )?.conclusion, 'success' );
		assert.equal( latestRun( tied, 'Nope' ), undefined );
	} );
} );

describe( 'findProblems', () => {
	test( 'is empty when every required workflow succeeded', () => {
		assert.deepEqual( findProblems( green() ), [] );
	} );

	test( 'reports workflows that never ran', () => {
		assert.deepEqual( findProblems( [] ), [ 'CI: never ran on this commit', 'E2E Tests: never ran on this commit', 'WP Plugin Check: never ran on this commit' ] );
	} );

	test( 'reports a workflow that is still running or queued', () => {
		const runs = [ run( 'CI', 'in_progress', null ), run( 'E2E Tests', 'queued', null ), run( 'WP Plugin Check', 'completed', 'success' ) ];
		assert.deepEqual( findProblems( runs ), [ 'CI: still in_progress', 'E2E Tests: still queued' ] );
	} );

	test( 'reports a non-success conclusion', () => {
		const runs = [ run( 'CI', 'completed', 'failure' ), run( 'E2E Tests', 'completed', 'cancelled' ), run( 'WP Plugin Check', 'completed', 'success' ) ];
		assert.deepEqual( findProblems( runs ), [ 'CI: failure', 'E2E Tests: cancelled' ] );
	} );

	test( 'lets a newer green re-run supersede an older failure', () => {
		const runs = [ run( 'CI', 'completed', 'failure', '2026-01-01T00:00:00Z' ), ...green( '2026-01-02T00:00:00Z' ) ];
		assert.deepEqual( findProblems( runs ), [] );
	} );

	test( 'checks the workflows it is given', () => {
		assert.deepEqual( findProblems( [], [ 'Only' ] ), [ 'Only: never ran on this commit' ] );
	} );
} );

describe( 'formatFailure', () => {
	test( 'leads with the instruction and lists each problem', () => {
		assert.equal(
			formatFailure( [ 'CI: failure', 'E2E Tests: still queued' ] ),
			'CI is not green on the tagged commit. Push the branch, let CI finish, then tag.\n  - CI: failure\n  - E2E Tests: still queued'
		);
	} );
} );

describe( 'main', () => {
	const env = { GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'o/r', GITHUB_SHA: 'abc', GITHUB_API_URL: 'https://api.example.test/' };

	test( 'passes when CI is green', async () => {
		const output = captureOutput();
		const f = fakeFetch( [ green() ] );
		assert.equal( await main( { env, fetch: f, output } ), 0 );
		assert.equal( f.urls[ 0 ]?.startsWith( 'https://api.example.test/repos/o/r/' ), true );
		assert.match( output.stdout[ 0 ] ?? '', /passed on abc/ );
	} );

	test( 'defaults the API URL to api.github.com', async () => {
		const f = fakeFetch( [ green() ] );
		const { GITHUB_API_URL: _unused, ...rest } = env;
		await main( { env: rest, fetch: f, output: captureOutput() } );
		assert.equal( f.urls[ 0 ]?.startsWith( 'https://api.github.com/repos/o/r/' ), true );
	} );

	test( 'fails with one multi-line annotation listing every problem', async () => {
		const output = captureOutput();
		const code = await main( { env, fetch: fakeFetch( [ [ run( 'CI', 'completed', 'failure' ) ] ] ), output } );
		assert.equal( code, 1 );
		assert.equal(
			output.stderr[ 0 ],
			'::error::CI is not green on the tagged commit. Push the branch, let CI finish, then tag.%0A  - CI: failure%0A  - E2E Tests: never ran on this commit%0A  - WP Plugin Check: never ran on this commit'
		);
	} );

	test( 'fails with the API error rather than throwing', async () => {
		const output = captureOutput();
		assert.equal( await main( { env, fetch: fakeFetch( [], 403 ), output } ), 1 );
		assert.match( output.stderr[ 0 ] ?? '', /^::error::GitHub API request failed: 403/ );
	} );

	test( 'fails when the fetch itself rejects', async () => {
		const output = captureOutput();
		const boom: FetchLike = () => Promise.reject( new Error( 'network down' ) );
		assert.equal( await main( { env, fetch: boom, output } ), 1 );
		assert.deepEqual( output.stderr, [ '::error::network down' ] );
	} );

	test( 'fails for each missing environment variable', async () => {
		for ( const name of [ 'GITHUB_TOKEN', 'GITHUB_REPOSITORY', 'GITHUB_SHA' ] ) {
			const output = captureOutput();
			assert.equal( await main( { env: { ...env, [ name ]: '' }, fetch: fakeFetch( [] ), output } ), 1 );
			assert.deepEqual( output.stderr, [ `::error::${ name } is not set` ] );
		}
	} );
} );
