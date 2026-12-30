/**
 * Placement for a logged-in administrator, and for posts that are not
 * published: private posts, draft previews, and a private post as a visitor
 * sees it (a 404).
 */
import { request as playwrightRequest } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { test, expect } from '../../config/test';

/**
 * Internal dependencies
 */
import { ContentTracker, ensureBaseline, resetSite } from '../../config/seed';
import type { Baseline } from '../../config/seed';
import { setPluginOptions } from '../../config/plugin-state';
import { ADMIN_STORAGE_STATE } from '../../config/roles';
import {
	getPlacement,
	visitorContext,
	expectLeftInHead,
	expectMovedToFooter,
} from '../../config/scripts';

/**
 * A request context signed in as the administrator. The admin bar adds its
 * own scripts; the placement checks only look at the fixture's handles.
 *
 * @param baseURL Site base URL.
 */
async function adminContext( baseURL: string | undefined ): Promise< APIRequestContext > {
	return playwrightRequest.newContext( { baseURL, storageState: ADMIN_STORAGE_STATE } );
}

test.describe( 'Logged in and unpublished', () => {
	const tracker = new ContentTracker();
	let baseline: Baseline;

	test.beforeAll( async ( { requestUtils } ) => {
		await resetSite( requestUtils );
		baseline = await ensureBaseline( requestUtils );
	} );

	test.afterEach( async ( { requestUtils } ) => {
		await tracker.cleanup( requestUtils );
		await resetSite( requestUtils );
	} );

	test( 'a published post is placed the same for an administrator as for a visitor', async ( { baseURL } ) => {
		const admin = await adminContext( baseURL );
		const visitor = await visitorContext( baseURL );
		try {
			const asAdmin = await getPlacement( admin, baseline.postLink );
			expect( asAdmin.html ).toContain( 'id="wpadminbar"' );
			expectMovedToFooter( asAdmin );
			expectMovedToFooter( await getPlacement( visitor, baseline.postLink ) );
		} finally {
			await admin.dispose();
			await visitor.dispose();
		}
	} );

	test( 'a private post moves for an administrator', async ( { requestUtils, baseURL } ) => {
		const post = await tracker.create( requestUtils, { title: 'STF Private', content: 'x', status: 'private' } );
		const admin = await adminContext( baseURL );
		try {
			expectMovedToFooter( await getPlacement( admin, `/?p=${ post.id }` ) );
		} finally {
			await admin.dispose();
		}
	} );

	test( 'a draft preview moves for an administrator', async ( { requestUtils, baseURL } ) => {
		const post = await tracker.create( requestUtils, { title: 'STF Draft', content: 'x', status: 'draft' } );
		const admin = await adminContext( baseURL );
		try {
			expectMovedToFooter( await getPlacement( admin, `/?p=${ post.id }&preview=true` ) );
		} finally {
			await admin.dispose();
		}
	} );

	test( 'a private post is a 404 for a visitor, so the 404 option applies', async ( { requestUtils, baseURL } ) => {
		const post = await tracker.create( requestUtils, { title: 'STF Private Visitor', content: 'x', status: 'private' } );
		const visitor = await visitorContext( baseURL );
		try {
			expectMovedToFooter( await getPlacement( visitor, `/?p=${ post.id }`, 404 ) );

			await setPluginOptions( requestUtils, { stf_exclude_404: 1 } );
			expectLeftInHead( await getPlacement( visitor, `/?p=${ post.id }`, 404 ) );
		} finally {
			await visitor.dispose();
		}
	} );
} );
