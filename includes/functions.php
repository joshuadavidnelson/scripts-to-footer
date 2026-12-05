<?php
/**
 * Common functions.
 *
 * @since      0.6.0
 * @package    Scripts_To_Footer
 * @subpackage functions
 **/

if ( ! defined( 'ABSPATH' ) ) {
	exit( 'You are not allowed to access this file directly.' );
}

/**
 * Get custom settings.
 *
 * @since      0.6.0
 * @deprecated 0.7.5 Use \ScriptsToFooter\Settings\Options::get() instead.
 * @param string $key           The key.
 * @param mixed  $default_value The default value.
 * @param string $setting       The settings field.
 */
function stf_get_option( $key, $default_value = false, $setting = null ) {

	if ( defined( 'STF_DEBUG' ) && STF_DEBUG ) {
		_deprecated_function( __FUNCTION__, '0.7.5', '\\ScriptsToFooter\\Settings\\Options::get()' );
	}

	return ( new \ScriptsToFooter\Settings\Options() )->get( $key, $default_value, $setting );
}
