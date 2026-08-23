# Upstream sync branch

This branch exists only to hold the scheduled GitHub Actions workflow that
keeps this repository in sync with the upstream Codeberg repository,
[uzu/strudel](https://codeberg.org/uzu/strudel).

It deliberately shares no history with `main`, so the mirrored branches stay
byte-identical to upstream and can always fast-forward. It must be set as the
repository's **default branch**, because GitHub only runs scheduled workflows
from the default branch.

The actual code lives on [`main`](../../tree/main).

See [`.github/workflows/sync-upstream.yml`](.github/workflows/sync-upstream.yml)
for details.
