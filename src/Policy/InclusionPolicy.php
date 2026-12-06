<?php
/**
 * Decides whether the plugin applies to a request.
 *
 * @since      0.7.5
 * @package    Scripts_To_Footer
 * @subpackage Policy
 */

namespace ScriptsToFooter\Policy;

use ScriptsToFooter\Request\Context;
use ScriptsToFooter\Request\RequestType;
use ScriptsToFooter\Settings\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit( 'You are not allowed to access this file directly.' );
}

/**
 * Applies the supported post types and taxonomies, the exclusion options and
 * meta, and the long-standing stf_{type} and stf_{post_type} filters to a
 * classified request.
 *
 * @since 0.7.5
 */
class InclusionPolicy {

	/**
	 * Filter names, without the stf_ prefix, that belong to the plugin itself.
	 *
	 * A post type with one of these names (or one ending in _archive, which
	 * the archive filters use) does not get its stf_{post_type} filter, since
	 * firing it would run that other filter with the wrong arguments.
	 *
	 * @since 0.7.5
	 */
	private const RESERVED = array(
		'home',
		'search',
		'404',
		'author_archive',
		'archive',
		'include',
		'exclude_scripts',
		'context_classifier',
	);

	/**
	 * Build the policy.
	 *
	 * @since 0.7.5
	 * @param Options        $options   The option reader.
	 * @param \STF_Functions $functions The supported post types and taxonomies.
	 */
	public function __construct(
		private readonly Options $options,
		private readonly \STF_Functions $functions
	) {
	}

	/**
	 * Decide whether the plugin applies to the request.
	 *
	 * A request the plugin does not handle is left alone. The main stf_include filter
	 * gets the last word, in STF_Public::is_included().
	 *
	 * @since 0.7.5
	 * @param Context $context The request.
	 * @return bool True to move the scripts, false to leave the page alone.
	 */
	public function decide( Context $context ): bool {

		return match ( $context->type ) {
			RequestType::Singular, RequestType::FrontPage => $this->singular( $context ),
			RequestType::TaxonomyArchive => $this->functions->tax_supported( $context->taxonomy ) && $this->archive( $context ),
			RequestType::PostTypeArchive => $this->functions->post_type_supported( $context->post_type ) && $this->archive( $context ),
			RequestType::Other => false,
			default => $this->archive( $context ),
		};
	}

	/**
	 * Decide for a single entry.
	 *
	 * @since 0.7.5
	 * @param Context $context The request.
	 * @return bool
	 */
	private function singular( Context $context ): bool {

		// Make sure we can grab the entry and its post type is supported.
		if ( ! $context->object_id || '' === $context->post_type || ! $this->functions->post_type_supported( $context->post_type ) ) {
			return false;
		}

		if ( $this->is_excluded( $context->object_id ) ) {
			return false;
		}

		if ( $this->is_reserved( $context->post_type ) ) {
			_doing_it_wrong( __METHOD__, esc_html( "The post type '{$context->post_type}' shares its name with a Scripts To Footer filter, so 'stf_{$context->post_type}' is not applied to it. Use the 'stf_include' filter instead." ), '0.7.5' );

			return true;
		}

		/**
		 * Allow override of plugin functionality based on post type.
		 *
		 * @since 0.6.0
		 * @param bool $exclude           defaults to true, which runs the plugin.
		 * @param int  $queried_object_id the current object id.
		 */
		return (bool) apply_filters( "stf_{$context->post_type}", true, $context->object_id );
	}

	/**
	 * Apply the exclude option and the stf_{type} filter to a page type.
	 *
	 * @since 0.7.5
	 * @param Context $context The request.
	 * @return bool
	 */
	private function archive( Context $context ): bool {

		/**
		 * Filter to *exclude* a type of page, return the opposite.
		 *
		 * @since 0.2.0
		 * @param bool $exclude return true disable the plugin.
		 */
		$include = ! $this->options->get( "stf_exclude_{$context->slug}", false );

		/**
		 * Filter to include the template, true to move the scripts, false to not.
		 *
		 * @since 0.6.0
		 * @param bool $include true to include, false to not.
		 */
		return (bool) apply_filters( "stf_{$context->slug}", $include );
	}

	/**
	 * Check whether the post is excluded by its meta value or the deprecated filter.
	 *
	 * Pre-0.6 versions stored the literal string 'on' when the exclude box was checked,
	 * current versions store 1. Both are truthy, so one cast covers both. The deprecated
	 * 'scripts_to_footer_exclude_page' filter excludes the post for any truthy return value,
	 * and is only run when the meta does not already exclude it.
	 *
	 * @since 0.7.5
	 * @param int $post_id The post id.
	 * @return bool
	 */
	private function is_excluded( int $post_id ): bool {

		$exclude_page = get_post_meta( $post_id, 'stf_exclude', true );

		return (bool) $exclude_page || (bool) apply_filters_deprecated( 'scripts_to_footer_exclude_page', array( null, $post_id ), '0.6.0', 'stf_{$post_type}' );
	}

	/**
	 * Whether a post type name is also the name of another filter.
	 *
	 * @since 0.7.5
	 * @param string $post_type The post type.
	 * @return bool
	 */
	private function is_reserved( string $post_type ): bool {

		return in_array( $post_type, self::RESERVED, true ) || str_ends_with( $post_type, '_archive' );
	}
}
