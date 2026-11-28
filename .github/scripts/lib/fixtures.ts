/**
 * Clover report fixtures shared by the tests.
 */

/**
 * Wraps project metrics in a minimal clover document.
 *
 * @param project Attributes of the project-level <metrics> element.
 * @param extra   Markup to place before the project metrics, e.g. a <file>.
 * @return The clover XML.
 */
export const clover = ( project: string, extra = '' ): string =>
	`<?xml version="1.0"?><coverage><project timestamp="1">${ extra }<metrics ${ project }/></project></coverage>`;


/** Project metrics with 95% lines, 90% methods and no branches. */
export const PROJECT =
	'files="3" loc="100" ncloc="90" classes="2" methods="10" coveredmethods="9" statements="100" coveredstatements="95" conditionals="0" coveredconditionals="0" elements="110" coveredelements="104"';
