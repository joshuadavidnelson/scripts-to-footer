<?php
/**
 * Plugin option access.
 *
 * @since      0.7.5
 * @package    Scripts_To_Footer
 * @subpackage Settings
 */

namespace ScriptsToFooter\Settings;

if ( ! defined( 'ABSPATH' ) ) {
	exit( 'You are not allowed to access this file directly.' );
}

/**
 * Reads the plugin's stored options.
 *
 * @since 0.7.5
 */
class Options {

	/**
	 * Get a custom setting.
	 *
	 * @since 0.7.5
	 * @param string      $key           The key.
	 * @param mixed       $default_value The default value of the stored option.
	 * @param string|null $setting       The settings field, defaults to the plugin's.
	 * @return mixed The value, or an empty string when the key is not set.
	 */
	public function get( $key, $default_value = null, $setting = null ) {

		$setting = $setting ? $setting : 'scripts-to-footer';
		$options = get_option( $setting, $default_value );

		if ( ! is_array( $options ) || ! array_key_exists( $key, $options ) ) {
			return '';
		}

		return is_array( $options[ $key ] ) ? stripslashes_deep( $options[ $key ] ) : stripslashes( wp_kses_decode_entities( $options[ $key ] ) );
	}
}
