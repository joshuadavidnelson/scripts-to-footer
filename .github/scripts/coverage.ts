/**
 * Parses a PHPUnit clover report and checks it against coverage floors.
 */

/** One coverage measurement. */
export interface CoverageMetric {
	readonly covered: number;
	readonly total: number;
	readonly pct: number;
}

/** Project-level coverage; null means nothing was measured. */
export interface ProjectCoverage {
	readonly lines: CoverageMetric | null;
	readonly methods: CoverageMetric | null;
	readonly branches: CoverageMetric | null;
}

/** The result of checking one metric against its floor. */
export interface FloorResult {
	readonly metric: string;
	readonly pct: number | null;
	readonly floor: number;
	readonly ok: boolean;
}

/**
 * Builds a metric, or null when nothing was measured. Xdebug line coverage
 * never populates clover's conditionals, so a zero total (branches) means
 * "no signal", not 0%.
 */
function toMetric( covered: number | undefined, total: number | undefined ): CoverageMetric | null {
	if ( ! total ) {
		return null;
	}
	const coveredCount = covered ?? Number.NaN;
	return { covered: coveredCount, total, pct: Math.round( ( coveredCount / total ) * 10000 ) / 100 };
}

/**
 * Parses a PHPUnit clover XML report into project-level coverage metrics.
 *
 * Clover nests a <metrics> element in every <file> and <class>, ahead of the
 * project total. Only the project-level one carries a "files" attribute, so
 * matching on it finds the right element however many precede it.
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
		attrs[ name as string ] = Number( raw );
	}
	return {
		lines: toMetric( attrs.coveredstatements, attrs.statements ),
		methods: toMetric( attrs.coveredmethods, attrs.methods ),
		branches: toMetric( attrs.coveredconditionals, attrs.conditionals ),
	};
}

/**
 * Checks parsed coverage against floors. An unmeasured metric passes; a floor
 * key that is not a coverage metric throws, so a typo in
 * quality-thresholds.json cannot switch a floor off silently.
 *
 * @param actual Parsed coverage.
 * @param floors Floor percentages keyed by metric name.
 * @return One entry per floor key.
 */
export function checkFloors( actual: ProjectCoverage, floors: Readonly<Record<string, number>> ): FloorResult[] {
	return Object.entries( floors ).map( ( [ metric, floor ] ) => {
		if ( ! ( metric in actual ) ) {
			throw new Error( `checkFloors: "${ metric }" is not a known coverage metric` );
		}
		const data = actual[ metric as keyof ProjectCoverage ];
		return { metric, pct: data?.pct ?? null, floor, ok: data === null || data.pct >= floor };
	} );
}
