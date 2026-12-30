/**
 * External dependencies
 */
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import type { PlaywrightTestConfig } from '@playwright/test';

/**
 * Internal dependencies
 */
import { IS_MULTISITE, TESTS_PORT } from './tests/e2e/config/environment';
import { ADMIN_STORAGE_STATE } from './tests/e2e/config/roles';

// Must be set before `@wordpress/scripts`' shared config is required below:
// it reads these at require time.
process.env.WP_BASE_URL ??= `http://localhost:${ TESTS_PORT }`;
process.env.WP_ARTIFACTS_PATH ??= path.join( __dirname, 'artifacts' );
process.env.STORAGE_STATE_PATH ??= ADMIN_STORAGE_STATE;

// eslint-disable-next-line @typescript-eslint/no-var-requires -- deliberately loaded after the env vars above.
const baseConfig: PlaywrightTestConfig = require( '@wordpress/scripts/config/playwright.config.js' );

const chrome = {
	...devices[ 'Desktop Chrome' ],
	storageState: ADMIN_STORAGE_STATE,
};

/** Specs in a `multisite/` folder need the network, so a single site skips them. */
const MULTISITE_ONLY = /\/multisite\//;

/**
 * The shared specs that also run on multisite: the ones a network could
 * change, through capabilities, admin screens or where data is stored. The
 * rest check script placement rules that don't depend on the install type.
 */
const SHARED_ON_MULTISITE = [
	/\/specs\/admin\/(metabox|plugins-screen|settings|upgrade)\.spec\.ts$/,
	/\/specs\/frontend\/default\.spec\.ts$/,
	/\/specs\/roles\/.*\.spec\.ts$/,
];

/**
 * E2E configuration for Scripts to Footer.
 *
 * Starts from the WordPress defaults shipped by `@wordpress/scripts` and
 * overrides only what this plugin needs: its own test tree and global setup,
 * serial execution against one shared site, and the e2e wp-env environment
 * as the web server.
 */
export default defineConfig( {
	...baseConfig,

	testDir: path.join( __dirname, 'tests', 'e2e' ),

	globalSetup: './tests/e2e/config/global-setup.ts',

	// Pinned, not inherited: every spec shares one site and its options.
	workers: 1,
	fullyParallel: false,

	// Pinned to 0 (the shared config retries twice on CI): a retry would turn
	// a race in a settings or meta box save into a silent pass.
	retries: 0,

	use: {
		...baseConfig.use,
		storageState: ADMIN_STORAGE_STATE,
		trace: 'retain-on-failure',
	},

	webServer: {
		command: IS_MULTISITE ? 'npm run env:multisite:start' : 'npm run env:test:start',
		port: TESTS_PORT,
		timeout: 600_000,
		reuseExistingServer: true,
	},

	projects: [
		{
			name: 'auth',
			testMatch: /auth\.setup\.ts$/,
		},
		// The gate: proves the environment, plugin, theme and fixtures are up
		// before anything else runs, so a broken harness fails once, fast,
		// instead of as dozens of misleading assertion failures.
		{
			name: 'smoke',
			use: chrome,
			testMatch: /\/smoke\.spec\.ts$/,
			dependencies: [ 'auth' ],
		},
		{
			name: 'chromium',
			use: chrome,
			testMatch: IS_MULTISITE ? [ ...SHARED_ON_MULTISITE, /\/specs\/multisite\/.*\.spec\.ts$/ ] : /.*\.spec\.ts$/,
			testIgnore: [ /\/smoke\.spec\.ts$/, /\/specs\/lifecycle\//, ...( IS_MULTISITE ? [] : [ MULTISITE_ONLY ] ) ],
			dependencies: [ 'smoke' ],
		},
		// Deactivates, reactivates and uninstalls the plugin, so it runs
		// only after every other spec has finished. A new state-mutating spec
		// belongs in specs/lifecycle/ and needs no change here.
		{
			name: 'lifecycle',
			use: chrome,
			testMatch: /\/specs\/lifecycle\/.*\.spec\.ts$/,
			// On a network, lifecycle/multisite/uninstall.spec.ts replaces the single-site uninstall.
			testIgnore: IS_MULTISITE ? /\/lifecycle\/uninstall\.spec\.ts$/ : MULTISITE_ONLY,
			dependencies: [ 'chromium' ],
		},
	],
} );
