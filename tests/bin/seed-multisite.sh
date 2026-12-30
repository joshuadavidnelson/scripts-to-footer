#!/usr/bin/env bash
#
# Set up the multisite test network. Runs in the wp-env `cli` container after
# every start (`npm run env:multisite:seed`), and is safe to repeat.
#
#   /         main site, plugin active, where the shared specs run
#   /second/  plugin active
#   /third/   plugin inactive
#
# Every site has a post at the slug `stf-network-post`. The user
# `stfsiteadmin` administers /second/ only and is not a super admin.

set -euo pipefail

plugin=scripts-to-footer
theme=twentytwentyone
main="$(wp option get siteurl)"

wp theme enable "$theme" --network
wp theme enable twentytwentyfive --network

# Lets site administrators open the Plugins screen, which networks hide by default.
wp network meta update 1 menu_items '{"plugins":"1"}' --format=json

sites="$(wp site list --field=path)"
for slug in second third; do
	if ! grep -qx "/$slug/" <<< "$sites"; then
		wp site create --slug="$slug" --title="STF $slug"
	fi
done

for url in "$main" "$main/second" "$main/third"; do
	wp theme activate "$theme" --url="$url"
	if [ -z "$(wp post list --name=stf-network-post --field=ID --url="$url")" ]; then
		wp post create --post_title="STF Network Post" --post_name=stf-network-post --post_status=publish --url="$url"
	fi
	# Clear what a run that died partway may have left behind.
	wp eval "delete_option( 'scripts-to-footer' ); delete_post_meta_by_key( 'stf_exclude' );" --url="$url"
done

wp plugin deactivate "$plugin" --network
wp plugin activate "$plugin" --url="$main"
wp plugin activate "$plugin" --url="$main/second"
wp plugin deactivate "$plugin" --url="$main/third"

if ! wp user get stfsiteadmin --field=ID > /dev/null 2>&1; then
	wp user create stfsiteadmin stfsiteadmin@example.com --user_pass=stf-siteadmin-password --role=administrator --url="$main/second"
fi
