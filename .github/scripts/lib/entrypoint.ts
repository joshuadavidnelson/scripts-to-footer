/**
 * Helpers for thin CLI entrypoints.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Whether the module with this URL is the script Node was started with.
 * Lets a file export its functions for tests and still run as a CLI.
 *
 * @param metaUrl The module's `import.meta.url`.
 * @param argv1   The script path Node was started with.
 * @return True when the module is the entry script.
 */
export function isMain( metaUrl: string, argv1: string | undefined = process.argv[ 1 ] ): boolean {
	return argv1 !== undefined && fileURLToPath( metaUrl ) === path.resolve( argv1 );
}
