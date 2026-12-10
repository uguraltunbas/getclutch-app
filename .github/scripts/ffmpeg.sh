#!/usr/bin/env bash
# ffmpeg on the runner, without letting a slow Ubuntu mirror eat the job.
#
# The install is 89 packages from the runner's regional mirror and takes 10–30
# seconds. On 2026-12-08 that mirror answered one package every 30 seconds: the
# step ran 45 minutes, the job hit its limit and the day had no reels, while
# archive.ubuntu.com (the fallback apt reached for a few packages) answered at
# once. So: three minutes for the usual way, then once more from
# archive.ubuntu.com alone. The step that calls this has its own limit too.
set -uo pipefail

if command -v ffmpeg >/dev/null 2>&1; then
  echo "ffmpeg is already on the runner"
  exit 0
fi

APT_OPTS=(-q -o Acquire::Retries=2 -o Acquire::http::Timeout=15 -o Acquire::https::Timeout=15)

# $1: the seconds the install may take (the index refresh gets one minute of its own)
install() {
  sudo timeout 60 apt-get "${APT_OPTS[@]}" update || echo "apt-get update did not finish: installing from the index the runner has"
  sudo timeout "$1" apt-get "${APT_OPTS[@]}" install -y ffmpeg
}

if install 180; then exit 0; fi

echo "::warning::ffmpeg did not install from the regional mirror (3 minutes at most): once more from archive.ubuntu.com"
# The runner's apt reads its mirrors from this list, the regional one first.
if [ -f /etc/apt/apt-mirrors.txt ]; then
  printf 'https://archive.ubuntu.com/ubuntu/\tpriority:1\n' | sudo tee /etc/apt/apt-mirrors.txt >/dev/null
fi
sudo dpkg --configure -a || true # an install stopped halfway leaves packages unpacked
install 360
