<?php
/**
 * A description of the current request.
 *
 * @since      0.7.5
 * @package    Scripts_To_Footer
 * @subpackage Request
 */

namespace ScriptsToFooter\Request;

if ( ! defined( 'ABSPATH' ) ) {
	exit( 'You are not allowed to access this file directly.' );
}

/**
 * What the classifier learned about the current request.
 *
 * @since 0.7.5
 */
final class Context {

	/**
	 * Build a context.
	 *
	 * @since 0.7.5
	 * @param RequestType $type      The kind of request.
	 * @param string      $slug      The legacy slug that names the request in filters and options,
	 *                               such as home, search, 404, category_archive or book_archive.
	 *                               For a single entry it is the post type.
	 * @param int         $object_id The queried entry id, 0 when there is none.
	 * @param string      $post_type The post type of the entry or archive, empty when not applicable.
	 * @param string      $taxonomy  The taxonomy of an archive, empty when not applicable.
	 */
	public function __construct(
		public readonly RequestType $type,
		public readonly string $slug = '',
		public readonly int $object_id = 0,
		public readonly string $post_type = '',
		public readonly string $taxonomy = ''
	) {
	}
}
