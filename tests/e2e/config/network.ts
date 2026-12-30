/**
 * The test network that `tests/bin/seed-multisite.sh` sets up.
 */
import { runInCli, wpCliOk, expectCliSuccess } from './wp-cli';

/**
 * Path of each site. The plugin starts active on `main` and `second`, and
 * inactive on `third`.
 */
export const SITES = { main: '/', second: '/second/', third: '/third/' } as const;

export type Site = keyof typeof SITES;

/** Administers `second` only, and is not a super admin. */
export const SITE_ADMIN = { username: 'stfsiteadmin', password: 'stf-siteadmin-password' };

/** The seeded post that every site has. */
export function networkPostUrl( site: Site ): string {
	return `${ SITES[ site ] }?name=stf-network-post`;
}

/**
 * Run a `wp` command on one site and throw unless it exited cleanly.
 *
 * @param baseURL Base URL of the main site.
 * @param site    Site to run it on.
 * @param args    `wp` arguments, already split.
 * @return Trimmed stdout.
 */
export async function wpOnSite( baseURL: string | undefined, site: Site, args: string[] ): Promise< string > {
	return wpCliOk( [ ...args, `--url=${ new URL( SITES[ site ], baseURL ).href }` ] );
}

/** Put the network back in its seeded state, after a spec changed where the plugin is active. */
export async function reseedNetwork(): Promise< void > {
	expectCliSuccess(
		await runInCli( [ 'bash', 'wp-content/plugins/scripts-to-footer/tests/bin/seed-multisite.sh' ] ),
		'seed-multisite.sh'
	);
}
