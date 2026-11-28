/**
 * GitHub Actions workflow commands for log annotations.
 */

/** The annotation levels a step can emit. */
export type AnnotationLevel = 'error' | 'warning' | 'notice';

/**
 * Escapes a message the way the runner expects inside a workflow command, so
 * a multi-line message stays one annotation instead of being cut at the
 * first newline.
 *
 * @param message Raw message text.
 * @return The escaped text.
 */
export function escapeData( message: string ): string {
	return message.replace( /%/g, '%25' ).replace( /\r/g, '%0D' ).replace( /\n/g, '%0A' );
}

/**
 * Formats a workflow annotation line, e.g. `::error::Something broke`.
 *
 * @param level   Annotation level.
 * @param message Message to show.
 * @param title   Optional annotation title.
 * @return The line to print.
 */
export function annotation( level: AnnotationLevel, message: string, title?: string ): string {
	const props = title === undefined ? '' : ` title=${ escapeData( title ).replace( /:/g, '%3A' ).replace( /,/g, '%2C' ) }`;
	return `::${ level }${ props }::${ escapeData( message ) }`;
}
