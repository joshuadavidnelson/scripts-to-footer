import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import { checkCoverage, formatResult, main } from './check-coverage.ts';
import { captureOutput, memoryReader } from './lib/fakes.ts';
import { PROJECT, clover } from './lib/fixtures.ts';

const THRESHOLDS = { coverage: { php: { lines: 90, methods: 90 } } };
const LOW = clover( 'files="1" statements="100" coveredstatements="50" methods="10" coveredmethods="10"' );

describe( 'formatResult', () => {
	test( 'formats a pass, a failure and an unmeasured metric', () => {
		assert.equal( formatResult( { metric: 'lines', pct: 95, floor: 90, ok: true } ), 'PHP lines: 95.00% (floor 90%) OK' );
		assert.equal( formatResult( { metric: 'lines', pct: 50, floor: 90, ok: false } ), 'PHP lines: 50.00% (floor 90%) FAIL' );
		assert.equal( formatResult( { metric: 'branches', pct: null, floor: 50, ok: true } ), 'PHP branches: n/a — not measured' );
	} );
} );

describe( 'checkCoverage', () => {
	test( 'passes above the floors and prints a line per metric', () => {
		const output = captureOutput();
		assert.equal( checkCoverage( clover( PROJECT ), THRESHOLDS, output ), true );
		assert.deepEqual( output.stdout, [ 'PHP lines: 95.00% (floor 90%) OK', 'PHP methods: 90.00% (floor 90%) OK' ] );
		assert.deepEqual( output.stderr, [] );
	} );

	test( 'fails below a floor with an ::error:: annotation', () => {
		const output = captureOutput();
		assert.equal( checkCoverage( LOW, THRESHOLDS, output ), false );
		assert.deepEqual( output.stderr, [ '::error::PHP lines is 50%25 (floor 90%25)' ] );
	} );

	test( 'checks nothing when no PHP floors are configured', () => {
		assert.equal( checkCoverage( LOW, {}, captureOutput() ), true );
	} );

	test( 'throws for an unknown floor key', () => {
		assert.throws( () => checkCoverage( LOW, { coverage: { php: { lnes: 1 } } }, captureOutput() ), /not a known coverage metric/ );
	} );
} );

describe( 'main', () => {
	const env = { PHP_CLOVER: 'c.xml', THRESHOLDS: 't.json' };
	const reader = ( xml?: string ) => memoryReader( { 't.json': JSON.stringify( THRESHOLDS ), ...( xml === undefined ? {} : { 'c.xml': xml } ) } );

	test( 'returns 0 above the floors', () => {
		assert.equal( main( { env, reader: reader( clover( PROJECT ) ), output: captureOutput() } ), 0 );
	} );

	test( 'returns 1 below a floor', () => {
		assert.equal( main( { env, reader: reader( LOW ), output: captureOutput() } ), 1 );
	} );

	test( 'returns 1 when the clover file is missing', () => {
		const output = captureOutput();
		assert.equal( main( { env, reader: reader(), output } ), 1 );
		assert.deepEqual( output.stderr, [ '::error::PHP coverage file not found: c.xml' ] );
	} );
} );

describe( 'the CLI', () => {
	const script = path.join( import.meta.dirname, 'check-coverage.ts' );
	const dir = fs.mkdtempSync( path.join( os.tmpdir(), 'cov-' ) );
	const thresholds = path.join( dir, 't.json' );
	fs.writeFileSync( thresholds, JSON.stringify( { coverage: { php: { lines: 90 } } } ) );
	const run = ( xml: string ) => {
		const file = path.join( dir, 'c.xml' );
		fs.writeFileSync( file, xml );
		return spawnSync( process.execPath, [ script ], { env: { ...process.env, PHP_CLOVER: file, THRESHOLDS: thresholds }, encoding: 'utf8' } );
	};

	test( 'exits 0 and prints a line per metric above the floor', () => {
		const result = run( clover( PROJECT ) );
		assert.equal( result.status, 0 );
		assert.match( result.stdout, /PHP lines: 95\.00% \(floor 90%\) OK/ );
	} );

	test( 'exits 1 with an ::error:: annotation below the floor', () => {
		const result = run( clover( 'files="1" statements="100" coveredstatements="10"' ) );
		assert.equal( result.status, 1 );
		assert.match( result.stderr, /::error::PHP lines is 10%25/ );
	} );
} );
