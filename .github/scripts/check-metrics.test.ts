import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import { checkMetrics, main } from './check-metrics.ts';
import { captureOutput, memoryReader } from './lib/fakes.ts';
import type { MetricsSummary } from './lib/types.ts';

const MAX = { critical: 0, error: 2, avgCyclomaticComplexityByClass: 14 };
const THRESHOLDS = { metrics: { max: MAX, gate: [ 'critical', 'error' ] } };
const summary = ( critical: number, error: number ): MetricsSummary => ( {
	Violations: { critical, error },
	Complexity: { avgCyclomaticComplexityByClass: 99 },
} );

describe( 'checkMetrics', () => {
	test( 'passes within the ceilings and prints a line per gated metric', () => {
		const output = captureOutput();
		assert.equal( checkMetrics( summary( 0, 1 ), THRESHOLDS, output ), true );
		assert.deepEqual( output.stdout, [ 'Violations: critical: 0 (max 0) OK', 'Violations: error: 1 (max 2) OK' ] );
	} );

	test( 'fails with an ::error:: annotation when a gated metric is over', () => {
		const output = captureOutput();
		assert.equal( checkMetrics( summary( 0, 3 ), THRESHOLDS, output ), false );
		assert.deepEqual( output.stderr, [ '::error::Violations: error is 3 (max 2)' ] );
	} );

	test( 'fails when a gated metric is missing from the summary', () => {
		const output = captureOutput();
		assert.equal( checkMetrics( {}, THRESHOLDS, output ), false );
		assert.match( output.stderr[ 0 ] ?? '', /Violations: critical is missing from the metrics summary/ );
	} );

	test( 'gates nothing when the thresholds have no metrics block', () => {
		assert.equal( checkMetrics( {}, {}, captureOutput() ), true );
	} );
} );

describe( 'main', () => {
	const env = { THRESHOLDS: 't.json', HEAD_SUMMARY: 's.json' };

	test( 'returns 0 when within the ceilings', () => {
		const reader = memoryReader( { 't.json': JSON.stringify( THRESHOLDS ), 's.json': JSON.stringify( summary( 0, 1 ) ) } );
		assert.equal( main( { env, reader, output: captureOutput() } ), 0 );
	} );

	test( 'returns 1 when over a ceiling', () => {
		const reader = memoryReader( { 't.json': JSON.stringify( THRESHOLDS ), 's.json': JSON.stringify( summary( 0, 9 ) ) } );
		assert.equal( main( { env, reader, output: captureOutput() } ), 1 );
	} );

	test( 'returns 1 when the summary file is missing', () => {
		const output = captureOutput();
		const reader = memoryReader( { 't.json': JSON.stringify( THRESHOLDS ) } );
		assert.equal( main( { env, reader, output } ), 1 );
		assert.deepEqual( output.stderr, [ '::error::Metrics summary not found: s.json' ] );
	} );
} );

describe( 'the CLI', () => {
	const dir = fs.mkdtempSync( path.join( os.tmpdir(), 'metrics-' ) );
	const thresholds = path.join( dir, 't.json' );
	fs.writeFileSync( thresholds, JSON.stringify( THRESHOLDS ) );
	const script = path.join( import.meta.dirname, 'check-metrics.ts' );
	const run = ( headSummary: string ) =>
		spawnSync( process.execPath, [ script ], { env: { ...process.env, THRESHOLDS: thresholds, HEAD_SUMMARY: headSummary }, encoding: 'utf8' } );
	const write = ( name: string, data: unknown ): string => {
		const file = path.join( dir, name );
		fs.writeFileSync( file, JSON.stringify( data ) );
		return file;
	};

	test( 'exits 0 when every gated metric is within its ceiling', () => {
		const result = run( write( 'ok.json', summary( 0, 1 ) ) );
		assert.equal( result.status, 0 );
		assert.match( result.stdout, /Violations: error: 1 \(max 2\) OK/ );
	} );

	test( 'exits 1 with an ::error:: annotation when a gated metric is over', () => {
		const result = run( write( 'bad.json', summary( 0, 3 ) ) );
		assert.equal( result.status, 1 );
		assert.match( result.stderr, /::error::Violations: error is 3 \(max 2\)/ );
	} );

	test( 'exits 1 when the summary file is missing', () => {
		const result = run( path.join( dir, 'nope.json' ) );
		assert.equal( result.status, 1 );
		assert.match( result.stderr, /Metrics summary not found/ );
	} );
} );
