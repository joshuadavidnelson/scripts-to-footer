/**
 * Shared knowledge about PHPMetrics summaries and quality-thresholds.json's
 * `metrics` block, used by check-metrics.ts (the CI gate) and the PR report.
 */

import type { MetricsSummary } from './lib/types.ts';

/** Where a thresholded metric lives in a PHPMetrics summary, and what to call it. */
export interface CatalogueEntry {
	readonly section: string;
	readonly label: string;
}

/** The result of checking one gated metric. */
export interface GateResult {
	readonly key: string;
	readonly label: string;
	readonly value: number | null;
	readonly max: number;
	readonly ok: boolean;
}

/**
 * quality-thresholds.json only stores numbers (metrics.max); this catalogue
 * is the schema knowledge of where each thresholded metric lives in a
 * PHPMetrics summary and what to call it in the table. A key present in
 * metrics.max but missing here is a config error, not silently dropped.
 */
export const CATALOGUE: Readonly<Record<string, CatalogueEntry>> = {
	critical: { section: 'Violations', label: 'Violations: critical' },
	error: { section: 'Violations', label: 'Violations: error' },
	avgCyclomaticComplexityByClass: { section: 'Complexity', label: 'Avg cyclomatic complexity / class' },
	logicalLinesByMethod: { section: 'LOC', label: 'Logical lines per method' },
	lackCohesionOfMethods: { section: 'OOP', label: 'Lack of cohesion of methods' },
	avgEfferentCoupling: { section: 'Coupling', label: 'Avg efferent coupling' },
};

/**
 * Reads one metric, treating anything non-numeric as absent.
 *
 * @param report  A PHPMetrics summary.
 * @param section Top-level group, e.g. 'Complexity'.
 * @param key     Metric name within the group.
 * @return The value, or null when the report omits it.
 */
export function value( report: MetricsSummary | null | undefined, section: string, key: string ): number | null {
	const found = report?.[ section ]?.[ key ];
	return typeof found === 'number' ? found : null;
}

/**
 * Looks a threshold key up in the catalogue.
 *
 * @param key A key from metrics.max or metrics.gate.
 * @return The catalogue entry.
 * @throws {Error} When the key is not catalogued.
 */
export function entryFor( key: string ): CatalogueEntry {
	const entry = Object.hasOwn( CATALOGUE, key ) ? CATALOGUE[ key ] : undefined;
	if ( ! entry ) {
		throw new Error(
			`"${ key }" is in quality-thresholds.json's metrics block but has no entry in CATALOGUE (.github/scripts/metrics.ts) — add one.`
		);
	}
	return entry;
}

/**
 * Checks the gated metrics against their ceilings.
 *
 * A gated metric the summary does not report is a failure, not a pass:
 * ignoring it would let a malformed summary switch the gate off.
 *
 * @param summary A PHPMetrics summary.
 * @param max     metrics.max, ceilings keyed by metric.
 * @param gate    metrics.gate, the keys that fail the build.
 * @return One entry per gated key.
 * @throws {Error} When a gate key is not catalogued or has no ceiling.
 */
export function checkGate( summary: MetricsSummary, max: Readonly<Record<string, number>>, gate: readonly string[] ): GateResult[] {
	return gate.map( ( key ) => {
		const { section, label } = entryFor( key );
		const ceiling = max[ key ];
		if ( typeof ceiling !== 'number' ) {
			throw new Error( `"${ key }" is in metrics.gate but has no ceiling in metrics.max.` );
		}
		const found = value( summary, section, key );
		return { key, label, value: found, max: ceiling, ok: found !== null && found <= ceiling };
	} );
}
