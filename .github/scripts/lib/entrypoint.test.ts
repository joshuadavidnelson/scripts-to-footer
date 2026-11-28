import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { isMain } from './entrypoint.ts';

describe( 'isMain', () => {
	const url = pathToFileURL( '/tmp/some/script.ts' ).href;

	test( 'is true when the module is the entry script', () => {
		assert.equal( isMain( url, '/tmp/some/script.ts' ), true );
	} );

	test( 'is false for a different script or no script', () => {
		assert.equal( isMain( url, '/tmp/other.ts' ), false );
		assert.equal( isMain( url, undefined ), false );
	} );
} );
