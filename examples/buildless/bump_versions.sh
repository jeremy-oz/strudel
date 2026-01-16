#!/usr/bin/env bash

set -eu
shopt -s nullglob

if ! command -v jq >/dev/null 2>&1; then 
    printf "FATAL: this script requires the 'jq' utility, exiting."
    exit 1
fi

declare -a BUMP_PATTERNS
for MANIFEST in "$(git rev-parse --show-toplevel)"/packages/*/package.json; do
    unset NAME_VER
    declare -a NAME_VER
    readarray -t NAME_VER < <(jq -r '.name, .version' "$MANIFEST")

    if (( ${#NAME_VER[@]} == 2 )) && \
        [[ -n "${NAME_VER[0]}" && -n "${NAME_VER[1]}" ]]; then
        # @strudel/mini -> @strudel\/mini 
        NAME_VER[0]="${NAME_VER[0]/\//\\\/}"
        BUMP_PATTERNS+=( 
            -e 
            "s/${NAME_VER[0]}@[0-9]+\.[0-9]+\.[0-9]+/${NAME_VER[0]}@${NAME_VER[1]}/" 
        )
    fi
done

sed -i '' -E "${BUMP_PATTERNS[@]}" \
    "$(git rev-parse --show-toplevel)"/examples/buildless/*.html

if git -C "$(git rev-parse --show-toplevel)" diff --quiet examples/buildless; then
    printf "\e[32;1mSUCCESS:\e[22m Package versions are already bumped\e[0m\n"
else
    printf "\e[33;1mFILES ALTERED:\e[22m Bumped versions in buildless examples 🎊\e[0m\n"
    printf "\e[33;2m(use \e[4mgit diff examples/buildless\e[24m to see changes)\e[0m\n"
fi