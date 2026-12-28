import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { diffMsgids } from './check-pot.ts';

const pot = ( ...ids: string[] ) => `# header\nmsgid ""\nmsgstr ""\n\n${ ids.map( ( id ) => `#: a.php:1\nmsgid "${ id }"\nmsgstr ""\n` ).join( '\n' ) }`;

describe( 'diffMsgids', () => {
	test( 'treats reordered, duplicated or re-referenced templates as identical', () => {
		const fresh = pot( 'b', 'a', 'a' ).replace( /a\.php:1/g, 'z.php:9' );
		assert.deepEqual( diffMsgids( pot( 'a', 'b' ), fresh ), [] );
	} );

	test( 'reports removed strings with - and added strings with +', () => {
		assert.deepEqual( diffMsgids( pot( 'a', 'old' ), pot( 'a', 'new' ) ), [ '-msgid "old"', '+msgid "new"' ] );
	} );

	test( 'ignores plural ids, translations and comments', () => {
		const text = 'msgid "a"\nmsgid_plural "as"\nmsgstr "msgid x"\n#: msgid in a comment\n';
		assert.deepEqual( diffMsgids( text, 'msgid "a"\n' ), [] );
	} );
} );
