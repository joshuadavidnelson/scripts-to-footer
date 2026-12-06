/**
 * The "Scripts to Footer Settings" meta box in the block editor: the
 * per-post `stf_exclude` switch, its legacy `'on'` value, and its absence on
 * unsupported post types.
 */
import { test, expect } from '../../config/test';

/**
 * Internal dependencies
 */
import { ContentTracker, ensureBaseline, resetBaselineMeta, resetSite, CPT, EMPTY_CPT } from '../../config/seed';
import type { Baseline } from '../../config/seed';
import { getExcludeMeta, setExcludeMeta } from '../../config/plugin-state';
import { wpCli, wpCliOk } from '../../config/wp-cli';
import { setFilterOverrides } from '../../config/filter-overrides';
import { openMetaBoxes, saveWithMetaBoxes, excludeCheckbox, metaBox } from '../../config/editor';
import {
	getPlacement,
	visitorContext,
	expectMovedToFooter,
	expectLeftInHead,
} from '../../config/scripts';

test.describe( 'Meta box', () => {
	const tracker = new ContentTracker();
	let baseline: Baseline;

	test.beforeAll( async ( { requestUtils } ) => {
		baseline = await ensureBaseline( requestUtils );
		await resetSite( requestUtils );
	} );

	test.afterEach( async ( { requestUtils } ) => {
		await tracker.cleanup( requestUtils );
		await resetBaselineMeta( requestUtils, baseline );
		await resetSite( requestUtils );
	} );

	test( 'checking the box and updating stores 1 and keeps scripts in the head; unchecking restores', async ( { admin, page, requestUtils, baseURL } ) => {
		const post = await tracker.create( requestUtils, { title: 'STF Metabox Toggle', content: 'x' } );
		const visitor = await visitorContext( baseURL );
		try {
			expectMovedToFooter( await getPlacement( visitor, post.link ) );

			await admin.editPost( post.id );
			await openMetaBoxes( page );
			await expect( metaBox( page ).locator( '.hndle, h2' ).first() ).toContainText( 'Scripts to Footer Settings' );
			const checkbox = excludeCheckbox( page );
			await expect( checkbox ).not.toBeChecked();

			await checkbox.check();
			await saveWithMetaBoxes( page );

			expect( await getExcludeMeta( requestUtils, post.id ) ).toEqual( { exists: true, value: '1' } );
			expectLeftInHead( await getPlacement( visitor, post.link ) );

			await page.reload();
			await openMetaBoxes( page );
			await expect( excludeCheckbox( page ) ).toBeChecked();

			await excludeCheckbox( page ).uncheck();
			await saveWithMetaBoxes( page );

			expect( ( await getExcludeMeta( requestUtils, post.id ) ).exists ).toBe( false );
			expectMovedToFooter( await getPlacement( visitor, post.link ) );
		} finally {
			await visitor.dispose();
		}
	} );

	test( 'legacy "on" meta seeded through the test API is honored on the front end', async ( { requestUtils, baseURL } ) => {
		const post = await tracker.create( requestUtils, { title: 'STF Legacy Api', content: 'x' } );
		const visitor = await visitorContext( baseURL );
		try {

			await setExcludeMeta( requestUtils, post.id, 'on' );
			expect( await getExcludeMeta( requestUtils, post.id ) ).toEqual( { exists: true, value: 'on' } );
			expectLeftInHead( await getPlacement( visitor, post.link ) );

			await setExcludeMeta( requestUtils, post.id, null );
			expectMovedToFooter( await getPlacement( visitor, post.link ) );
		} finally {
			await visitor.dispose();
		}
	} );

	test( 'legacy "on" meta seeded with WP-CLI is honored on the front end', async ( { requestUtils, baseURL } ) => {
		const post = await tracker.create( requestUtils, { title: 'STF Legacy Cli', content: 'x' } );
		const visitor = await visitorContext( baseURL );
		try {

			await wpCliOk( [ 'post', 'meta', 'update', String( post.id ), 'stf_exclude', 'on' ] );
			expect( await getExcludeMeta( requestUtils, post.id ) ).toEqual( { exists: true, value: 'on' } );
			expectLeftInHead( await getPlacement( visitor, post.link ) );

			await setExcludeMeta( requestUtils, post.id, null );
			expectMovedToFooter( await getPlacement( visitor, post.link ) );
		} finally {
			await visitor.dispose();
		}
	} );

	test( 'opening a legacy "on" post shows the box checked and migrates the meta to 1', async ( { admin, page, requestUtils, baseURL } ) => {
		const post = await tracker.create( requestUtils, { title: 'STF Legacy Migrate', content: 'x' } );
		await setExcludeMeta( requestUtils, post.id, 'on' );

		await admin.editPost( post.id );
		await openMetaBoxes( page );
		await expect( excludeCheckbox( page ) ).toBeChecked();

		expect( await getExcludeMeta( requestUtils, post.id ) ).toEqual( { exists: true, value: '1' } );

		const visitor = await visitorContext( baseURL );
		try {
			expectLeftInHead( await getPlacement( visitor, post.link ) );
		} finally {
			await visitor.dispose();
		}
	} );

	test( 'the meta box appears for posts and pages but not for the unsupported custom post type', async ( { admin, page, requestUtils } ) => {
		const pagePost = await tracker.create( requestUtils, { title: 'STF Metabox Page', content: 'x' }, 'pages' );

		await admin.editPost( baseline.postId );
		await openMetaBoxes( page );
		await expect( metaBox( page ) ).toBeVisible();
		await expect( excludeCheckbox( page ) ).toHaveCount( 1 );

		await admin.editPost( pagePost.id );
		await openMetaBoxes( page );
		await expect( metaBox( page ) ).toBeVisible();

		// The editor is fully loaded for the CPT item, yet no box is added.
		await admin.editPost( baseline.itemId );
		await expect( page.getByRole( 'region', { name: 'Editor top bar' } ) ).toBeVisible();
		await expect( metaBox( page ) ).toHaveCount( 0 );
		await expect( excludeCheckbox( page ) ).toHaveCount( 0 );
	} );

	test.describe( 'stored meta values', () => {
		// Any truthy stored value excludes; '0', '' and 0 do not.
		for ( const value of [ '0', '', 0 ] ) {
			test( `meta ${ JSON.stringify( value ) } does not exclude the post`, async ( { requestUtils, baseURL } ) => {
				await setExcludeMeta( requestUtils, baseline.postId, value );
				expect( ( await getExcludeMeta( requestUtils, baseline.postId ) ).exists ).toBe( true );

				const visitor = await visitorContext( baseURL );
				try {
					expectMovedToFooter( await getPlacement( visitor, baseline.postLink ) );
				} finally {
					await visitor.dispose();
				}
			} );
		}

		for ( const value of [ 'yes', 'true' ] ) {
			test( `meta ${ JSON.stringify( value ) } excludes the post`, async ( { requestUtils, baseURL } ) => {
				await setExcludeMeta( requestUtils, baseline.postId, value );

				const visitor = await visitorContext( baseURL );
				try {
					expectLeftInHead( await getPlacement( visitor, baseline.postLink ) );
				} finally {
					await visitor.dispose();
				}
			} );
		}

		test( 'meta "0" opens unchecked, and saving unchecked deletes it', async ( { admin, page, requestUtils } ) => {
			await setExcludeMeta( requestUtils, baseline.postId, '0' );

			await admin.editPost( baseline.postId );
			await openMetaBoxes( page );
			await expect( excludeCheckbox( page ) ).not.toBeChecked();
			await saveWithMetaBoxes( page );

			expect( ( await getExcludeMeta( requestUtils, baseline.postId ) ).exists ).toBe( false );
		} );

		test( 'meta "yes" excludes, yet opens unchecked, so saving unchecked re-includes the post', async ( { admin, page, requestUtils, baseURL } ) => {
			// The box is checked only for a stored 1 (or the legacy 'on'); other
			// truthy values exclude on the front end but render unchecked.
			await setExcludeMeta( requestUtils, baseline.postId, 'yes' );

			await admin.editPost( baseline.postId );
			await openMetaBoxes( page );
			await expect( excludeCheckbox( page ) ).not.toBeChecked();
			await saveWithMetaBoxes( page );

			expect( ( await getExcludeMeta( requestUtils, baseline.postId ) ).exists ).toBe( false );
			const visitor = await visitorContext( baseURL );
			try {
				expectMovedToFooter( await getPlacement( visitor, baseline.postLink ) );
			} finally {
				await visitor.dispose();
			}
		} );
	} );

	test.describe( 'saves that do not go through the meta box', () => {
		// The meta is written only by a save that carries the meta box's nonce.
		async function expectStillExcluded( requestUtils: Parameters< typeof getExcludeMeta >[ 0 ], baseURL: string | undefined, id: number, link: string ) {
			expect( await getExcludeMeta( requestUtils, id ) ).toEqual( { exists: true, value: '1' } );
			const visitor = await visitorContext( baseURL );
			try {
				expectLeftInHead( await getPlacement( visitor, link ) );
			} finally {
				await visitor.dispose();
			}
		}

		test( 'a WP-CLI title update keeps the meta', async ( { requestUtils, baseURL } ) => {
			const post = await tracker.create( requestUtils, { title: 'STF Save Cli', content: 'x' } );
			await setExcludeMeta( requestUtils, post.id, 1 );

			await wpCliOk( [ 'post', 'update', String( post.id ), '--post_title=STF Save Cli Renamed' ] );

			await expectStillExcluded( requestUtils, baseURL, post.id, post.link );
		} );

		test( 'a REST title update keeps the meta', async ( { requestUtils, baseURL } ) => {
			const post = await tracker.create( requestUtils, { title: 'STF Save Rest', content: 'x' } );
			await setExcludeMeta( requestUtils, post.id, 1 );

			await requestUtils.rest( { method: 'POST', path: `/wp/v2/posts/${ post.id }`, data: { title: 'STF Save Rest Renamed' } } );

			await expectStillExcluded( requestUtils, baseURL, post.id, post.link );
		} );

		test( 'a Quick Edit title update keeps the meta', async ( { admin, page, requestUtils, baseURL } ) => {
			const post = await tracker.create( requestUtils, { title: 'STF Save Quick Edit', content: 'x' } );
			await setExcludeMeta( requestUtils, post.id, 1 );

			await admin.visitAdminPage( 'edit.php', 's=STF+Save+Quick+Edit' );
			const row = page.locator( `#post-${ post.id }` );
			await row.hover();
			await row.locator( 'button.editinline' ).click();
			const editor = page.locator( '#inline-edit, tr.inline-edit-row' ).filter( { has: page.locator( 'input[name="post_title"]' ) } ).first();
			await editor.locator( 'input[name="post_title"]' ).fill( 'STF Save Quick Edit Renamed' );
			const saved = page.waitForResponse( ( response ) => response.url().includes( 'admin-ajax.php' ) && response.request().method() === 'POST' );
			await editor.locator( 'button.save' ).click();
			expect( ( await saved ).ok() ).toBe( true );
			await expect( page.locator( `#post-${ post.id }` ) ).toContainText( 'STF Save Quick Edit Renamed' );

			await expectStillExcluded( requestUtils, baseURL, post.id, post.link );
		} );
	} );

	test.describe( 'on other post types and editors', () => {
		test( 'an opted-in CPT gets the box in the block editor, and it takes effect', async ( { admin, page, requestUtils, baseURL } ) => {
			await setFilterOverrides( requestUtils, { scripts_to_footer_post_types: { append: [ CPT ] } } );

			await admin.editPost( baseline.itemId );
			await openMetaBoxes( page );
			await expect( excludeCheckbox( page ) ).not.toBeChecked();
			await excludeCheckbox( page ).check();
			await saveWithMetaBoxes( page );

			expect( await getExcludeMeta( requestUtils, baseline.itemId ) ).toEqual( { exists: true, value: '1' } );
			const visitor = await visitorContext( baseURL );
			try {
				expectLeftInHead( await getPlacement( visitor, baseline.itemLink ) );
			} finally {
				await visitor.dispose();
			}
		} );

		test( 'an opted-in type without REST support gets the box in the classic editor', async ( { page, requestUtils } ) => {
			// show_in_rest is false for this type, so it opens in the classic editor.
			await setFilterOverrides( requestUtils, { scripts_to_footer_post_types: { append: [ EMPTY_CPT ] } } );
			const id = ( await wpCliOk( [ 'post', 'create', `--post_type=${ EMPTY_CPT }`, '--post_status=publish', '--post_title=STF Classic', '--porcelain' ] ) ).trim();
			try {
				await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
				await expect( page.locator( '#publish' ) ).toBeVisible();
				await expect( metaBox( page ) ).toBeVisible();
				await expect( metaBox( page ).locator( 'label[for="stf_exclude"]' ) ).toHaveText( 'Turn Plugin Off' );

				await excludeCheckbox( page ).check();
				await page.locator( '#publish' ).click();
				await expect( page.locator( '#message' ) ).toBeVisible();

				expect( await getExcludeMeta( requestUtils, Number( id ) ) ).toEqual( { exists: true, value: '1' } );
				await expect( excludeCheckbox( page ) ).toBeChecked();
			} finally {
				await wpCli( [ 'post', 'delete', id, '--force' ] );
			}
		} );

		test( 'removing post from the supported types removes the box from posts', async ( { admin, page, requestUtils } ) => {
			await setFilterOverrides( requestUtils, { scripts_to_footer_post_types: { remove: [ 'post' ] } } );

			await admin.editPost( baseline.postId );
			await expect( page.getByRole( 'region', { name: 'Editor top bar' } ) ).toBeVisible();
			await expect( metaBox( page ) ).toHaveCount( 0 );

			await admin.editPost( baseline.pageId );
			await openMetaBoxes( page );
			await expect( excludeCheckbox( page ) ).toHaveCount( 1 );
		} );
	} );
} );
