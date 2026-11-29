/**
 * Fails when the committed translation template is stale.
 *
 * Regenerates the template with WP-CLI (`wp`, installed by setup-php) and
 * compares the set of source strings (the `msgid` lines) with the committed
 * languages/<slug>.pot. References and headers are ignored, so only a change
 * to the translatable strings counts.
 *
 *   node .github/scripts/check-pot.ts <slug>
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import * as core from '@actions/core';

/**
 * The `msgid` lines that differ between two templates: `-` for strings only
 * in the committed one, `+` for strings only in the fresh one.
 *
 * @param committed The committed template.
 * @param fresh     The freshly generated template.
 * @return Diff lines, empty when the source strings match.
 */
export function diffMsgids( committed: string, fresh: string ): string[] {
	const ids = ( pot: string ) => new Set( pot.split( '\n' ).filter( ( line ) => line.startsWith( 'msgid ' ) ) );
	const before = ids( committed );
	const after = ids( fresh );
	return [
		...[ ...before ].filter( ( id ) => ! after.has( id ) ).sort().map( ( id ) => `-${ id }` ),
		...[ ...after ].filter( ( id ) => ! before.has( id ) ).sort().map( ( id ) => `+${ id }` ),
	];
}

if ( import.meta.main ) {
	const slug = process.argv[ 2 ];
	if ( ! slug ) {
		core.setFailed( 'Usage: check-pot.ts <slug>' );
	} else {
		const potFile = `languages/${ slug }.pot`;
		const freshFile = path.join( fs.mkdtempSync( path.join( process.env.RUNNER_TEMP || os.tmpdir(), 'pot-' ) ), 'fresh.pot' );
		execFileSync( 'wp', [ 'i18n', 'make-pot', '.', freshFile, `--slug=${ slug }` ], { stdio: 'inherit' } );

		const diff = diffMsgids( fs.readFileSync( potFile, 'utf8' ), fs.readFileSync( freshFile, 'utf8' ) );
		if ( diff.length > 0 ) {
			core.info( diff.join( '\n' ) );
			core.setFailed( `${ potFile } is stale. Run \`wp i18n make-pot . ${ potFile } --slug=${ slug }\` and commit the result.` );
		}
	}
}
