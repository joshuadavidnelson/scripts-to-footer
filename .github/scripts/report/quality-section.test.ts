import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { renderQualitySection } from './quality-section.ts';

const row = ( body: string, label: string ): string | undefined => body.split( '\n' ).find( ( line ) => line.startsWith( `| ${ label } |` ) );

describe( 'renderQualitySection', () => {
	test( 'renders a Check | Result row per tool with a pass or fail mark', () => {
		const body = renderQualitySection( {
			phpcs: { outcome: 'success' },
			phpstan: { outcome: 'failure' },
			phpmd: { outcome: 'success' },
		} );
		assert.match( body, /^### PHP code quality\n\| Check \| Result \|/ );
		assert.equal( row( body, 'PHPCS' ), '| PHPCS | ✅ |' );
		assert.equal( row( body, 'PHPStan' ), '| PHPStan | ❌ |' );
		assert.equal( row( body, 'PHPMD' ), '| PHPMD | ✅ |' );
	} );

	test( 'shows skipped and unknown outcomes without a pass or fail mark', () => {
		const body = renderQualitySection( { phpcs: { outcome: 'skipped' }, phpstan: { outcome: 'cancelled' } } );
		assert.equal( row( body, 'PHPCS' ), '| PHPCS | ⏭️ Skipped |' );
		assert.equal( row( body, 'PHPStan' ), '| PHPStan | 🚫 Cancelled |' );
		assert.equal( row( body, 'PHPMD' ), '| PHPMD | — |' );
	} );

	test( 'shows a dash for an outcome it does not know, and for a missing artifact', () => {
		assert.equal( row( renderQualitySection( { phpcs: { outcome: 'toString' } } ), 'PHPCS' ), '| PHPCS | — |' );
		assert.equal( row( renderQualitySection( null ), 'PHPCS' ), '| PHPCS | — |' );
	} );
} );
