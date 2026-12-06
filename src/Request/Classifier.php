<?php
/**
 * Classifies the current request.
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
 * Reads the WordPress conditionals and the queried object. It applies no
 * settings: what to do with a request is the inclusion policy's business.
 *
 * @since 0.7.5
 */
class Classifier {

	/**
	 * Requests identified by a conditional alone: conditional, type and legacy slug.
	 *
	 * @since 0.7.5
	 */
	private const SIMPLE = array(
		array( 'is_home', RequestType::Home, 'home' ),
		array( 'is_search', RequestType::Search, 'search' ),
		array( 'is_404', RequestType::NotFound, '404' ),
		array( 'is_author', RequestType::Author, 'author_archive' ),
	);

	/**
	 * Classify the current request, with the callable the filter returns if there is one.
	 *
	 * @since 0.7.5
	 * @return Context
	 */
	public function classify(): Context {

		/**
		 * Replace how the current request is described.
		 *
		 * @since 0.7.5
		 * @param callable $classifier a callable that takes no arguments and returns a Context.
		 */
		$classifier = apply_filters( 'stf_context_classifier', array( $this, 'detect' ) );
		$context    = is_callable( $classifier ) ? $classifier() : null;

		return $context instanceof Context ? $context : $this->detect();
	}

	/**
	 * Describe the current request from the WordPress conditionals.
	 *
	 * @since 0.7.5
	 * @return Context
	 */
	public function detect(): Context {

		if ( is_singular() || is_page() ) {
			return $this->singular();
		}

		foreach ( self::SIMPLE as list( $conditional, $type, $slug ) ) {
			if ( $conditional() ) {
				return new Context( $type, $slug );
			}
		}

		return $this->archive();
	}

	/**
	 * Describe a single entry.
	 *
	 * @since 0.7.5
	 * @return Context
	 */
	private function singular(): Context {

		$type      = is_front_page() ? RequestType::FrontPage : RequestType::Singular;
		$object_id = absint( get_queried_object_id() );
		$post_type = $object_id ? get_post_type( $object_id ) : '';
		$post_type = is_string( $post_type ) ? $post_type : '';

		return new Context( $type, $post_type, $object_id, $post_type );
	}

	/**
	 * Describe an archive request.
	 *
	 * @since 0.7.5
	 * @return Context
	 */
	private function archive(): Context {

		if ( is_category() ) {
			return $this->taxonomy( 'category' );
		}

		if ( is_tag() ) {
			return $this->taxonomy( 'post_tag' );
		}

		if ( is_tax() ) {
			return $this->taxonomy( $this->queried( 'taxonomy' ) );
		}

		if ( is_post_type_archive() ) {
			return $this->post_type_archive( $this->queried( 'name' ) );
		}

		if ( is_date() ) {
			return new Context( RequestType::DateArchive, 'archive' );
		}

		return is_archive() ? new Context( RequestType::Archive, 'archive' ) : new Context( RequestType::Other );
	}

	/**
	 * Describe a taxonomy archive.
	 *
	 * @since 0.7.5
	 * @param string $taxonomy The taxonomy name.
	 * @return Context
	 */
	private function taxonomy( string $taxonomy ): Context {

		if ( '' === $taxonomy ) {
			return new Context( RequestType::Other );
		}

		return new Context( RequestType::TaxonomyArchive, "{$taxonomy}_archive", 0, '', $taxonomy );
	}

	/**
	 * Describe a post type archive.
	 *
	 * @since 0.7.5
	 * @param string $post_type The post type name.
	 * @return Context
	 */
	private function post_type_archive( string $post_type ): Context {

		if ( '' === $post_type ) {
			return new Context( RequestType::Other );
		}

		return new Context( RequestType::PostTypeArchive, "{$post_type}_archive", 0, $post_type );
	}

	/**
	 * Read a string property of the queried object.
	 *
	 * The queried object is the taxonomy term or post type itself, which is
	 * reliable where query variables are not (a taxonomy can use its own).
	 *
	 * @since 0.7.5
	 * @param string $property The property name.
	 * @return string The value, or an empty string.
	 */
	private function queried( string $property ): string {

		$queried = get_queried_object();
		$value   = is_object( $queried ) && isset( $queried->$property ) ? $queried->$property : '';

		return is_string( $value ) ? $value : '';
	}
}
