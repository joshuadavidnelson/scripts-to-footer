/**
 * Loads the report-* artifacts into the input the renderer takes.
 */

import path from 'node:path';

import { parseClover } from '../coverage.ts';
import type { MetricsSummary, QualityReport, Thresholds } from '../lib/types.ts';
import type { Reader } from '../lib/io.ts';
import type { CoverageInput } from './coverage-section.ts';
import type { MetricsInput } from './metrics-section.ts';

/** The sections that have data, ready for renderPrReport. */
export interface LoadedReports {
	readonly quality: QualityReport | null;
	readonly metrics: MetricsInput | null;
	readonly coverage: CoverageInput | null;
}

/**
 * Finds a report file. download-artifact puts each report-* artifact in its
 * own subdirectory of the reports directory; a file directly in the reports
 * directory works too, for local runs.
 *
 * @param reader     Filesystem to look in.
 * @param reportsDir The reports directory.
 * @param artifact   Artifact (subdirectory) name.
 * @param file       File name within the artifact.
 * @return The path of the file, or undefined when it is absent.
 */
export function findReport( reader: Reader, reportsDir: string, artifact: string, file: string ): string | undefined {
	return [ path.join( reportsDir, artifact, file ), path.join( reportsDir, file ) ].find( ( candidate ) => reader.exists( candidate ) );
}

/**
 * Reads whichever report sections exist.
 *
 * @param reader     Filesystem to read from.
 * @param reportsDir Directory holding the downloaded report-* artifacts.
 * @param thresholds Parsed quality-thresholds.json.
 * @return The data for each section, null where its artifact is absent.
 */
export function loadReports( reader: Reader, reportsDir: string, thresholds: Thresholds ): LoadedReports {
	const readJson = <T>( artifact: string, file: string ): T | null => {
		const found = findReport( reader, reportsDir, artifact, file );
		return found ? ( JSON.parse( reader.read( found ) ) as T ) : null;
	};

	const quality = readJson<QualityReport>( 'report-quality', 'quality.json' );

	const headSummary = readJson<MetricsSummary>( 'report-metrics', 'metrics-summary.json' );
	const baseSummary = readJson<MetricsSummary>( 'report-metrics', 'base-summary.json' );
	const metrics = headSummary ? { head: headSummary, base: baseSummary || {}, max: thresholds.metrics?.max ?? {} } : null;

	// Absent until the Tests workflow uploads report-coverage.
	let coverage: CoverageInput | null = null;
	const headClover = findReport( reader, reportsDir, 'report-coverage', 'php-clover.xml' );
	if ( headClover ) {
		const baseClover = findReport( reader, reportsDir, 'report-coverage', 'php-base-clover.xml' );
		coverage = {
			head: { php: parseClover( reader.read( headClover ) ) },
			base: { php: baseClover ? parseClover( reader.read( baseClover ) ) : {} },
			floors: thresholds.coverage,
		};
	}

	return { quality, metrics, coverage };
}
