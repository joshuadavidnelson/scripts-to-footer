<?php
/**
 * Class autoloader for the ScriptsToFooter namespace.
 *
 * Composer's PSR-4 autoloader maps the same namespace when the plugin runs
 * from a checkout with dependencies installed. Releases ship without the
 * vendor directory, so this keeps the plugin working there.
 *
 * @since   0.7.5
 * @package Scripts_To_Footer
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( 'You are not allowed to access this file directly.' );
}

spl_autoload_register(
	static function ( $class_name ) {
		$prefix = 'ScriptsToFooter\\';
		if ( 0 !== strpos( $class_name, $prefix ) ) {
			return;
		}

		$file = __DIR__ . '/' . str_replace( '\\', '/', substr( $class_name, strlen( $prefix ) ) ) . '.php';
		if ( is_readable( $file ) ) {
			require_once $file;
		}
	}
);
