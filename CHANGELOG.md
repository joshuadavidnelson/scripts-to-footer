# Changelog

## 0.7.5
- Require PHP 8.1 or newer and WordPress 6.2 or newer
- Update development tooling and continuous integration
- Fix: prevent direct access to the plugin's include files
- Fix: let WordPress load translations instead of loading them in the plugin
- Fix: use one consistent plugin name, "Scripts To Footer"
- Fix: taxonomy archives are identified from the queried object, so taxonomies with their own query variable are handled correctly
- Fix: a post type named like one of the plugin's own filters (such as `home` or `include`) no longer fires that filter, and a notice is raised when `WP_DEBUG` is on
- Change: the `stf_include` filter now receives the plugin's own decision and a context object describing the request. Callbacks at any priority see the real decision and can flip it either way
- Add the `stf_context_classifier` filter to replace how the request is described
- Refactor request classification and the inclusion rules into namespaced classes; `stf_get_option()` is deprecated in favor of the new options reader
- Fix: skip post types and taxonomies that are not registered on the settings page
- Fix: show the settings page with defaults when the stored settings are not a list
- Developer: the STF_Admin and STF_Public constructors no longer take the plugin name and version

## 0.7.4
- Tested up to WordPress 7.1 and PHP 8.5
- Fix translations by using the plugin slug as the text domain
- Fix site switching during multisite uninstall
- Remove unused code
- Remove development files from the plugin download
- Update development tooling and dependencies

## 0.7.3
- Tested up to WordPress 6.8.3
- Add composer support
- Update github actions

## 0.7.2
- Tested up to WordPress 6.4.2.
- Bump minimum WordPress version to 5.3, aligning with minimum PHP support.
- A bunch of code tidy, fix coding standards, typos, and CI. h/t @szepeviktor 
- Add github actions

## 0.7.1
Remove duplicated plugin header to fix fresh install error.

## 0.7.0
- Update tested WP up to 6.1.1
- Update minimum PHP to 7.4
- Restructuring files to match plugin boilerplate structure.
- Add phpstan and phpcs checks.
- Create a contributing.md file.
- Add a .distignore file.

## 0.6.4.1
- Update Github Action to publish from github to WP.org.

## 0.6.4
- Removed unnecessary logging functions and added a debug check before logging anything.
- Tidy up code spacing and inline-documentation.
- Added `STF_DEBUG` for use in error logging function with `WP_DEBUG`, both must be `true` before error logging is output to the debug.log file.

## 0.6.3
Moved the 'set_header_scripts' function into a 'wp_head' add_action to allow for conditional checks to work within the 'stf_exclude_scripts' filter. 

## 0.6.2
Added support for disabling plugin on 404 pages, thanks to Alex (@piscis on GitHub)

## 0.6.1
Updates custom taxonomy check for custom taxonomy archives and some error logging functions. 

## 0.6.0
- Add settings page with global disable options for home page, search pages, post type archives, taxonomy archives, and other archives.
- Update uninstall.php to remove things correctly.
- Add FAQ to readme.txt and readme.md.
- Add this changelog as a separate file.
- Change the custom post type filter. Refer to updated [FAQ](https://github.com/joshuadavidnelson/scripts-to-footer/#faq) and [documentation](https://github.com/joshuadavidnelson/scripts-to-footer/wiki).
- Add support for custom taxonomy archives.
- Change the exclude filter, to be more relevant to the new options. Older filter is deprecated, but still supported for backwards compatibility.
- Update the post meta for disabling the plugin on specific posts/pages.
- Add Github Updater support.
- Removed CMB and built metaboxes the old fashion way.
- Added debug logging to better track any potential errors moving forward.

## 0.5
Reverted metabox version to previous - invalid error was sneaking through.

## 0.4
Added filter to exclude pages, updated metabox version, plugin version bump and updated readme.txt file.

## 0.3
Added conditional to disable on plugin on admin dashboard, version bump. 

## 0.2
Updating code to be object-oriented and added page metabox to disable plugin on specific pages.

## 0.1
Initial release
