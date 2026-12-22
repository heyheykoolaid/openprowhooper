// node test/skittles.cjs [path to an OPW flight JSON]
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync(__dirname + '/../src/recap.js', 'utf8');
const listeners = {};
const element = {classList:{toggle(){},contains(){return false},add(){},remove(){}},querySelector(){return null}};
const nodes = {};
const ctx = {
  document:{addEventListener(k,fn){(listeners[k]??=[]).push(fn)},body:element,querySelector:()=>null},
  addEventListener(){}, $:k=>nodes[k]??={...element}, mode:'recap', ALL_TRICKS:()=>[], abcSort:a=>a,
  RCAM:{names:{}}, esc:String, fmtT:String, tellApart:()=>'', ghMenus:()=>false, tel:{on:false},
  store:{get:(_,v)=>v}, MAP_ID:'fixture', tune:{}, spec:{}, TRACE_HZ:100, TRACE_COLS:[], COMBO_IDLE:2,
  clearTimeout(){}, setTimeout(){}, window:{__pw:{}}
};
vm.createContext(ctx);
vm.runInContext(src.replace(/^applyPilot\(\);/m,''),ctx);
const run = code=>vm.runInContext(code,ctx);
const click = rc => listeners.click.find(fn=>fn.toString().includes('skFull'))({
  target:{closest:s=>s.includes('[data-rc]') ? {dataset:{rc}} : null}
});
async function test() {
  const flight = process.argv[2] && JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  ctx.rows = flight ? await require('../src/flightlog.js').unpack(flight.trace) : [[0],[3],[5],[10]];
  ctx.calls = flight ? flight.events : [{t0:1,t:2,name:'Roll'},{t0:3,t:4,name:'Flip'}];
  assert.ok(ctx.calls.length >= 2);
  const original = JSON.stringify(ctx.rows);
  run('recap.trace=rows; recap.events=calls; recap.review=true; recapClipsReset(); recapPlay(skPending()[0]); renderRecap()');
  assert.match(nodes['#recapSide'].innerHTML,/skActive/);
  assert.match(nodes['#recapBar'].innerHTML,/skMotion/);
  assert.equal(run('recap.play.looping'),true);
  click('skFull');
  assert.equal(run('recap.play.loop'),null);
  assert.equal(run('recap.play.t'),ctx.rows[0][0]);
  click('add');
  const t = run('recap.play.t');
  listeners.change.find(fn=>fn.toString().includes('dataset.rcmiss'))({target:{dataset:{rcmiss:'0'},value:'Flip'}});
  assert.equal(run('recap.play.key'),'miss0');
  assert.equal(run('recap.play.t'),t);
  assert.equal(run('recap.play.playing'),false);
  assert.equal(run('recapPayload().run.labels.find(l=>l.via==="review-added").actual'),'Flip');
  click('skNext');
  assert.equal(run('recapSel().kind'),'call');
  run('recapSetSpan(recapSel(),rows[0][0],rows[0][0]+0.5);recapSetCall(recapSel().i,recapSel().e.name)');
  assert.ok(run('recapPayload().run.labels.some(l=>l.timed && l.gameSpan && l.verdict==="yes")'));
  click('skUnsure');
  assert.ok(run('recapPayload().run.labels.every(l=>l.via!=="review" || l.undone)'));
  assert.equal(JSON.stringify(ctx.rows),original);
  console.log('Skittles passed',ctx.rows.length,'samples,',ctx.calls.length,'calls');
}
test().catch(e=>{console.error(e);process.exitCode=1});
