import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { memoryReader } from '../lib/fakes.ts';
import { findReport, loadReports } from './load.ts';

const CLOVER = '<coverage><project><metrics files="1" statements="100" coveredstatements="95" methods="10" coveredmethods="9"/></project></coverage>';
const THRESHOLDS = { coverage: { php: { lines: 90 } }, metrics: { max: { error: 2 } } };

describe( 'findReport', () => {
	test( 'prefers the artifact subdirectory, then falls back to the reports directory', () => {
		const both = memoryReader( { 'r/report-metrics/m.json': '1', 'r/m.json': '2' } );
		assert.equal( findReport( both, 'r', 'report-metrics', 'm.json' ), 'r/report-metrics/m.json' );
		const flat = memoryReader( { 'r/m.json': '2' } );
		assert.equal( findReport( flat, 'r', 'report-metrics', 'm.json' ), 'r/m.json' );
	} );

	test( 'returns undefined when the file is absent', () => {
		assert.equal( findReport( memoryReader( {} ), 'r', 'report-metrics', 'm.json' ), undefined );
	} );
} );

describe( 'loadReports', () => {
	test( 'loads every section present', () => {
		const reader = memoryReader( {
			'r/report-metrics/metrics-summary.json': '{"OOP":{"classes":4}}',
			'r/report-metrics/base-summary.json': '{"OOP":{"classes":3}}',
			'r/report-coverage/php-clover.xml': CLOVER,
			'r/report-coverage/php-base-clover.xml': CLOVER,
		} );
		const loaded = loadReports( reader, 'r', THRESHOLDS );
		assert.deepEqual( loaded.metrics, { head: { OOP: { classes: 4 } }, base: { OOP: { classes: 3 } }, max: { error: 2 } } );
		assert.equal( loaded.coverage?.head.php.lines?.pct, 95 );
		assert.equal( loaded.coverage?.base.php.lines?.pct, 95 );
		assert.deepEqual( loaded.coverage?.floors, THRESHOLDS.coverage );
	} );

	test( 'leaves absent sections null and uses an empty base when only the head exists', () => {
		const none = loadReports( memoryReader( {} ), 'r', THRESHOLDS );
		assert.deepEqual( none, { metrics: null, coverage: null } );

		const headOnly = loadReports(
			memoryReader( { 'r/report-metrics/metrics-summary.json': '{}', 'r/report-coverage/php-clover.xml': CLOVER } ),
			'r',
			THRESHOLDS
		);
		assert.deepEqual( headOnly.metrics?.base, {} );
		assert.deepEqual( headOnly.coverage?.base, { php: {} } );
	} );

	test( 'uses empty ceilings when the thresholds have no metrics block', () => {
		const reader = memoryReader( { 'r/report-metrics/metrics-summary.json': '{}' } );
		assert.deepEqual( loadReports( reader, 'r', {} ).metrics?.max, {} );
	} );
} );
