import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { annotation, escapeData } from './annotations.ts';

describe( 'escapeData', () => {
	test( 'escapes percent signs and line breaks', () => {
		assert.equal( escapeData( '100%\r\nnext' ), '100%25%0D%0Anext' );
	} );

	test( 'leaves plain text alone', () => {
		assert.equal( escapeData( 'plain text' ), 'plain text' );
	} );
} );

describe( 'annotation', () => {
	test( 'formats a message at each level', () => {
		assert.equal( annotation( 'error', 'boom' ), '::error::boom' );
		assert.equal( annotation( 'warning', 'careful' ), '::warning::careful' );
		assert.equal( annotation( 'notice', 'fyi' ), '::notice::fyi' );
	} );

	test( 'keeps a multi-line message on one line', () => {
		assert.equal( annotation( 'error', 'a\nb' ), '::error::a%0Ab' );
	} );

	test( 'adds an escaped title', () => {
		assert.equal( annotation( 'warning', 'm', 'Title: x, y' ), '::warning title=Title%3A x%2C y::m' );
	} );
} );
