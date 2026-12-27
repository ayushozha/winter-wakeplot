# Wakeplot

[Open Wakeplot](https://winterlabs.srv1165436.hstgr.cloud/wakeplot/) · [Watch the 41-second walkthrough](https://winterlabs.srv1165436.hstgr.cloud/wakeplot/watch.html) · [Stellar Hacks Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)

A queue can be empty at the end of a run and still have fallen behind dozens of times. Wakeplot helps Stellar indexer developers find the bursts an average rate hides. It reads public Stellar Testnet data, simulates a fixed-speed worker in a browser and explains the contribution of each transaction.

## Run in one command

From the repository root with Python 3.10 or newer, run

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory projects/wakeplot
```

Open [localhost](http://127.0.0.1:8080/). Use a modern browser with JavaScript, modules, SVG and native dialogs. No installation, wallet, access key, environment variable, funded account or build step is needed to use the application. The initial replay and three receipt batches work over loopback without internet access. **Load latest** and **Read Horizon** need internet access to Stellar's public Testnet service.

## Verify the replay

1. The saved sample covers 100 intervals from December 27, 2026, 18:18:30 through 18:26:50 UTC. Stellar Testnet supplied 101 closes, sequences 6,474,370 through 6,474,470. The last close only sets the end time. The worker receives 4,134 applied operations over 500 seconds. At 10 ops/s, its queue peaks at 138 operations and remains nonempty after 49 intervals. Press End on the chart and the final queue reads zero.
2. Choose **Peak backlog** and step back twice, or open [ledger 6,474,452 in the replay](https://winterlabs.srv1165436.hstgr.cloud/wakeplot/?rate=10&ledger=6474452). **Check receipts** loads the saved 39 successful transactions. **Read Horizon** fetches the same public data again and checks the ledger, close time, unique transaction IDs, successful transaction count and operation total. Follow a hash to read its corresponding Horizon response.
3. Ledger 6,474,452 adds 124 operations to a queue of 52. At ten per second the worker processes 50 over five seconds and carries 126 forward. The 62-operation transaction occupies queue positions 79 through 140 and finishes after 14 simulated seconds.
4. Select **Try 25 ops/s**. Every interval clears. Reduce to 24 and one interval misses. **Export CSV** saves all 100 rows with their inputs and inferred queue states. **Load latest** repeats the calculation on a new fixed window read directly from Testnet. **Snapshot** restores the saved example.

## Public transaction inputs

These are existing transactions of other Testnet users. Wakeplot reads them, counts their operations and displays their positions in a simulated first-in, first-out queue. It never submits a transaction, creates a wallet or deploys a contract. No hash is presented as a transaction originating from this project.

| Ledger | Successful transaction from Testnet | Operations | Slots at 10 ops/s | Simulated finish |
| --- | --- | ---: | ---: | ---: |
| 6,474,370 | [8b11d1dcf19cbb9f710dfcf4e1671abaa1ef2a1f16c8333a3f98427f668e3455](https://horizon-testnet.stellar.org/transactions/8b11d1dcf19cbb9f710dfcf4e1671abaa1ef2a1f16c8333a3f98427f668e3455) | 15 | 7–21 | 2.1 s |
| 6,474,452 | [7d8d068f6ada8e51df3e522c88363704f5e91c4ff49162fe63824eaa268b81b1](https://horizon-testnet.stellar.org/transactions/7d8d068f6ada8e51df3e522c88363704f5e91c4ff49162fe63824eaa268b81b1) | 62 | 79–140 | 14.0 s |
| 6,474,454 | [e0c25dc4daf4e03dd836f1583d8076c6cbd6d9bf9863dd1da269c5faed978720](https://horizon-testnet.stellar.org/transactions/e0c25dc4daf4e03dd836f1583d8076c6cbd6d9bf9863dd1da269c5faed978720) | 8 | 134–141 | 14.1 s |

[Saved closes](data/testnet.json) · [115 saved receipts](data/receipts.json) · [Horizon ledgers](https://developers.stellar.org/docs/data/apis/horizon/api-reference/list-all-ledgers) · [Ledger field definitions](https://developers.stellar.org/docs/data/apis/horizon/api-reference/resources/ledgers/object) · [Transactions by ledger](https://developers.stellar.org/docs/data/apis/horizon/api-reference/retrieve-a-ledgers-transactions)

## Model and limits

For each ledger, the worker receives its applied operation count as a single batch. Capacity equals whole operations per second times the observed seconds until the next close. Remaining work is the larger of zero and the previous queue plus incoming work minus capacity. Unused capacity expires. A clear interval has zero remaining work. The small rate suggestion is the maximum of each batch size divided by its interval, rounded up to a positive integer. Horizontal spacing is by ledger index, with the corresponding UTC times printed below.

The network inputs are real. The worker and its timings are simulated. Processing one operation costs one identical unit, independent of operation type. The model omits storage costs, network latency, retries, failed transactions and initial backlog. It cannot predict actual server performance. Receipt inspection assumes ascending Horizon order within a ledger. The public service can lag, reset history or rate-limit reads. A missing, inconsistent or partial response is rejected. The current replay stays visible when a refresh fails. A single receipt check supports up to 2,000 successful transactions. There is no background polling or remote storage. A shared snapshot URL records the worker rate and selected ledger. Fetched live windows are temporary.

## Test and reproduce

With Node 22 or newer, run `node --test projects/wakeplot/replay.test.mjs`. The suite verifies conservation of work, missing input handling, queue capacity, exact published results, pagination, the three public receipt groups and CSV content.

For browser verification, run `npm run build`, install Playwright for Python with Chromium and run `python test/flows.py wakeplot`. Set `WAKEPLOT_LIVE=1` to include checks against the live Testnet endpoint. The live tests depend on the December 27 window still being available in Testnet history.

OpenAI Codex designed, implemented and tested Wakeplot for Ayush Ojha and wrote the documentation and submission text. OpenAI ImageGen helped plan the desktop and phone layouts. The application itself uses original HTML, CSS, JavaScript and SVG. The demo uses real browser captures with Motion Studio, its synthesized sound effects and original narration by OpenAI Sound. Inter and IBM Plex Mono include their SIL Open Font Licenses in [assets](assets/).
