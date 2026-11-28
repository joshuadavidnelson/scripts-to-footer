/**
 * Shapes shared by the report and gate scripts.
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

/** The names of the metrics a ProjectCoverage carries. */
export type CoverageMetricKey = keyof ProjectCoverage;

/** Coverage for the PR report; a side with no data is an empty object. */
export interface CoverageReport {
	readonly php: Partial<ProjectCoverage>;
}

/** A PHPMetrics summary: groups of named values. */
export type MetricsSummary = Record<string, Record<string, unknown> | undefined>;

/** The parts of quality-thresholds.json the scripts read. */
export interface Thresholds {
	readonly coverage?: Record<string, Record<string, number> | undefined>;
	readonly metrics?: {
		readonly max?: Record<string, number>;
		readonly gate?: readonly string[];
	};
}

/** One tool's entry in the report-quality artifact. */
export interface QualityOutcome {
	readonly outcome?: string;
}

/** The report-quality artifact. */
export type QualityReport = Record<string, QualityOutcome | undefined>;
