import {replay, validate, reconcile, loadReceipts, fetchRows, csv, count, horizon, recent} from './replay.mjs'
import {plot} from './chart.mjs'
const $ = id => document.getElementById(id)
const set = (id, value) => { $(id).textContent = value }
const stamp = new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'})
const local = async name => (await fetch('data/' + name + '.json')).json()
const speed = $('speed')
let active, sample, archive, result, chart, focus, request
const current = () => result.trace[focus]

function select(i) {
  focus = Math.min(99, Math.max(0, i))
  const r = current()
  chart.select(focus)
  $('prev').disabled = !focus
  $('next').disabled = focus === 99
  set('which', 'Ledger ' + count(r.sequence))
  $('when').dateTime = r.time
  set('when', r.time.slice(11,19) + ' UTC')
  set('incoming', count(r.incoming) + ' incoming')
  set('done', count(r.processed) + ' processed')
  set('backlog', count(r.queued) + ' queued')
  $('plot').setAttribute('aria-valuenow', focus + 1)
  $('plot').setAttribute('aria-valuetext', 'Ledger ' + r.sequence + ', ' + r.incoming + ' incoming, ' + r.processed + ' processed, ' + r.queued + ' queued')
  const key = active === sample ? '?rate=' + result.rate + '&ledger=' + r.sequence : ''
  if (location.search !== key && (key || location.search)) history.replaceState(null, '', location.pathname + key)
}
function redraw(){
  chart = plot($('chart'), result)
  chart.select(focus)
}
function update(rate, index = focus) {
  result = replay(active, rate)
  focus = index ?? result.peakIndex
  const {peak, late, clear} = result
  const max = Math.max(30, clear + 5)
  speed.max = Math.min(max, 1e7)
  speed.value = rate
  speed.style.setProperty('--level', (rate - 1) / (Number(speed.max) - 1) * 100 + '%')
  speed.setAttribute('aria-valuetext', rate + ' operations per second, ' + late + ' intervals behind')
  $('plus').disabled = rate >= Number(speed.max)
  $('minus').disabled = rate <= 1
  set('rate', count(rate) + ' ops/s')
  set('late', late + ' / 100')
  set('peak', count(peak) + ' ops')
  const reset = rate === clear && clear !== 10
  set('suggest', reset ? 'Reset to 10 ops/s ↺' : 'Try ' + count(clear) + ' ops/s ↗')
  set('advice', reset ? 'All intervals clear at this rate.' : 'to clear every interval in this sample.')
  set('stamp', (active === sample ? 'Snapshot  ·  ' : 'Loaded  ·  ') + stamp.format(new Date(active.at(-1).end)))
  $('restore').hidden = active === sample
  redraw()
  select(focus)
}
function restore(){
  active = sample
  set('message','')
  update(10, null)
}
function cells(body, values, emph = false) {
  const row = body.insertRow()
  if (emph) row.className = 'emph'
  for (const v of values) {
    const cell = row.insertCell()
    if (v instanceof Node) cell.append(v)
    else cell.textContent = v
  }
}
function explain() {
  const r = current()
  set('range', 'Stellar Testnet · ' + active[0].time.replace('T',' ').slice(0,19) + ' to ' + active.at(-1).end.replace('T',' ').slice(0,19) + ' UTC · ' + count(result.total) + ' applied operations.')
  set('example', 'Ledger ' + count(r.sequence) + ' began with ' + count(r.carry) + ' queued operations. Add ' + count(r.incoming) + ' incoming and subtract ' + count(r.processed) + ' processed in ' + r.seconds + ' s. That leaves ' + count(r.queued) + ' queued.')
  $('all').replaceChildren()
  result.trace.forEach((t,i) => cells($('all'),[count(t.sequence),t.time.slice(11,19),count(t.incoming), count(t.processed), count(t.queued)],i === focus))
  $('guide').showModal()
}
function renderReceipts(txs, source) {
  const r = current()
  const checked = reconcile(txs, r, result.rate)
  $('records').replaceChildren()
  const largest = Math.max(...checked.map(t=>t.ops))
  for (const tx of checked) {
    const link = document.createElement('a')
    link.href = horizon + '/transactions/' + tx.hash
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.title = tx.hash
    link.textContent = tx.hash.slice(0,6) + '…' + tx.hash.slice(-4)
    cells($('records'),[link, count(tx.ops), tx.start === tx.end ? count(tx.start) : count(tx.start) + '–' + count(tx.end), tx.finish.toFixed(2) + 's'], largest > 1 && tx.ops === largest)
  }
  set('verified', source + ' · ' + count(checked.length) + ' successful transactions match ' + count(r.incoming) + ' applied operations.')
  $('tableWrap').hidden = checked.length === 0
  $('tableWrap').scrollTop = 0
}
async function check(force = false) {
  const r = current()
  const cached = active === sample ? archive.filter(t => t.ledger === r.sequence) : []
  $('ledgerUrl').href = horizon + '/ledgers/' + r.sequence
  set('ledgerUrl', 'Ledger ' + count(r.sequence) + ' ↗')
  set('equation', count(r.carry) + ' queued + ' + count(r.incoming) + ' incoming − ' + count(r.processed) + ' processed = ' + count(r.queued) + ' left after ' + r.seconds + ' s at ' + count(result.rate) + ' ops/s.')
  $('tableWrap').hidden = true
  $('records').replaceChildren()
  if (!$('detail').open) $('detail').showModal()
  if (!force && cached.length) {
    try {renderReceipts(cached, 'Saved receipts'); return} catch { /* Re-read an incomplete archive. */ }
  }
  request?.abort()
  const localRequest = request = new AbortController()
  const timer = setTimeout(() => localRequest.abort(),15000)
  set('verified','Reading public Testnet receipts…')
  $('recheck').disabled = true
  try {
    const txs = await loadReceipts(r, localRequest.signal)
    if (request === localRequest && $('detail').open) renderReceipts(txs,'Horizon')
  } catch {
    if (request !== localRequest || !$('detail').open) return
    if (cached.length) {
      try {renderReceipts(cached, 'Live check unavailable. Saved receipts'); return} catch { /* No consistent copy. */ }
    }
    set('verified','Receipt totals could not be confirmed. Try again or open the ledger above.')
  } finally {
    clearTimeout(timer)
    if (request === localRequest) $('recheck').disabled = false
  }
}
async function refresh() {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(),12000)
  $('latest').disabled = $('restore').disabled = true
  set('message','Reading 101 Stellar Testnet closes…')
  try {
    const fresh = validate(await fetchRows(recent,controller.signal))
    if (fresh[0].sequence < active[0].sequence && fresh[0].time <= active[0].time) throw Error('Old sample.')
    if ($('detail').open) $('detail').close()
    if ($('guide').open) $('guide').close()
    active = fresh
    update(Math.min(result.rate, Math.max(30, replay(active, 1).clear + 5)),null)
    set('message','Loaded through ' + active.at(-1).end.slice(11,19) + ' UTC. This is a fixed window. Reload the latest to move it forward.')
  } catch {
    set('message','A complete Testnet window was unavailable. The previous sample is still selected.')
  } finally {
    clearTimeout(timer)
    $('latest').disabled = $('restore').disabled = false
  }
}
async function init() {
  const [saved, stored] = await Promise.all([local('testnet'),local('receipts')])
  active = sample = validate(saved.records)
  archive = stored
  const params = new URLSearchParams(location.search)
  const rate = Number(params.get('rate'))
  const position = sample.findIndex(r => r.sequence === Number(params.get('ledger')))
  update(Number.isInteger(rate) && rate >= 1 && rate <= 30 ? rate : 10, position < 0 ? null : position)
  new ResizeObserver(redraw).observe($('plot'))
  $('plot').onpointerdown = e => {
    $('plot').setPointerCapture(e.pointerId)
    select(chart.index(e.clientX))
  }
  $('plot').onpointermove = e => {
    if ($('plot').hasPointerCapture(e.pointerId)) select(chart.index(e.clientX))
  }
  $('plot').onkeydown = e => {
    const targets = {ArrowLeft:focus-1,ArrowRight:focus+1,ArrowUp:focus+1,ArrowDown:focus-1,Home:0,End:99,PageUp:focus+10,PageDown:focus-10}
    if (Object.hasOwn(targets,e.key)) { e.preventDefault(); select(targets[e.key]) }
  }
  $('prev').onclick = () => select(focus-1)
  $('next').onclick = () => select(focus+1)
  $('minus').onclick = () => update(result.rate-1)
  $('plus').onclick = () => update(result.rate+1)
  $('findPeak').onclick = () => select(result.peakIndex)
  $('suggest').onclick = () => update(result.clear === result.rate ? 10 : result.clear)
  speed.oninput = () => update(+speed.value)
  $('latest').onclick = refresh
  $('restore').onclick = restore
  $('detail').onclose = () => { request?.abort(); request = null; $('recheck').disabled = false }
  $('check').onclick = () => check()
  $('recheck').onclick = () => check(true)
  $('help').onclick = $('info').onclick = explain
  $('export').onclick = () => {
    const file = new Blob([csv(result)],{type:'text/csv;charset=utf-8'})
    const anchor = document.createElement('a')
    anchor.href = URL.createObjectURL(file)
    anchor.download = 'wakeplot-' + active[0].sequence + '-' + result.rate + 'ops.csv'
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(anchor.href),30000)
  }
}
init().catch(() => { set('message','The saved sample could not load. Open Wakeplot through a web server and retry.') })
