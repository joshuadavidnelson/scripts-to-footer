import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import { loadReports } from './render-pr-report.ts';

const SCRIPT = path.resolve( import.meta.dirname, 'render-pr-report.ts' );
const CLOVER = '<coverage><project><metrics files="1" statements="100" coveredstatements="95" methods="10" coveredmethods="9"/></project></coverage>';
const THRESHOLDS = { coverage: { php: { lines: 90 } }, metrics: { max: { error: 2 } } };

/** Writes files (relative path -> content) into a fresh directory. */
const tree = ( files: Record<string, string> ): string => {
	const dir = fs.mkdtempSync( path.join( os.tmpdir(), 'report-' ) );
	for ( const [ name, content ] of Object.entries( files ) ) {
		fs.mkdirSync( path.dirname( path.join( dir, name ) ), { recursive: true } );
		fs.writeFileSync( path.join( dir, name ), content );
	}
	return dir;
};

describe( 'loadReports', () => {
	test( 'loads every section, preferring artifact subdirectories', () => {
		const dir = tree( {
			'report-metrics/metrics-summary.json': '{"OOP":{"classes":4}}',
			'report-metrics/base-summary.json': '{"OOP":{"classes":3}}',
			'report-coverage/php-clover.xml': CLOVER,
			'report-coverage/php-base-clover.xml': CLOVER,
		} );
		const { metrics, coverage } = loadReports( dir, THRESHOLDS );
		assert.deepEqual( metrics, { head: { OOP: { classes: 4 } }, base: { OOP: { classes: 3 } }, max: { error: 2 } } );
		assert.equal( coverage?.head.lines?.pct, 95 );
		assert.equal( coverage?.base.lines?.pct, 95 );
		assert.deepEqual( coverage?.floors, { lines: 90 } );
	} );

	test( 'leaves absent sections null and uses an empty base when only the head exists', () => {
		assert.deepEqual( loadReports( tree( {} ), THRESHOLDS ), { metrics: null, coverage: null } );
		const dir = tree( { 'metrics-summary.json': '{}', 'php-clover.xml': CLOVER } );
		const { metrics, coverage } = loadReports( dir, {} );
		assert.deepEqual( metrics, { head: {}, base: {}, max: {} } );
		assert.deepEqual( coverage?.base, {} );
	} );
} );

describe( 'render-pr-report.ts', () => {
	const run = ( env: Record<string, string> ) => {
		const dir = tree( { 'report-metrics/metrics-summary.json': '{"OOP":{"classes":4},"Violations":{"error":3}}' } );
		const thresholds = path.join( dir, 't.json' );
		fs.writeFileSync( thresholds, JSON.stringify( THRESHOLDS ) );
		const output = path.join( dir, 'out.md' );
		const result = spawnSync( process.execPath, [ SCRIPT ], {
			env: { ...process.env, GITHUB_STEP_SUMMARY: '', REPORTS_DIR: dir, THRESHOLDS: thresholds, OUTPUT: output, ...env },
			encoding: 'utf8',
		} );
		return { result, body: fs.existsSync( output ) ? fs.readFileSync( output, 'utf8' ) : null };
	};
	const shas = { HEAD_SHA: 'a'.repeat( 40 ), BASE_SHA: 'b'.repeat( 40 ), RUN_URL: 'https://example.test/run/1' };

	test( 'writes the comment body to OUTPUT', () => {
		const { result, body } = run( shas );
		assert.equal( result.status, 0 );
		assert.match( body ?? '', /^## 📊 PR Report/ );
		assert.match( body ?? '', /\| Violations: error \| 3 \| 2 ⚠️ \|/ );
	} );

	test( 'fails when a SHA is missing', () => {
		const { result } = run( { ...shas, HEAD_SHA: '' } );
		assert.equal( result.status, 1 );
		assert.match( result.stdout, /::error::HEAD_SHA not set/ );
	} );
} );
