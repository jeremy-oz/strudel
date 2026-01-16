#!/usr/bin/env bash

set -eu
shopt -s nullglob

GIT_DIR="$(git rev-parse --absolute-git-dir)"
REPO_ROOT="$(git rev-parse --show-toplevel)"

if ! command -v jq >/dev/null 2>&1; then 
    echo "FATAL: bump_versions script requires the 'jq' utility, exiting."
    # Just in case the hook is installed without the jq utility
    # we do not want to end up preventing a push from happening
    exit 0
fi

# This condition should not be met when the script is 
# invoked as a hook.
if ! [ -L "$GIT_DIR/hooks/pre-push" ]; then
    read -rp "Would you like to install a pre-push hook? [y/N] " response
    if [[ "$response" =~ ^[Yy]$ ]]; then
        ln -s "$0" "$GIT_DIR/hooks/pre-push"
        if [ -L "$GIT_DIR/hooks/pre-push" ]; then
            echo "Installation of pre-push hook was successful."
        else
            echo "Installation of pre-push hook failed."
        fi 
    fi
fi 

BUMP_PATTERNS=()
for MANIFEST in "$REPO_ROOT"/packages/*/package.json; do
    readarray -t NAME_VER < <(jq -r '.name, .version' "$MANIFEST")

    if (( ${#NAME_VER[@]} == 2 )) && [[ -n "${NAME_VER[0]}" && -n "${NAME_VER[1]}" ]]; then
        ESCAPED_NAME="${NAME_VER[0]//\//\\/}"
        BUMP_PATTERNS+=( 
            -e 
            "s/${ESCAPED_NAME}@[0-9]+\.[0-9]+\.[0-9]+/${ESCAPED_NAME}@${NAME_VER[1]}/" 
        )
    fi
done

if (( ${#BUMP_PATTERNS[@]} == 0 )); then
    echo "No strudel packages were found in buildless examples." \
        "Please update or deprecate the 'bump_versions.sh' script in" \
        "$(dirname "$0")."
    # This should not prevent a push from happening
    exit 0
fi

sed -i '' -E "${BUMP_PATTERNS[@]}" "$REPO_ROOT"/examples/buildless/*.html

if git -C "$REPO_ROOT" diff --quiet -- examples/buildless/*.html; then
    printf "\e[32;1mSUCCESS:\e[22m Package versions are already bumped\e[0m\n"
    exit 0
else
    printf "\e[33;1mFILES ALTERED:\e[22m Bumped versions in buildless examples 🎊\e[0m\n"
    printf "\e[33;2m(use \e[4mgit diff examples/buildless\e[24m to see changes)\e[0m\n"
    # We prevent a push from happening when invoked as a hook until the user commits
    # the buildless examples with bumped package versions
    exit 1
fi