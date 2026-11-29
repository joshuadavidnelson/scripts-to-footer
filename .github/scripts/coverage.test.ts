import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { checkFloors, parseClover } from './coverage.ts';
import type { ProjectCoverage } from './coverage.ts';

const clover = ( project: string, extra = '' ): string =>
	`<?xml version="1.0"?><coverage><project timestamp="1">${ extra }<metrics ${ project }/></project></coverage>`;
const PROJECT = 'files="3" methods="10" coveredmethods="9" statements="100" coveredstatements="95" conditionals="0" coveredconditionals="0"';

describe( 'parseClover', () => {
	test( 'parses project-level lines and methods, and leaves unmeasured branches null', () => {
		const result = parseClover( clover( PROJECT ) );
		assert.deepEqual( result.lines, { covered: 95, total: 100, pct: 95 } );
		assert.deepEqual( result.methods, { covered: 9, total: 10, pct: 90 } );
		assert.equal( result.branches, null );
	} );

	test( 'does not mistake a file-level <metrics> that precedes the project total', () => {
		const file = '<file name="a.php"><metrics loc="5" methods="1" coveredmethods="0" statements="5" coveredstatements="0"/></file>';
		assert.equal( parseClover( clover( PROJECT, file ) ).lines?.pct, 95 );
	} );

	test( 'reads branch coverage when conditionals are present', () => {
		const result = parseClover( clover( 'files="1" conditionals="4" coveredconditionals="2"' ) );
		assert.equal( result.branches?.pct, 50 );
	} );

	test( 'rounds to two decimal places', () => {
		assert.equal( parseClover( clover( 'files="1" statements="3" coveredstatements="2"' ) ).lines?.pct, 66.67 );
	} );

	test( 'throws when there is no <project> element', () => {
		assert.throws( () => parseClover( '<coverage/>' ), /no <project>/ );
	} );

	test( 'throws when the project has no metrics element', () => {
		assert.throws( () => parseClover( '<coverage><project></project></coverage>' ), /no project-level/ );
	} );
} );

describe( 'checkFloors', () => {
	const actual: ProjectCoverage = {
		lines: { covered: 9, total: 10, pct: 90 },
		methods: { covered: 8, total: 10, pct: 80 },
		branches: null,
	};

	test( 'passes a metric on or above its floor and fails one below', () => {
		const [ lines, methods ] = checkFloors( actual, { lines: 90, methods: 85 } );
		assert.equal( lines?.ok, true );
		assert.equal( methods?.ok, false );
	} );

	test( 'treats an unmeasured metric as a pass', () => {
		assert.deepEqual( checkFloors( actual, { branches: 50 } ), [ { metric: 'branches', pct: null, floor: 50, ok: true } ] );
	} );

	test( 'throws for a floor key that is not a coverage metric', () => {
		assert.throws( () => checkFloors( actual, { lnes: 90 } ), /not a known coverage metric/ );
	} );
} );
