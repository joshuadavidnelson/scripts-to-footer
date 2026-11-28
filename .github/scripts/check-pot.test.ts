import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { WP_CLI_PHAR_URL, checkPot, diffMsgids, extractMsgids, formatDiff, isFresh, main, staleMessage } from './check-pot.ts';
import type { Deps } from './check-pot.ts';
import { captureOutput, recordingRunner } from './lib/fakes.ts';

const pot = ( ...ids: string[] ) => `# header\nmsgid ""\nmsgstr ""\n\n${ ids.map( ( id ) => `#: a.php:1\nmsgid "${ id }"\nmsgstr ""\n` ).join( '\n' ) }`;

describe( 'extractMsgids', () => {
	test( 'returns the unique sorted msgid lines, ignoring other entries', () => {
		const text = 'msgid "b"\nmsgstr "x"\nmsgid "a"\nmsgid "b"\nmsgid_plural "bs"\n#: msgid in a comment\n';
		assert.deepEqual( extractMsgids( text ), [ 'msgid "a"', 'msgid "b"' ] );
	} );
} );

describe( 'diffMsgids, isFresh and formatDiff', () => {
	test( 'treats reordered or re-referenced templates as identical', () => {
		const diff = diffMsgids( pot( 'a', 'b' ), pot( 'b', 'a' ).replace( /a\.php:1/g, 'z.php:9' ) );
		assert.equal( isFresh( diff ), true );
	} );

	test( 'reports added and removed strings', () => {
		const diff = diffMsgids( pot( 'a', 'old' ), pot( 'a', 'new' ) );
		assert.deepEqual( diff, { removed: [ 'msgid "old"' ], added: [ 'msgid "new"' ] } );
		assert.equal( isFresh( diff ), false );
		assert.deepEqual( formatDiff( diff, 'c', 'f' ), [ '--- c', '+++ f', '-msgid "old"', '+msgid "new"' ] );
	} );
} );

describe( 'staleMessage', () => {
	test( 'tells the contributor how to regenerate the template', () => {
		assert.equal(
			staleMessage( 'languages/x.pot', 'x' ),
			'languages/x.pot is stale. Run `wp i18n make-pot . languages/x.pot --slug=x` and commit the result.'
		);
	} );
} );

describe( 'checkPot', () => {
	const makeDeps = ( committed: string, fresh: string, over: Partial<Deps> = {} ) => {
		const run = recordingRunner();
		const written: Record<string, number> = {};
		const output = captureOutput();
		const deps: Deps = {
			fetch: () => Promise.resolve( { ok: true, status: 200, arrayBuffer: () => Promise.resolve( new Uint8Array( [ 1, 2, 3 ] ).buffer ) } ),
			run,
			readFile: ( file ) => ( file.endsWith( 'fresh.pot' ) ? fresh : committed ),
			writeFile: ( file, data ) => void ( written[ file ] = data.length ),
			output,
			...over,
		};
		return { deps, run, written, output };
	};

	test( 'downloads wp-cli, regenerates the pot and passes when the strings match', async () => {
		const { deps, run, written } = makeDeps( pot( 'a' ), pot( 'a' ) );
		assert.equal( await checkPot( 'slug', '/tmp/t', deps ), 0 );
		assert.deepEqual( written, { '/tmp/t/wp-cli.phar': 3 } );
		assert.deepEqual( run.calls, [
			{ command: 'php', args: [ '/tmp/t/wp-cli.phar', 'i18n', 'make-pot', '.', '/tmp/t/fresh.pot', '--slug=slug' ] },
		] );
	} );

	test( 'fails with the diff and the stale message when strings differ', async () => {
		const { deps, output } = makeDeps( pot( 'a' ), pot( 'a', 'b' ) );
		assert.equal( await checkPot( 'slug', '/tmp/t', deps ), 1 );
		assert.ok( output.stdout.includes( '+msgid "b"' ) );
		assert.match( output.stderr[ 0 ] ?? '', /^::error::languages\/slug\.pot is stale\./ );
	} );

	test( 'fails on a download error before running php', async () => {
		const { deps, run, output } = makeDeps( '', '', { fetch: () => Promise.resolve( { ok: false, status: 404, arrayBuffer: () => Promise.reject( new Error( 'unused' ) ) } ) } );
		assert.equal( await checkPot( 'slug', '/tmp/t', deps ), 1 );
		assert.equal( run.calls.length, 0 );
		assert.equal( output.stderr[ 0 ], `::error::Could not download WP-CLI (HTTP 404): ${ WP_CLI_PHAR_URL }` );
	} );

	test( 'passes make-pot’s failure status through', async () => {
		const run = recordingRunner( () => ( { status: 7 } ) );
		const { deps } = makeDeps( '', '', { run } );
		assert.equal( await checkPot( 'slug', '/tmp/t', deps ), 7 );
		const nullRun = recordingRunner( () => ( { status: null } ) );
		assert.equal( await checkPot( 'slug', '/tmp/t', makeDeps( '', '', { run: nullRun } ).deps ), 1 );
	} );
} );

describe( 'main', () => {
	test( 'requires a slug', async () => {
		const output = captureOutput();
		const deps = { output } as unknown as Deps;
		assert.equal( await main( [], {}, deps ), 1 );
		assert.deepEqual( output.stderr, [ '::error::Usage: check-pot.ts <slug>' ] );
	} );

	test( 'uses RUNNER_TEMP as the scratch directory', async () => {
		const run = recordingRunner( () => ( { status: 9 } ) );
		const deps: Deps = {
			fetch: () => Promise.resolve( { ok: true, status: 200, arrayBuffer: () => Promise.resolve( new ArrayBuffer( 0 ) ) } ),
			run,
			readFile: () => '',
			writeFile: () => {},
			output: captureOutput(),
		};
		assert.equal( await main( [ 'slug' ], { RUNNER_TEMP: '/runner' }, deps ), 9 );
		assert.equal( run.calls[ 0 ]?.args[ 0 ], '/runner/wp-cli.phar' );
	} );
} );
