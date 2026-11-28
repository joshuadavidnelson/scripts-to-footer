import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { captureOutput, memoryReader } from './lib/fakes.ts';
import { QUALITY_JSON, anyFailed, buildQualityReport, main, summarizeOutcomes } from './quality-report.ts';

const env = { PHPCS: 'success', PHPSTAN: 'failure', PHPMD: 'skipped' };

describe( 'buildQualityReport', () => {
	test( 'records each tool outcome', () => {
		assert.deepEqual( buildQualityReport( env ), {
			phpcs: { outcome: 'success' },
			phpstan: { outcome: 'failure' },
			phpmd: { outcome: 'skipped' },
		} );
	} );

	test( 'records an empty outcome for a tool the environment does not name', () => {
		assert.deepEqual( buildQualityReport( {} ).phpmd, { outcome: '' } );
	} );
} );

describe( 'summarizeOutcomes and anyFailed', () => {
	test( 'lists every outcome in display order', () => {
		assert.equal( summarizeOutcomes( buildQualityReport( env ) ), 'PHPCS: success, PHPStan: failure, PHPMD: skipped' );
	} );

	test( 'only a failure counts as failed', () => {
		assert.equal( anyFailed( buildQualityReport( env ) ), true );
		assert.equal( anyFailed( buildQualityReport( { PHPCS: 'success', PHPSTAN: 'skipped', PHPMD: 'cancelled' } ) ), false );
		assert.equal( anyFailed( {} ), false );
	} );
} );

describe( 'main write', () => {
	test( 'writes reports/quality.json that the renderer can read back', () => {
		const written: Record<string, string> = {};
		const code = main( { argv: [ 'write' ], env, write: ( file, body ) => void ( written[ file ] = body ), output: captureOutput() } );
		assert.equal( code, 0 );
		assert.deepEqual( JSON.parse( written[ QUALITY_JSON ] ?? '' ), buildQualityReport( env ) );
		assert.ok( ( written[ QUALITY_JSON ] ?? '' ).endsWith( '\n' ) );
	} );
} );

describe( 'main check', () => {
	const reader = ( e: Record<string, string> ) => memoryReader( { [ QUALITY_JSON ]: JSON.stringify( buildQualityReport( e ) ) } );

	test( 'passes when no tool failed', () => {
		assert.equal( main( { argv: [ 'check' ], reader: reader( { PHPCS: 'success', PHPSTAN: 'success', PHPMD: 'success' } ), output: captureOutput() } ), 0 );
	} );

	test( 'fails with every outcome in the annotation when a tool failed', () => {
		const output = captureOutput();
		assert.equal( main( { argv: [ 'check' ], reader: reader( env ), output } ), 1 );
		assert.deepEqual( output.stderr, [ '::error::PHPCS: success, PHPStan: failure, PHPMD: skipped' ] );
	} );

	test( 'fails when the report section was never written', () => {
		const output = captureOutput();
		assert.equal( main( { argv: [ 'check' ], reader: memoryReader( {} ), output } ), 1 );
		assert.match( output.stderr[ 0 ] ?? '', /not found/ );
	} );
} );

describe( 'main with a bad command', () => {
	test( 'prints usage and fails', () => {
		const output = captureOutput();
		assert.equal( main( { argv: [ 'nope' ], output } ), 1 );
		assert.match( output.stderr[ 0 ] ?? '', /Usage/ );
	} );
} );
