#!/usr/bin/env bash
# The built site (OUT) in Safari's engine beside Chrome's, in Playwright's own image, which has both.
#     scripts/engines/run.sh out [FOLDER FOR THE PICTURES]
# It needs Docker, 3 GB of memory and the network once, for the image (1 GB) and one Python package.
set -euo pipefail

# A new version: change the tag, the digest and scripts/engines/requirements.txt together.
IMAGE='mcr.microsoft.com/playwright/python:v1.65.3-noble@sha256:480ed4660a817474a498c4d4f8cd58871a6d4354e57aa048d8ed53c3f2cc17f6'

site="$(realpath "${1:?usage: run.sh OUT [PICTURES]}")"
shots="$(realpath -m "${2:-$(mktemp -d)}")"
here="$(realpath "$(dirname "$0")/..")"
mkdir -p "$shots"
[ -f "$site/index.html" ] || { echo "no built site in $site: run the build first" >&2; exit 2; }

# The pages are looked at in Thai, and the image has no Thai letters: they are installed first
# (fonts-noto-core, from Ubuntu's own archive).
docker run --rm --memory 4g --shm-size 1g \
  -v "$site:/site:ro" -v "$here:/scripts:ro" -v "$shots:/shots" \
  -e OWNER="$(id -u):$(id -g)" -e PYTHONDONTWRITEBYTECODE=1 "$IMAGE" bash -c '
    set -e
    trap "chown -R $OWNER /shots" EXIT
    apt-get update -qq && apt-get install -y -qq --no-install-recommends fonts-noto-core > /dev/null
    pip install --quiet --disable-pip-version-check --root-user-action=ignore --require-hashes \
      --only-binary :all: --target /tmp/python -r /scripts/engines/requirements.txt
    python3 /scripts/docs-pictures/serve.py /site 3399 > /tmp/serve.log 2>&1 &
    for _ in $(seq 50); do curl -sf -o /dev/null http://127.0.0.1:3399/ && break; sleep 0.2; done
    PYTHONPATH=/tmp/python python3 /scripts/engines/layout.py http://127.0.0.1:3399 /shots
  '
