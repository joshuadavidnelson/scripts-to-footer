#!/usr/bin/env bash
#
# Set up the multisite test network. Runs in the wp-env `cli` container after
# every start (`npm run env:multisite:seed`), and is safe to repeat.
#
#   /         main site, plugin active, where the shared specs run
#   /second/  plugin active
#   /third/   plugin inactive
#
# Every site gets the content in seed-multisite-site.php. The user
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
	wp eval-file "$(dirname "$0")/seed-multisite-site.php" --user=admin --url="$url"
done

wp plugin deactivate "$plugin" --network
wp plugin activate "$plugin" --url="$main"
wp plugin activate "$plugin" --url="$main/second"
wp plugin deactivate "$plugin" --url="$main/third"

if ! wp user get stfsiteadmin --field=ID > /dev/null 2>&1; then
	wp user create stfsiteadmin stfsiteadmin@example.com --user_pass=stf-siteadmin-password --role=administrator --url="$main/second"
fi
