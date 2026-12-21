#!/usr/bin/env bash
# Copies test screenshots (PNG only) to the ci-results branch so they can be viewed without downloading artifacts.
# Portable: works with GNU (Linux) and BSD (macOS) tools.
set -u
[ -d shots ] || exit 0
REPO_URL="https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"
for attempt in 1 2 3 4 5; do
  rm -rf /tmp/ci-results
  git clone --quiet --depth 1 --branch ci-results "$REPO_URL" /tmp/ci-results 2>/dev/null \
    || { mkdir -p /tmp/ci-results && git -C /tmp/ci-results init -q -b ci-results && git -C /tmp/ci-results remote add origin "$REPO_URL"; }
  rm -rf "/tmp/ci-results/$DEST" && mkdir -p "/tmp/ci-results/$DEST"
  (cd shots && find . -name '*.png' | while IFS= read -r f; do mkdir -p "/tmp/ci-results/$DEST/$(dirname "$f")"; cp "$f" "/tmp/ci-results/$DEST/$f"; done)
  git -C /tmp/ci-results add -A
  git -C /tmp/ci-results -c user.name=ci -c user.email=ci@users.noreply.github.com commit -q -m "Screenshots: $DEST (${GITHUB_SHA:0:7})" || exit 0
  git -C /tmp/ci-results push -q origin ci-results && exit 0
  sleep $((attempt * 3))
done
