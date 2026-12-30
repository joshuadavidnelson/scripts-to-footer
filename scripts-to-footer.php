<?php
/**
 * Main Plugin File
 *
 * Plugin Name: Scripts To Footer
 * Plugin URI: https://wordpress.org/plugins/scripts-to-footerphp/
 * Description: Move your scripts to the footer to help speed up perceived page load times and improve user experience.
 * Version: 0.7.5
 * Requires at least: 6.2
 * Requires PHP: 8.1
 * Author: Joshua David Nelson
 * Author URI: https://joshuadnelson.com
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: scripts-to-footerphp
 * Domain Path: /languages
 * GitHub Plugin URI: https://github.com/joshuadavidnelson/scripts-to-footer
 * GitHub Branch: stable
 *
 * @package   Scripts_To_Footer
 * @author    Joshua David Nelson <josh@joshuadnelson.com>
 * @copyright Copyright (c) 2023, Joshua David Nelson
 * @license   http://www.opensource.org/licenses/gpl-license.php GPL-2.0+
 * @link      https://github.com/joshuadavidnelson/scripts-to-footer
 */

/**
 * Prevent direct access to this file.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit( 'You are not allowed to access this file directly.' );
}

// Plugin Directory.
if ( ! defined( 'STF_DIR' ) ) {
	define( 'STF_DIR', __DIR__ );
}

// Plugin URL.
if ( ! defined( 'STF_URL' ) ) {
	define( 'STF_URL', plugins_url( '/', __FILE__ ) );
}

// Constants.
if ( ! defined( 'STF_PLUGIN_NAME' ) ) {
	define( 'STF_PLUGIN_NAME', 'scripts-to-footer' );
}
if ( ! defined( 'STF_VERSION' ) ) {
	define( 'STF_VERSION', '0.7.5' );
}

/**
 * The autoloader for the plugin's namespaced classes in src/.
 *
 * Composer's autoloader maps the same namespace; this keeps the plugin
 * working on installs that ship without the vendor directory.
 */
require_once __DIR__ . '/src/autoload.php';

/**
 * The code that runs during plugin activation.
 * This action is documented in includes/class-stf-activator.php
 */
function stf_activate() {
	require_once plugin_dir_path( __FILE__ ) . 'includes/class-stf-activator.php';
	STF_Activator::activate();
}

/**
 * The code that runs during plugin deactivation.
 * This action is documented in includes/class-stf-deactivator.php
 */
function stf_deactivate() {
	require_once plugin_dir_path( __FILE__ ) . 'includes/class-stf-deactivator.php';
	STF_Deactivator::deactivate();
}
register_activation_hook( __FILE__, 'stf_activate' );
register_deactivation_hook( __FILE__, 'stf_deactivate' );

/**
 * The core plugin class that is used to define
 * admin-specific hooks and public-facing site hooks.
 */
require_once plugin_dir_path( __FILE__ ) . 'includes/class-scripts-to-footer.php';

/**
 * Begins execution of the plugin.
 *
 * Since everything within the plugin is registered via hooks,
 * then kicking off the plugin from this point in the file does
 * not affect the page life cycle.
 *
 * @since 0.7.0
 */
function stf_run() {
	$plugin = new Scripts_To_Footer();
	$plugin->run();
}
add_action( 'plugins_loaded', 'stf_run', 10, 0 );
