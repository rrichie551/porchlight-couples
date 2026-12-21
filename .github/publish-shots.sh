#!/usr/bin/env bash
# Copies test screenshots (PNG only) to the ci-results branch so they can be viewed without downloading artifacts.
set -u
[ -d shots ] || exit 0
for attempt in 1 2 3 4 5; do
  rm -rf /tmp/ci-results && git clone --quiet --depth 1 --branch ci-results "https://x-access-token:${GITHUB_TOKEN:-$ACTIONS_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" /tmp/ci-results 2>/dev/null \
    || { mkdir -p /tmp/ci-results && cd /tmp/ci-results && git init -q -b ci-results && git remote add origin "https://x-access-token:${GITHUB_TOKEN:-$ACTIONS_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" && cd - >/dev/null; }
  rm -rf "/tmp/ci-results/$DEST" && mkdir -p "/tmp/ci-results/$DEST"
  (cd shots && find . -name '*.png' -exec cp --parents {} "/tmp/ci-results/$DEST/" \; 2>/dev/null || find . -name '*.png' | while read f; do mkdir -p "/tmp/ci-results/$DEST/$(dirname "$f")"; cp "$f" "/tmp/ci-results/$DEST/$f"; done)
  cd /tmp/ci-results
  git add -A && git -c user.name=ci -c user.email=ci@users.noreply.github.com commit -q -m "Screenshots: $DEST (${GITHUB_SHA:0:7})" || exit 0
  git push -q origin ci-results && exit 0
  cd - >/dev/null; sleep $((attempt * 3))
done
