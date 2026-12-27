import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validate, replay, reconcile, loadReceipts, csv, scaleTop} from './replay.mjs'

const read = name => JSON.parse(readFileSync(new URL('data/' + name + '.json', import.meta.url)))
const records = read('testnet').records
const receipts = read('receipts')
const rows = validate(records)
const base = replay(rows, 10)

test('testnet input determines 100 intervals and preserves chronological order', () => {
  assert.equal(rows.length, 100)
  assert.deepEqual(validate(records.toReversed()), rows)
  assert.equal(rows.at(-1).end, records.at(-1).closed_at)
  assert.equal(rows.reduce((s,r) => s + r.seconds,0), 500)
  assert.equal(base.total, 4134)
  assert.equal(base.late, 49)
  assert.equal(base.peak, 138)
  assert.equal(base.trace[base.peakIndex].sequence, 6474454)
  assert.equal(base.trace.at(-1).queued, 0)
})
test('minimum whole rate clears every interval, previous rate does not', () => {
  assert.equal(base.clear, 25)
  assert.equal(replay(rows,24).late, 1)
  assert.equal(replay(rows,25).late, 0)
  for (let rate = 1; rate <= 30; rate++) {
    const r = replay(rows,rate)
    assert.equal(r.trace.reduce((s,x) => s + x.processed,0) + r.trace.at(-1).queued, r.total)
    assert.ok(r.trace.every(t=>t.queued >= 0 && t.processed <= t.seconds * rate))
    if (rate > 1) assert.ok(r.late <= replay(rows,rate - 1).late)
  }
})
test('unused capacity expires and elapsed seconds determine throughput', () => {
  const job = replay([{seconds:8,incoming:1},{seconds:3,incoming:40},{seconds:4,incoming:12}], 10)
  assert.deepEqual(job.trace.map(t=>t.queued),[0,10,0])
  assert.equal(job.clear,14)
})
test('short windows, missing ledgers, corrupt counts, times and rates are rejected', () => {
  assert.throws(()=>validate(records.slice(1)))
  for (const mod of [{sequence:records[0].sequence}, {operation_count:-1}, {operation_count:1.5}, {closed_at:'2026-02-30T06:00:00Z'}, {closed_at:records[0].closed_at}]) {
    assert.throws(()=>validate(records.with(1,{...records[1],...mod})))
  }
  for (const bad of [0,-1,NaN,'2',3.5]) assert.throws(()=>replay(rows,bad))
})
test('three public receipt batches reconcile with actual applied operation counts', () => {
  assert.equal(receipts.length,115)
  for (const [idx,largest,finish] of [[0,15,2.1],[82,62,14],[84,8,14.1]]) {
    const row = base.trace[idx]
    const batch = receipts.filter(t => t.ledger === row.sequence)
    const txs = reconcile(batch,row,10)
    assert.equal(txs.length,row.successful)
    assert.equal(txs.at(-1).end,row.incoming + row.carry)
    assert.equal(txs.find(t=>t.ops === largest).finish, finish)
    assert.throws(()=>reconcile(batch.slice(1),row,10))
    assert.throws(()=>reconcile(batch.with(1,batch[0]),row,10))
    for (const bad of [{operation_count:2e5},{successful:false},{ledger:9},{hash:'abc'}])
      assert.throws(()=>reconcile(batch.with(1,{...batch[1],...bad}),row,10))
  }
})
test('pagination uses the public Horizon cursor on full pages only', async () => {
  const calls = []
  const get = async url => {
    calls.push(url)
    return calls.length === 1 ? Array.from({length:200},(_,i)=>({paging_token:String(i+1)})) : [{}]
  }
  assert.equal((await loadReceipts({sequence:27,successful:201},undefined,get)).length, 201)
  assert.ok(calls[1].endsWith('&cursor=200'))
  await assert.rejects(loadReceipts({sequence:1,successful:2},undefined, async()=>[]))
})
test('CSV represents the same trace, including the processing rate', () => {
  const table = csv(base).trim().split('\r\n')
  assert.equal(table.length,101)
  assert.equal(table[83],'6474452,2026-12-27T18:25:20Z,2026-12-27T18:25:25Z,5,124,39,0,30,52,50,126,10')
})
test('chart scale contains every possible peak with four whole ticks', () => {
  for (const value of [0,1,2,4,10,35,85,124,138,157,160,161,379,547,1987,20000,1e8]) {
    assert.ok(scaleTop(value) >= value)
    assert.equal(scaleTop(value) % 4,0)
  }
  assert.equal(scaleTop(138),160)
})
