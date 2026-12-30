Scripts To Footer
=================

[![WordPress Plugin Version](https://img.shields.io/wordpress/plugin/v/scripts-to-footerphp)](https://wordpress.org/plugins/scripts-to-footerphp/) ![Downloads](https://img.shields.io/wordpress/plugin/dt/scripts-to-footerphp.svg) ![Rating](https://img.shields.io/wordpress/plugin/r/scripts-to-footerphp.svg)

**Requires at least:** 6.2  
**Tested up to WordPress:** 7.1  
**Stable version:** 0.7.5  
**License:** GPLv2 or later  
**Requires PHP:** 8.1  
**Tested up to PHP:** 8.5

Move your scripts to the footer to speed up perceived page load times and improve user experience.

## Description

This small plugin moves scripts to the footer. Note that this only works if you have plugins and a theme that utilizes `wp_enqueue_scripts` correctly.

You can disable the plugin on specific pages and posts directly via the post/page edit screen metabox.

You can disable the plugin on specific archive pages (blog page, search page, post type and taxonomy archives) via the settings page.

**Everything Broken?** Try placing jQuery back into the header via Settings > Scripts to Footer, "Keep jQuery in the Header" checkbox. If that doesn't work, refer to the walkthrough below for using the `stf_exclude_scripts` filter for the script that is causing the issue.

Check out the [documentation](https://github.com/joshuadavidnelson/scripts-to-footer/wiki) on [GitHub](https://github.com/joshuadavidnelson/scripts-to-footer) for comprehensive filter and action documentation, usage examples, and advanced customization options.

## Support

Please utilize the [issues](https://github.com/joshuadavidnelson/scripts-to-footer/issues) section if you run into problems or have suggestions for making the plugin better. You can also view the most recent official, stable release on the WordPress repo linked below.

*See the [wiki](https://github.com/joshuadavidnelson/scripts-to-footer/wiki) for specifics on usage, like filters and work-arounds for specific scripts*

## WordPress Plugin

Download for your WordPress site here: [http://wordpress.org/plugins/scripts-to-footerphp/](http://wordpress.org/plugins/scripts-to-footerphp/)

## FAQ
1. My scripts are not moving to the footer. This is likely due to one of three things:
   1. The theme you're using is not enqueuing scripts per [WordPress standards](https://codex.wordpress.org/Function_Reference/wp_enqueue_script#Using_a_Hook).
   2. You have a plugin that is not enqueuing scripts [per standards](https://codex.wordpress.org/Function_Reference/wp_enqueue_script#Using_a_Hook).
   3. (Less common) There is a conflict with this plugin and another one. Deactivate all plugins and revert to a built-in theme (like TwentyTwelve or TwentyFifteen). Then activate Scripts-to-Footer. Check your HTML source to confirm it's working. 
	   
	  If so, proceed to activate each of your other plugins one at a time, checking your HTML source each time to see if the scripts behavior changes. Eventually you'll find a conflict, if not with the plugins then activate your theme and check.
	   
	  Please feel free to open a [Github Issue](https://github.com/joshuadavidnelson/scripts-to-footer/issues) to report conflicts or goto [the  WP.org support forum](https://wordpress.org/support/plugin/scripts-to-footerphp). If there is something wrong with Scripts-to-Footer, we'll update it. However, if it's a another plugin or theme we can only contact the developer with the issue to attempt to resolve it.

2. Everything Breaks!!
 - There are lots of scripts that require things like jQuery in the header. Try checking the "Keep jQuery in the header" option in Settings > Scripts to Footer or using the `stf_exclude_scripts` filter noted in the [documentation](https://github.com/joshuadavidnelson/scripts-to-footer/wiki) (Note: only for version 0.6 and higher).

3. My Slider stopped working.
 - See number 2.

4. My Page Speed hasn't improved (or it's worse)
 - This plugin should not change your actual page speed - the same scripts are being loaded, that takes the same amount of time. However, by placing scripts in the footer you can change the _precieved_ load times, moving [render-blocking scripts](https://developers.google.com/speed/docs/insights/BlockingJS) below the fold, allowing your content to load first - instead of loading scripts and slowing the visual portions of your site. That's the whole point. Outside of that, this plugin is not intended to decrease page load speed or minify scripts in anyway. **Ultimately, your page speed score is based on more than where you load your scripts and can be altered by moving them, but depending on what these scripts do it can go either way**. As with most things, it entirely depends on the unique configuration of your site.

## Donate

Like this plugin and feeling generous? Please consider [donating](http://joshuadnelson.com/donate) to support freelance development.

## Security

Security fixes are released against the latest version, published on [WordPress.org](https://wordpress.org/plugins/scripts-to-footerphp/) and in this repository. Please report vulnerabilities privately using **Report a vulnerability** on the [Security tab](https://github.com/joshuadavidnelson/scripts-to-footer/security/advisories/new), not through public issues or the support forum. See the [general security policy](https://github.com/joshuadavidnelson/.github/blob/main/.github/SECURITY.md) for response times. If the plugin appears abandoned or unresponsive, the [WordPress.org plugin review team](https://developer.wordpress.org/plugins/wordpress-org/plugin-security/reporting-plugin-security-issues/) can be contacted at plugins@wordpress.org.

## Contributing

All contributions are welcomed and considered, please refer to [contributing.md](contributing.md).

### Pull requests
All pull requests should be directed at the `develop` branch, and will be reviewed prior to merging. No pull requests will be merged with failing tests, but it's okay if you don't initially pass tests. Please create a draft pull request for proof of concept code or changes you'd like to have input on prior to review.

Please make on a branch specific to a single issue or feature. For instance, if you are suggest a solution to an issue, please create fork with a branch like `issue-894`. Or if you are proposing a new feature, create a fork with the branch name indicating the feature like `feature-example-bananas`

All improvements are merged into `develop` and then queued up for release before being merged into `stable`. Releases are deployed via github actions to wordpress.org on tagging a new release.

### Main Branches

The `stable` branch is reserved for releases and intended to be a mirror of the official current release, or `trunk` on wordpress.org.

The `develop` branch is the most current working branch. _Please direct all pull requests to the `develop` branch_

### Local Development

**Requirements:**
- Docker
- Node Package Manager (npm)

This repo contains the files needed to boot up a local development environment using [wp-env](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-env/).

Run `npm install` and the `npm run env:start` to boot up a local environment. 

### E2E Tests

The [Playwright](https://playwright.dev/) suite in `tests/e2e/` checks the plugin from the outside: it fetches real front-end pages, splits the HTML at `</head>`, and asserts which half each `<script id="{handle}-js">` printed in. It also drives the settings page, the per-post meta box, role permissions, and activation, deactivation and uninstall.

**Requirements:** Docker, Node.js 26.14+ and npm 11.16+ (see `engines` in `package.json`).

```sh
npm install
npx playwright install chromium
npm run test:e2e          # starts the e2e environment if needed, then runs the suite
npm run test:e2e:ui       # same, in Playwright's UI mode
```

The suite runs against its own wp-env environment, defined in `.wp-env.test.json` on port **8889**. Your dev site from `.wp-env.json` on port 8888 is never touched. wp-env 12 deprecates the built-in `tests` environment (`testsEnvironment`, `tests-cli`) and recommends a separate config file instead, which is what this setup uses. Useful scripts:

| Script | What it does |
| --- | --- |
| `npm run env:test:start` / `env:test:stop` | Start or stop the e2e environment. |
| `npm run env:shell` | Open a shell in the e2e environment's `cli` container. |
| `npm run env:debuglog` | Follow the e2e site's `wp-content/debug.log`. |
| `npm run test:e2e:core-version -- 6.8` | Pin WordPress core for the e2e environment (writes `.wp-env.test.override.json`); pass `latest` to clear the pin. Restart the environment afterwards. |
| `npm run typecheck` | Type-check the suite. |

#### Multisite

A second environment, defined in `.wp-env.multisite.json`, runs a multisite network on port **8890**. It has its own containers and database, so it can run beside the single site and there is nothing to convert.

| Script | What it does |
| --- | --- |
| `npm run env:multisite:start` / `env:multisite:stop` | Start or stop the network. Starting also seeds it. |
| `npm run env:multisite:seed` | Seed the network again. Safe to repeat. |
| `npm run test:e2e:multisite` | Run the multisite tests, starting the network if needed. |

Sign in as `admin` / `password` (super admin), or as `stfsiteadmin` / `stf-siteadmin-password`, who administers `/second/` only. The network has three sites: the main site and `/second/` with the plugin active, and `/third/` without it.

Each site starts with the same sample content: four posts, two pages and one item of a test post type, with a category, a tag and a test taxonomy term. All of it is titled "STF …", beside the post and page WordPress adds itself. The theme is Twenty Twenty-One. The test fixtures also enqueue sample scripts on every site, so you can see where scripts print. Users for the other roles are added the first time the tests run.

Every start puts the plugin back to this state: it clears the plugin's settings and `stf_exclude` meta on all three sites, and resets where the plugin is active. Sample content you deleted is added again, and content you added or edited is kept.

The multisite run is not the whole suite. It covers the specs in `multisite/` folders, which a single site skips, and the shared specs a network could change (settings, meta box, Plugins screen, upgrade, roles, default placement and deactivation). Most of it runs with the plugin active on single sites; `network-activate.spec.ts` and `uninstall.spec.ts` in `lifecycle/multisite/` also cover it active for the whole network. That list is `SHARED_ON_MULTISITE` in `playwright.config.ts`.

How it is organised:

- `tests/e2e/fixtures/` holds mu-plugins mapped into the e2e site. Each one returns early unless `STF_TEST_FIXTURES` is defined, and only the two e2e environments define it. They enqueue a known set of scripts (`stf-test-scripts.php`), register an unsupported custom post type and taxonomy (`stf-test-cpt.php`), let specs override any `stf_` / `scripts_to_footer_` filter through one JSON option (`stf-test-filters.php`), and expose plugin options, raw `stf_exclude` meta and the debug log over REST (`stf-test-api.php`).
- `tests/e2e/config/` holds global setup, per-role authentication, seeding, and the placement assertions (`scripts.ts`).
- Specs import `test` and `expect` from `tests/e2e/config/test.ts`. It fails any test during which the plugin's own files logged a PHP fatal error, warning, notice or deprecation to `debug.log`; core, theme and other code is ignored. A test that expects a plugin notice allows it with `test.use( { allowedPluginDiagnostics: [ /pattern/ ] } )`.
- Projects run in order: `auth` → `smoke` (a gate that fails fast if the environment or plugin isn't up) → `chromium` (everything else) → `lifecycle` (deactivate, reactivate and uninstall, which run last because they change plugin state).

CI (`.github/workflows/e2e-playwright.yml`) runs the suite across WordPress and PHP versions, and uploads each run's `debug.log` as an artifact.
