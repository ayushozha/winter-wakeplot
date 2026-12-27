# Wakeplot

Replay 100 Stellar Testnet ledger closes. Change an indexer’s speed, trace unfinished operations to their public receipts and export the queue.

[Open Wakeplot](https://winterlabs.srv1165436.hstgr.cloud/wakeplot/) · [Watch the 41-second film](https://winterlabs.srv1165436.hstgr.cloud/wakeplot/watch.html) · [Read the project notes](projects/wakeplot/README.md)

[![Wakeplot film poster](projects/wakeplot/poster.jpg)](https://winterlabs.srv1165436.hstgr.cloud/wakeplot/watch.html)

Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail). OpenAI Codex developed the project and tests at Ayush Ojha’s request. See the [full credits and limitations](projects/wakeplot/README.md) for the methods, data and tools used.

## Run locally

Use Node.js 22 or newer and Python 3.12 from the repository root. The browser build uses Node's built-in modules.

```sh
npm test
npm run build
npm start
```

Open [the local app](http://127.0.0.1:8090/wakeplot/). The server binds to loopback. The film streams from Winter Labs.

## Browser checks

In a Python virtual environment, run these commands after the build. The test starts its own server for desktop and mobile checks.

```sh
python -m pip install -r test/requirements.txt
python -m playwright install chromium
python test/flows.py wakeplot
```

To test the hosted app and film playback, run `python test/flows.py wakeplot --url https://winterlabs.srv1165436.hstgr.cloud --video`.

## Source and film

The [application source](projects/wakeplot/) matches the [deployed project snapshot](https://github.com/ayushozha/winter-labs-2026/tree/0c0a901ff7c4099c3f24c862f555e65cbc5b018c/projects/wakeplot/) byte for byte. The per-project build and test runner are adapted for this repository.

The [Motion Studio composition](https://github.com/ayushozha/winter-labs-2026/tree/0c0a901ff7c4099c3f24c862f555e65cbc5b018c/motion/wakeplot) includes the creative brief and render checks. [Download the MP4](https://winterlabs.srv1165436.hstgr.cloud/films/wakeplot.mp4) or read the [captions](projects/wakeplot/captions.vtt). The film’s SHA-256 digest is `384e96711d171793dd1620c2b2a820ede390cbbd9745ff4e0b89148ce469fbf7`.
