import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { CoverageMetric } from '../lib/types.ts';
import { renderPrReport } from './render.ts';
import type { PrReportInput } from './render.ts';

const HEAD_SHA = 'aaaaaaa1111111111111111111111111111111111';
const BASE_SHA = 'bbbbbbb2222222222222222222222222222222222';
const RUN_URL = 'https://github.com/o/r/actions/runs/1';
const metric = ( covered: number, total: number, pct: number ): CoverageMetric => ( { covered, total, pct } );

const input: PrReportInput = {
	quality: { phpcs: { outcome: 'success' }, phpstan: { outcome: 'success' }, phpmd: { outcome: 'success' } },
	metrics: {
		head: { OOP: { classes: 5 }, Violations: { error: 0 } },
		base: { OOP: { classes: 5 }, Violations: { error: 0 } },
		max: { error: 2 },
	},
	coverage: {
		head: { php: { lines: metric( 95, 100, 95 ) } },
		base: { php: { lines: metric( 95, 100, 95 ) } },
		floors: { php: { lines: 90 } },
	},
	headSha: HEAD_SHA,
	baseSha: BASE_SHA,
	runUrl: RUN_URL,
};
const render = ( extra: Partial<PrReportInput> = {} ) => renderPrReport( { ...input, ...extra } );

describe( 'renderPrReport', () => {
	test( 'orders heading, SHA line, quality, metrics, coverage and footer', () => {
		const body = render();
		const at = ( text: string ) => body.indexOf( text );
		assert.ok( body.startsWith( '## 📊 PR Report\n\n`bbbbbbb` (base) → `aaaaaaa` (PR)' ) );
		assert.ok( at( '### PHP code quality' ) < at( '### Code Metrics' ) );
		assert.ok( at( '### Code Metrics' ) < at( '### Coverage' ) );
		assert.ok( at( '### Coverage' ) < at( RUN_URL ) );
		assert.match( body, /<sub>.*\[the CI run\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/1\)/ );
	} );

	test( 'omits each section when its data is absent', () => {
		const body = render( { quality: null, coverage: null } );
		assert.doesNotMatch( body, /PHP code quality/ );
		assert.doesNotMatch( body, /### Coverage/ );
		assert.match( body, /### Code Metrics/ );
		assert.doesNotMatch( render( { metrics: null } ), /### Code Metrics/ );
	} );

	test( 'omits the coverage section when nothing was measured', () => {
		const empty = { head: { php: {} }, base: { php: {} }, floors: undefined };
		assert.doesNotMatch( render( { coverage: empty } ), /### Coverage/ );
	} );

	test( 'notes skipped tests only when Quality failed', () => {
		assert.match( render( { qualityResult: 'failure', testsResult: 'skipped' } ), /Tests skipped because Quality failed\./ );
		assert.doesNotMatch( render( { qualityResult: 'success', testsResult: 'success' } ), /Tests skipped/ );
		assert.doesNotMatch( render( { qualityResult: 'cancelled', testsResult: 'skipped' } ), /Tests skipped/ );
	} );
} );
