<?php
/**
 * The kinds of front-end request the plugin tells apart.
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
 * What kind of page is being requested.
 *
 * Singular, FrontPage (a static page set as the front page) and the archives
 * are told apart so callers of `stf_include` can act on them; the
 * plugin itself treats a static front page like any other single page.
 *
 * @since 0.7.5
 */
enum RequestType {
	case Singular;
	case Home;
	case FrontPage;
	case Search;
	case NotFound;
	case Author;
	case TaxonomyArchive;
	case PostTypeArchive;
	case DateArchive;
	case Archive;
	case Other;
}
