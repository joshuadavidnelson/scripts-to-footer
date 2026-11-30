/**
 * An attachment page is a singular view of the `attachment` post type, which
 * is unsupported until a site opts it in.
 */
import { test } from '../../config/test';

/**
 * Internal dependencies
 */
import { expectLeftInHead, expectMovedToFooter } from '../../config/scripts';
import { fetchPlacement } from '../../config/front';
import { ensureBaseline, resetSite } from '../../config/seed';
import type { Baseline } from '../../config/seed';
import { setFilterOverrides } from '../../config/filter-overrides';
import { wpCli, wpCliOk } from '../../config/wp-cli';

test.describe( 'Attachment page', () => {
	let baseline: Baseline;
	let attachmentId = '';
	let pagesSetting: string | null = null;

	test.beforeAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
		baseline = await ensureBaseline( requestUtils );

		// WordPress 6.4+ can turn attachment pages off (and does on new
		// installs); remember the setting and turn them on. Earlier versions
		// always serve them.
		const current = await wpCli( [ 'option', 'get', 'wp_attachment_pages_enabled' ] );
		pagesSetting = 0 === current.exitCode ? current.stdout.trim() : null;
		await wpCliOk( [ 'option', 'update', 'wp_attachment_pages_enabled', '1' ] );

		attachmentId = ( await wpCliOk( [
			'post', 'create',
			'--post_type=attachment',
			'--post_status=inherit',
			`--post_parent=${ baseline.postId }`,
			'--post_mime_type=image/png',
			'--post_title=STF Attachment',
			'--post_name=stf-attachment',
			'--porcelain',
		] ) ).trim();
	} );

	test.afterEach( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
	} );

	test.afterAll( async ( { requestUtils } ) => {
		if ( attachmentId ) {
			await wpCli( [ 'post', 'delete', attachmentId, '--force' ] );
		}
		if ( null === pagesSetting ) {
			await wpCli( [ 'option', 'delete', 'wp_attachment_pages_enabled' ] );
		} else {
			await wpCliOk( [ 'option', 'update', 'wp_attachment_pages_enabled', pagesSetting ] );
		}
		await resetSite( requestUtils );
	} );

	test( 'is left in the head by default', async ( { baseURL } ) => {
		expectMovedToFooter( await fetchPlacement( baseURL, baseline.postLink ) );
		expectLeftInHead( await fetchPlacement( baseURL, `/?attachment_id=${ attachmentId }` ) );
	} );

	test( 'moves once attachment is a supported post type', async ( { requestUtils, baseURL } ) => {
		await setFilterOverrides( requestUtils, { scripts_to_footer_post_types: { append: [ 'attachment' ] } } );

		expectMovedToFooter( await fetchPlacement( baseURL, `/?attachment_id=${ attachmentId }` ) );
	} );
} );
