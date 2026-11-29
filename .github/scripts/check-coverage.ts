/**
 * Fails the build when PHP coverage drops below the floors in
 * quality-thresholds.json.
 *
 *   node .github/scripts/check-coverage.ts
 *
 * Environment: PHP_CLOVER (default coverage/php-clover.xml) and THRESHOLDS
 * (default quality-thresholds.json). Needs `npm ci --omit=dev` first.
 */

import fs from 'node:fs';

import * as core from '@actions/core';

import { checkFloors, parseClover } from './coverage.ts';

/**
 * Logs one line per floor, annotates each miss and returns whether all passed.
 *
 * @param cloverXml Clover XML contents.
 * @param floors    Floor percentages keyed by metric (lines, methods, branches).
 * @return True when every floor passed.
 */
export function checkCoverage( cloverXml: string, floors: Readonly<Record<string, number>> ): boolean {
	let ok = true;
	for ( const { metric, pct, floor, ok: passed } of checkFloors( parseClover( cloverXml ), floors ) ) {
		if ( pct === null ) {
			core.info( `PHP ${ metric }: not measured` );
			continue;
		}
		core.info( `PHP ${ metric }: ${ pct.toFixed( 2 ) }% (floor ${ floor }%) ${ passed ? 'OK' : 'FAIL' }` );
		if ( ! passed ) {
			ok = false;
			core.error( `PHP ${ metric } coverage is ${ pct }% (floor ${ floor }%)` );
		}
	}
	return ok;
}

if ( import.meta.main ) {
	const phpClover = process.env.PHP_CLOVER || 'coverage/php-clover.xml';
	const thresholds = process.env.THRESHOLDS || 'quality-thresholds.json';
	// A missing report means the test step never ran or failed to write it;
	// skipping the check would let a broken pipeline report green.
	if ( ! fs.existsSync( phpClover ) ) {
		core.setFailed( `PHP coverage file not found: ${ phpClover }` );
	} else {
		const { coverage } = JSON.parse( fs.readFileSync( thresholds, 'utf8' ) ) as { coverage?: { php?: Record<string, number> } };
		if ( ! checkCoverage( fs.readFileSync( phpClover, 'utf8' ), coverage?.php ?? {} ) ) {
			core.setFailed( 'PHP coverage is below the floor.' );
		}
	}
}
