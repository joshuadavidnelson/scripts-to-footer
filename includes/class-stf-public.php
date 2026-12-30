<?php
/**
 * The public-facing functionality of the plugin.
 *
 * @since      0.7.0
 * @package    Scripts_To_Footer
 * @subpackage STF_Public
 **/

/**
 * Prevent direct access to this file.
 *
 * @since 0.2
 **/
if ( ! defined( 'ABSPATH' ) ) {
	exit( 'You are not allowed to access this file directly.' );
}

/**
 * The public-facing functionality of the plugin.
 *
 * @since 0.7.0
 */
class STF_Public {

	/**
	 * The functions class contains helper functions.
	 *
	 * @since 0.7.0
	 * @access protected
	 * @var STF_Functions $functions Contains functions used by multiple classes.
	 */
	protected $functions;

	/**
	 * Reads the plugin's options.
	 *
	 * @since  0.7.5
	 * @access private
	 * @var    \ScriptsToFooter\Settings\Options $options The option reader.
	 */
	private $options;

	/**
	 * Describes the current request.
	 *
	 * @since  0.7.5
	 * @access private
	 * @var    \ScriptsToFooter\Request\Classifier $classifier The request classifier.
	 */
	private $classifier;

	/**
	 * Decides whether the plugin applies to a request.
	 *
	 * @since  0.7.5
	 * @access private
	 * @var    \ScriptsToFooter\Policy\InclusionPolicy $policy The inclusion policy.
	 */
	private $policy;

	/**
	 * Scripts to remain in the head.
	 *
	 * @since  0.7.0
	 * @access private
	 * @var    array $header_scripts A group strings[] of script slugs.
	 */
	private $header_scripts;

	/**
	 * Initialize the class and set its properties.
	 *
	 * @since  0.7.0
	 * @param STF_Functions|null $functions Optional shared helper instance; a new one is created when omitted.
	 */
	public function __construct( $functions = null ) {

		$this->functions  = $functions instanceof STF_Functions ? $functions : new STF_Functions();
		$this->options    = new \ScriptsToFooter\Settings\Options();
		$this->classifier = new \ScriptsToFooter\Request\Classifier();
		$this->policy     = new \ScriptsToFooter\Policy\InclusionPolicy( $this->options, $this->functions );
	}

	/**
	 * Set the scripts to be printed in the header, based on options and filter.
	 *
	 * @since 0.6.0
	 */
	public function set_header_scripts() {

		// automatically include jquery in the head if the option is selected.
		$exclude      = $this->options->get( 'stf_jquery_header', false );
		$head_scripts = $exclude ? array( 'jquery' ) : array();

		/**
		 * Filter the scripts being displayed in the head.
		 *
		 * @since 0.2.0
		 * @param array $head_scripts an array of script slugs to be placed in the head.
		 * @return array
		 */
		$this->header_scripts = apply_filters( 'stf_exclude_scripts', $head_scripts );
	}

	/**
	 * The holy grail: print select scripts in the header!
	 *
	 * @since 0.6.0
	 */
	public function print_head_scripts() {

		if ( empty( $this->header_scripts ) || ! is_array( $this->header_scripts ) ) {
			return;
		}

		// The main filter, true inacts the plugin, false does not (excludes the page).
		if ( $this->is_included() ) {
			foreach ( $this->header_scripts as $script ) {
				if ( ! is_string( $script ) ) {
					continue;
				}

				// If the script is enqueued for the page, print it.
				if ( wp_script_is( $script ) ) {
					wp_print_scripts( $script );
				}
			}
		}
	}

	/**
	 * Remove scripts from header, forces them to the footer.
	 *
	 * Checks the singular post/page first, then other common pages
	 * and compares against any global settings and filters.
	 *
	 * @since 0.1.0
	 * @return void
	 **/
	public function clean_head() {

		// Bail if we're in the admin area.
		if ( is_admin() ) {
			return;
		}

		// The main filter, true inacts the plugin, false does not (excludes the page).
		$include = $this->is_included();

		// Either it's turned off site wide and included for this post/page, or turned on site wide and not excluded for this post/page - also not admin.
		if ( true === $include ) {
			remove_action( 'wp_head', 'wp_print_scripts' );
			remove_action( 'wp_head', 'wp_print_head_scripts', 9 );
			remove_action( 'wp_head', 'wp_enqueue_scripts', 1 );
		}
	}

	/**
	 * Determining if the current page is included, via a filter.
	 *
	 * The plugin decides first (supported types, exclusion options and meta, and the
	 * stf_{type} and stf_{post_type} filters), then the main filter can change that.
	 *
	 * @since 0.6.0
	 * @return bool True to move the scripts, false to skip the page.
	 */
	public function is_included() {

		$context = $this->classifier->classify();

		/**
		 * The main filter for including a page in the plugin's functionality.
		 *
		 * It receives the plugin's own decision, whatever its priority, and can flip it
		 * either way.
		 *
		 * @since 0.6.0
		 * @since 0.7.5 Receives the plugin's decision and a context object describing the request.
		 * @param bool                                 $include true to move the scripts, false to skip the page.
		 * @param \ScriptsToFooter\Request\Context $context The request.
		 * @return bool
		 */
		return (bool) apply_filters( 'stf_include', $this->policy->decide( $context ), $context );
	}
}
