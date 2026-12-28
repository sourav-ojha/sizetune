#!/usr/bin/env bash
# Installs one Playwright browser and its system packages on a CI runner: at most three attempts, each bounded.
#
# `timeout` cannot stop the apt-get that Playwright starts: it runs as root, so it goes on downloading and keeps the package lock. A retry
# at that moment fails at once ("Could not get lock"), which used to waste both remaining attempts within ten seconds. So wait for the old
# apt-get to finish (what it downloads and installs is kept, and the next attempt has less to do), and stop it only if it takes too long.
set -u
browser=$1
limit=${INSTALL_LIMIT:-300}   # seconds for one attempt
patience=${APT_PATIENCE:-180} # seconds for an apt-get left behind by the attempt before
poll=${APT_POLL:-3}

for attempt in 1 2 3; do
  if timeout "$limit" pnpm exec playwright install --with-deps "$browser"; then
    node scripts/ci/check-browser.mjs "$browser" && exit 0
    echo "attempt $attempt: the installed browser does not start; downloading it again"
    rm -rf ~/.cache/ms-playwright
  else
    echo "attempt $attempt: the install failed or took longer than $limit s"
  fi
  [ "$attempt" = 3 ] && break

  waited=0
  while pgrep -x 'apt-get|dpkg' >/dev/null && [ "$waited" -lt "$patience" ]; do
    [ "$waited" = 0 ] && echo "waiting for the apt-get that is still running"
    sleep "$poll"; waited=$((waited + poll))
  done
  if pgrep -x 'apt-get|dpkg' >/dev/null; then
    echo "apt-get still runs after $patience s; stopping it"
    sudo pkill -x 'apt-get|dpkg'; sleep "$poll"
    sudo dpkg --configure -a
  fi
done
exit 1
