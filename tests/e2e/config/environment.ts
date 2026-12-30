/**
 * Which wp-env environment the suite runs against.
 *
 * wp-env 12 deprecates the built-in `tests` environment (`testsEnvironment`,
 * `tests-cli`) in favour of separate config files. Each file gets its own
 * containers, database and port, so the single site, the multisite network
 * and the dev site on 8888 never touch each other.
 *
 * `npm run test:e2e:multisite` sets `STF_MULTISITE=1`.
 */
export const IS_MULTISITE = '1' === process.env.STF_MULTISITE;

/** Path of the environment's wp-env config, from the repo root. */
export const WP_ENV_CONFIG = IS_MULTISITE ? '.wp-env.multisite.json' : '.wp-env.test.json';

/** Port of the environment, as set in its wp-env config. */
export const TESTS_PORT = IS_MULTISITE ? 8890 : 8889;
