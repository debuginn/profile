#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
out=${1:?usage: build-site.sh OUTPUT_DIRECTORY [HUGO_ARGS...]}
shift
export BUILD_VERSION_DATE=$(date +%Y%m%d)
export HUGO_PARAMS_BUILDVERSION="$BUILD_VERSION_DATE$(git rev-parse --short=7 HEAD)"
hugo --destination "$out" "$@"
scripts/write-build-version.sh "$out"
