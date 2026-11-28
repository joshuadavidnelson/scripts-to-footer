import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import { captureOutput, memoryReader } from './lib/fakes.ts';
import { main } from './render-pr-report.ts';

const SCRIPT = path.resolve( import.meta.dirname, 'render-pr-report.ts' );
const HEAD_SHA = 'aaaaaaa1111111111111111111111111111111111';
const BASE_SHA = 'bbbbbbb2222222222222222222222222222222222';
const RUN_URL = 'https://github.com/o/r/actions/runs/1';
const CLOVER = '<coverage><project><metrics files="1" statements="100" coveredstatements="95" methods="10" coveredmethods="9"/></project></coverage>';
const MAX = { critical: 0, error: 2, avgCyclomaticComplexityByClass: 14 };
const THRESHOLDS = JSON.stringify( { coverage: { php: { lines: 90, methods: 90 } }, metrics: { max: MAX, gate: [ 'critical' ] } } );

describe( 'main', () => {
	const env = { REPORTS_DIR: 'r', THRESHOLDS: 't.json', OUTPUT: 'out.md', HEAD_SHA, BASE_SHA, RUN_URL };

	test( 'writes the report to OUTPUT', () => {
		const written: Record<string, string> = {};
		const code = main( {
			env: { ...env, QUALITY_RESULT: 'failure', TESTS_RESULT: 'skipped' },
			reader: memoryReader( { 't.json': THRESHOLDS, 'r/report-quality/quality.json': '{"phpcs":{"outcome":"success"}}' } ),
			write: ( file, body ) => void ( written[ file ] = body ),
			output: captureOutput(),
		} );
		assert.equal( code, 0 );
		assert.match( written[ 'out.md' ] ?? '', /^## 📊 PR Report/ );
		assert.match( written[ 'out.md' ] ?? '', /\| PHPCS \| ✅ \|/ );
		assert.match( written[ 'out.md' ] ?? '', /Tests skipped because Quality failed\./ );
	} );

	test( 'defaults OUTPUT to pr-report.md in the reports directory', () => {
		const written: string[] = [];
		const { OUTPUT: _unused, ...withoutOutput } = env;
		main( { env: withoutOutput, reader: memoryReader( { 't.json': THRESHOLDS } ), write: ( file ) => void written.push( file ), output: captureOutput() } );
		assert.deepEqual( written, [ path.join( 'r', 'pr-report.md' ) ] );
	} );

	test( 'fails loudly when the workflow forgets to pass a SHA or the run URL', () => {
		for ( const name of [ 'HEAD_SHA', 'BASE_SHA', 'RUN_URL' ] ) {
			const output = captureOutput();
			const code = main( { env: { ...env, [ name ]: '' }, reader: memoryReader( {} ), write: () => assert.fail( 'must not write' ), output } );
			assert.equal( code, 1 );
			assert.deepEqual( output.stderr, [ `::error::${ name } is not set` ] );
		}
	} );
} );

describe( 'the CLI', () => {
	const setup = () => {
		const dir = fs.mkdtempSync( path.join( os.tmpdir(), 'report-' ) );
		const write = ( file: string, content: string | object ) => {
			fs.mkdirSync( path.dirname( path.join( dir, file ) ), { recursive: true } );
			fs.writeFileSync( path.join( dir, file ), typeof content === 'string' ? content : JSON.stringify( content ) );
		};
		const thresholds = path.join( dir, 't.json' );
		fs.writeFileSync( thresholds, THRESHOLDS );
		const run = ( extra: Record<string, string> = {} ) => {
			const output = path.join( dir, 'out.md' );
			const result = spawnSync( process.execPath, [ SCRIPT ], {
				env: { ...process.env, REPORTS_DIR: path.join( dir, 'reports' ), THRESHOLDS: thresholds, OUTPUT: output, HEAD_SHA, BASE_SHA, RUN_URL, ...extra },
				encoding: 'utf8',
			} );
			return { result, body: fs.existsSync( output ) ? fs.readFileSync( output, 'utf8' ) : null };
		};
		return { write, run };
	};

	test( 'renders every section from the report-* artifact directories', () => {
		const { write, run } = setup();
		write( 'reports/report-quality/quality.json', { phpcs: { outcome: 'success' }, phpstan: { outcome: 'failure' }, phpmd: { outcome: 'success' } } );
		write( 'reports/report-metrics/metrics-summary.json', { OOP: { classes: 4 }, Violations: { critical: 0, error: 1 } } );
		write( 'reports/report-metrics/base-summary.json', { OOP: { classes: 4 }, Violations: { critical: 0, error: 1 } } );
		write( 'reports/report-coverage/php-clover.xml', CLOVER );
		const { result, body } = run( { QUALITY_RESULT: 'failure', TESTS_RESULT: 'skipped' } );
		assert.equal( result.status, 0 );
		assert.match( body ?? '', /\| PHPStan \| ❌ \|/ );
		assert.match( body ?? '', /\| Violations: error \| 1 \| 1 \| — \| 2 ✅ \|/ );
		assert.match( body ?? '', /\| Lines \| 95% \| 90% ✅ \|/ );
		assert.match( body ?? '', /Tests skipped because Quality failed\./ );
	} );

	test( 'omits sections whose artifacts are absent', () => {
		const { write, run } = setup();
		write( 'reports/report-quality/quality.json', { phpcs: { outcome: 'success' } } );
		const { body } = run();
		assert.match( body ?? '', /### PHP code quality/ );
		assert.doesNotMatch( body ?? '', /Code Metrics|### Coverage/ );
	} );

	test( 'still renders with no reports directory at all', () => {
		const { result, body } = setup().run();
		assert.equal( result.status, 0 );
		assert.match( body ?? '', /^## 📊 PR Report/ );
	} );

	test( 'exits 1 when the workflow forgets to pass a SHA', () => {
		const { result } = setup().run( { HEAD_SHA: '' } );
		assert.equal( result.status, 1 );
		assert.match( result.stderr, /::error::HEAD_SHA is not set/ );
	} );
} );
