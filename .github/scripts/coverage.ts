/**
 * Parses a PHPUnit clover report into a common shape and checks it against
 * the floors in quality-thresholds.json.
 *
 * Used by check-coverage.ts and the PR report, and split out so the parsing
 * and floor logic can be unit tested without touching the filesystem.
 */

import type { CoverageMetric, ProjectCoverage } from './lib/types.ts';

/** The result of checking one metric against its floor. */
export interface FloorResult {
	readonly metric: string;
	readonly pct: number | null;
	readonly floor: number;
	readonly ok: boolean;
}

/**
 * Builds a metric, or null when nothing was measured.
 *
 * Xdebug line coverage never populates clover's conditionals attributes, so
 * total === 0 is the normal case for branches, not an error. A 0% for an
 * unmeasured metric would read as a catastrophic regression when it means
 * "no signal either way", so floor checks treat it as a pass.
 *
 * @param covered Covered count.
 * @param total   Total count.
 * @return The metric, or null.
 */
export function toMetric( covered: number | undefined, total: number | undefined ): CoverageMetric | null {
	if ( ! total ) {
		return null;
	}
	const coveredCount = covered ?? Number.NaN;
	return {
		covered: coveredCount,
		total,
		pct: Math.round( ( coveredCount / total ) * 10000 ) / 100,
	};
}

/**
 * Parses a PHPUnit clover XML report into project-level coverage metrics.
 *
 * Clover nests a <metrics> element inside every <file> and <class>, and
 * those come before the project total in document order. "files" is an
 * attribute only the project-level total carries, so matching on it finds
 * the right element however many file/class metrics precede it.
 *
 * @param xml Clover XML report contents.
 * @return Project coverage.
 * @throws {Error} When the XML has no project or no project-level metrics.
 */
export function parseClover( xml: string ): ProjectCoverage {
	const projectIndex = xml.indexOf( '<project' );
	if ( projectIndex === -1 ) {
		throw new Error( 'parseClover: no <project> element found in clover XML' );
	}

	const match = /<metrics\s+[^>]*\bfiles="[^"]*"[^>]*\/>/.exec( xml.slice( projectIndex ) );
	if ( ! match ) {
		throw new Error( 'parseClover: no project-level <metrics> element found' );
	}

	const attrs: Record<string, number> = {};
	for ( const [ , name, raw ] of match[ 0 ].matchAll( /(\w+)="([^"]*)"/g ) ) {
		if ( name !== undefined && raw !== undefined ) {
			attrs[ name ] = Number( raw );
		}
	}

	return {
		lines: toMetric( attrs.coveredstatements, attrs.statements ),
		methods: toMetric( attrs.coveredmethods, attrs.methods ),
		branches: toMetric( attrs.coveredconditionals, attrs.conditionals ),
	};
}

/**
 * Checks parsed coverage against a set of floors.
 *
 * A metric that was not measured (null) is never a failure. A floor key with
 * no matching entry in actual is a configuration error, not a pass: ignoring
 * it would let a typo in quality-thresholds.json disable a floor silently.
 *
 * @param actual Parsed coverage, as returned by parseClover.
 * @param floors Floor percentages keyed by metric name.
 * @return One entry per floor key.
 * @throws {Error} When a floor key is not a coverage metric.
 */
export function checkFloors( actual: ProjectCoverage, floors: Readonly<Record<string, number>> ): FloorResult[] {
	return Object.keys( floors ).map( ( metric ) => {
		if ( ! ( metric in actual ) ) {
			throw new Error( `checkFloors: "${ metric }" is not a known coverage metric` );
		}

		const floor = floors[ metric ] as number;
		const data = actual[ metric as keyof ProjectCoverage ];

		if ( data === null ) {
			return { metric, pct: null, floor, ok: true };
		}

		return { metric, pct: data.pct, floor, ok: data.pct >= floor };
	} );
}
