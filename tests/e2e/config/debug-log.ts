/**
 * Reading the e2e site's PHP debug log, and finding the diagnostics the
 * plugin's own files raised in it.
 *
 * The log is read through the `stf-test/v1/debug-log` fixture route (see
 * tests/e2e/fixtures/stf-test-api.php) rather than WP-CLI, so the per-test
 * check in {@link ./test.ts} costs two REST calls instead of two
 * `docker exec`s.
 */
import type { RequestUtils } from '@wordpress/e2e-test-utils-playwright';

/**
 * Internal dependencies
 */
import { TEST_API } from './roles';

/** The path fragment that marks a log entry as coming from the plugin. */
export const PLUGIN_PATH = '/plugins/scripts-to-footer/';

/**
 * The start of a PHP diagnostic entry, after the log's `[timestamp] ` prefix.
 * Covers every level the suite fails on: fatals, warnings, notices and
 * deprecations (including their `User` variants from trigger_error()).
 */
const DIAGNOSTIC = /^PHP (?:Fatal error|Parse error|Warning|Notice|Deprecated|Strict Standards|User (?:Error|Warning|Notice|Deprecated))/;

/** The `[28-Nov-2026 10:00:00 UTC] ` prefix PHP puts on each entry. */
const TIMESTAMP = /^\[[^\]]*\] /;

/**
 * Current size of the debug log in bytes (0 when it does not exist yet).
 *
 * @param requestUtils Admin request utils.
 */
export async function debugLogSize( requestUtils: RequestUtils ): Promise< number > {
	const { size } = await requestUtils.rest< { size: number } >( { path: `/${ TEST_API }/debug-log` } );
	return size;
}

/**
 * The debug log text written after byte `offset`.
 *
 * @param requestUtils Admin request utils.
 * @param offset       Byte offset from {@link debugLogSize}.
 */
export async function readDebugLogSince( requestUtils: RequestUtils, offset: number ): Promise< string > {
	const { text } = await requestUtils.rest< { text: string } >( {
		path: `/${ TEST_API }/debug-log`,
		params: { offset },
	} );
	return text;
}

/**
 * Append a raw line to the debug log, as PHP's error_log() would.
 *
 * @param requestUtils Admin request utils.
 * @param line         Line to log (PHP adds the timestamp).
 */
export async function appendDebugLogLine( requestUtils: RequestUtils, line: string ): Promise< void > {
	await requestUtils.rest( { method: 'POST', path: `/${ TEST_API }/debug-log`, data: { line } } );
}

/**
 * Split a log into entries. An entry is a timestamped line plus any
 * continuation lines after it, such as a fatal error's stack trace.
 *
 * @param log Debug log text.
 * @return Entries with the timestamp prefix removed, in order.
 */
export function logEntries( log: string ): string[] {
	const entries: string[] = [];
	for ( const line of log.split( '\n' ) ) {
		if ( TIMESTAMP.test( line ) || entries.length === 0 ) {
			entries.push( line.replace( TIMESTAMP, '' ) );
		} else if ( line !== '' ) {
			entries[ entries.length - 1 ] += `\n${ line }`;
		}
	}
	return entries.filter( ( entry ) => entry !== '' );
}

/**
 * The PHP diagnostics in `log` that the plugin's own files raised: entries at
 * a level in {@link DIAGNOSTIC} whose text (including a stack trace) names
 * {@link PLUGIN_PATH}. Core, theme, fixture and other-plugin entries are
 * ignored, as are entries matching an `allowed` pattern.
 *
 * @param log     Debug log text.
 * @param allowed Patterns for entries a test expects and accepts.
 */
export function pluginDiagnostics( log: string, allowed: readonly RegExp[] = [] ): string[] {
	return logEntries( log ).filter(
		( entry ) =>
			DIAGNOSTIC.test( entry ) &&
			entry.includes( PLUGIN_PATH ) &&
			! allowed.some( ( pattern ) => pattern.test( entry ) )
	);
}
