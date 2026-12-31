// Run after python build.py. Exercise the shipped URLs and module bodies without a GPU.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname,'../dist',file),'utf8')
const html = read('index.html'), offline = read('standalone.html')
const urls = JSON.parse(html.match(/const garageStudies=\{\}, studyURLs=(.*?);/)[1])
assert.deepEqual(Object.keys(urls).sort(), ['matrix2','slrrrp'])
for(const marker of ['function matrixStudy(', 'const OPW_SLRRRP =']){
  assert(!html.includes(marker))
  assert(offline.includes(marker))
}
const loader = html.slice(html.indexOf('const pendingStudies='),html.indexOf('function model(spec){'))
const spec = {motor:'slrrrp',electronics:'matrix2'}
const harness = new Function('studyURLs','spec','load','console',`
  const garageStudies={}, detail=true
  let mesh={},modelKey='loaded',draws=0
  function draw(){draws++}
  ${loader.replace('import(studyURLs[id])','load(studyURLs[id])')}
  return {requestStudies,garageStudies,pendingStudies,draws:()=>draws,close(){mesh=null}}
`)
async function check(){
  let requests=0
  const load = url=>{
    requests++
    return import('data:text/javascript;base64,'+Buffer.from(read(url)).toString('base64'))
  }
  const h=harness(urls,spec,load,console)
  h.requestStudies({motor:'other',electronics:'air'})
  assert.equal(requests,0)
  h.requestStudies(spec)
  h.requestStudies(spec)
  assert.equal(requests,2)
  h.close()
  await Promise.all(h.pendingStudies.values())
  assert.equal(h.draws(),0)
  assert.equal(typeof h.garageStudies.matrix2,'function')
  assert.equal(h.garageStudies.slrrrp.length,2)
  h.requestStudies(spec)
  assert.equal(requests,2)
  const live=harness(urls,spec,load,console)
  live.requestStudies(spec)
  spec.electronics='air'
  await Promise.all(live.pendingStudies.values())
  assert.equal(live.draws(),1)
  const failed=harness(urls,spec,async()=>{throw Error('offline')},{warn(){}})
  failed.requestStudies(spec)
  await Promise.all(failed.pendingStudies.values())
  assert.equal(failed.pendingStudies.size,0)
  assert.deepEqual(failed.garageStudies,{})
  console.log('Garage modules passed')
}
check().catch(err=>{console.error(err.message.slice(0,180));process.exitCode=1})
