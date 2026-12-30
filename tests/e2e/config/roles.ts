import path from 'node:path';

/**
 * Internal dependencies
 */
import { IS_MULTISITE } from './environment';

/**
 * Directory holding each role's authenticated browser storage state.
 *
 * Written by `global-setup.ts` (admin) and `auth.setup.ts` (other roles).
 * Git-ignored: it holds live session cookies. Each environment has its own,
 * so a run against one never reuses the other's cookies.
 */
export const AUTH_DIR = path.join( __dirname, '..', '..', '..', 'playwright', '.auth', IS_MULTISITE ? 'multisite' : 'single' );

/**
 * Roles the harness keeps a signed-in browser state for.
 */
export const ROLES = [ 'administrator', 'editor', 'author', 'subscriber', 'plugin_manager' ] as const;

export type Role = ( typeof ROLES )[ number ];

/**
 * A custom role `auth.setup.ts` creates with WP-CLI: it can activate plugins
 * but not install them, so the plugins screen shows it the plugin's
 * Settings link but not its row meta links.
 */
export const PLUGIN_MANAGER_ROLE = 'stf_plugin_manager';

/** Capabilities of {@link PLUGIN_MANAGER_ROLE}. */
export const PLUGIN_MANAGER_CAPS = [ 'read', 'activate_plugins' ];

/**
 * Non-admin users created by `auth.setup.ts`, keyed by role.
 *
 * Passwords are fixed (throwaway local env). The `stf` prefix lets
 * `auth.setup.ts` find these users with one `/wp/v2/users` search. Usernames
 * are letters and digits only, because multisite rejects anything else.
 */
export const ROLE_USERS: Record<
	Exclude< Role, 'administrator' >,
	{ username: string; password: string; email: string; roles: string[] }
> = {
	editor: {
		username: 'stfeditor',
		password: 'stf-editor-password',
		email: 'stfeditor@example.com',
		roles: [ 'editor' ],
	},
	author: {
		username: 'stfauthor',
		password: 'stf-author-password',
		email: 'stfauthor@example.com',
		roles: [ 'author' ],
	},
	subscriber: {
		username: 'stfsubscriber',
		password: 'stf-subscriber-password',
		email: 'stfsubscriber@example.com',
		roles: [ 'subscriber' ],
	},
	plugin_manager: {
		username: 'stfpluginmanager',
		password: 'stf-plugin-manager-password',
		email: 'stfpluginmanager@example.com',
		roles: [ PLUGIN_MANAGER_ROLE ],
	},
};

/**
 * Absolute path to the stored authentication state for a role.
 *
 * @param role Role to resolve the storage state for.
 */
export function storageStatePath( role: Role ): string {
	return path.join( AUTH_DIR, `${ role }.json` );
}

/**
 * Storage state used by every project unless a spec opts into another role.
 */
export const ADMIN_STORAGE_STATE = storageStatePath( 'administrator' );

/**
 * Slug of the plugin under test, as `RequestUtils.activatePlugin()` keys it
 * (the kebab-cased plugin name from `/wp/v2/plugins`).
 */
export const PLUGIN_SLUG = 'scripts-to-footer';

/**
 * Plugin basename, as WP-CLI and `/wp/v2/plugins/<plugin>` expect it.
 */
export const PLUGIN_FILE = 'scripts-to-footer/scripts-to-footer.php';

/**
 * The classic theme every spec runs under, except `theme/block-theme.spec.ts`.
 *
 * Pinned rather than inherited, because the default theme varies by WordPress
 * version. Twenty Twenty-One needs WordPress 5.3, the plugin's own floor.
 */
export const THEME_SLUG = 'twentytwentyone';

/**
 * The block theme `theme/block-theme.spec.ts` switches to (WordPress 6.7+).
 */
export const BLOCK_THEME_SLUG = 'twentytwentyfive';

/**
 * Namespace of the mu-plugin test API.
 *
 * @see tests/e2e/fixtures/stf-test-api.php
 */
export const TEST_API = 'stf-test/v1';
