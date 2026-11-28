import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import { captureOutput, memoryReader, recordingRunner } from './fakes.ts';
import { nodeReader, nodeRunner } from './io.ts';

describe( 'nodeReader', () => {
	const dir = fs.mkdtempSync( path.join( os.tmpdir(), 'io-' ) );
	const file = path.join( dir, 'a.txt' );
	fs.writeFileSync( file, 'hello' );

	test( 'reads existing files and reports missing ones', () => {
		assert.equal( nodeReader.exists( file ), true );
		assert.equal( nodeReader.read( file ), 'hello' );
		assert.equal( nodeReader.exists( path.join( dir, 'nope' ) ), false );
	} );
} );

describe( 'nodeRunner', () => {
	test( 'captures stdout and the exit status', () => {
		const result = nodeRunner( process.execPath, [ '-e', 'console.log("hi")' ] );
		assert.deepEqual( result, { status: 0, stdout: 'hi\n' } );
	} );

	test( 'reports a non-zero exit', () => {
		assert.equal( nodeRunner( process.execPath, [ '-e', 'process.exit(3)' ] ).status, 3 );
	} );

	test( 'reports a missing command as a null status', () => {
		assert.equal( nodeRunner( 'definitely-not-a-command-xyz', [] ).status, null );
	} );

	test( 'can inherit stdio', () => {
		assert.equal( nodeRunner( process.execPath, [ '-e', '0' ], { inherit: true } ).stdout, '' );
	} );
} );

describe( 'the test doubles', () => {
	test( 'captureOutput records both streams', () => {
		const output = captureOutput();
		output.out( 'a' );
		output.err( 'b' );
		assert.deepEqual( [ output.stdout, output.stderr ], [ [ 'a' ], [ 'b' ] ] );
	} );

	test( 'memoryReader throws for a missing file', () => {
		const reader = memoryReader( { a: '1' } );
		assert.equal( reader.read( 'a' ), '1' );
		assert.throws( () => reader.read( 'b' ), /ENOENT/ );
	} );

	test( 'recordingRunner records calls and merges answers', () => {
		const run = recordingRunner( () => ( { status: 2 } ) );
		assert.deepEqual( run( 'x', [ 'y' ] ), { status: 2, stdout: '' } );
		assert.deepEqual( run.calls, [ { command: 'x', args: [ 'y' ] } ] );
	} );
} );
