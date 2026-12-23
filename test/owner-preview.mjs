import assert from 'node:assert/strict';
import { handle } from '../tools/dropoff-worker.mjs';
const env={OWNER_KEY:'test-only',GITHUB_TOKEN:'stub',GITHUB_REPO:'stub',BADGES:new Map()};
env.BADGES.put=env.BADGES.set.bind(env.BADGES);
const origin='https://openprowhooper.com';
const call=(key,from=origin,path='/owner-preview')=>handle(new Request('https://relay.test'+path,{
 method:'POST',headers:{origin:from,'Content-Type':'text/plain'},body:JSON.stringify({key})
}),env);
assert.equal((await call('')).status,401);
assert.equal((await call('wrong')).status,403);
assert.equal((await call(env.OWNER_KEY,'https://elsewhere.invalid')).status,403);
assert.equal((await call(env.OWNER_KEY)).status,404);
assert.equal((await call('',origin,'/owner-preview/stage')).status,413);
const stage=bytes=>handle(new Request('https://relay.test/owner-preview/stage',{method:'POST',headers:{'content-length':String(bytes.length)},body:bytes}),env);
assert.equal((await stage(Buffer.alloc(262364))).status,403);
assert.equal(env.BADGES.size,0);
if(process.argv[2]){
 const bytes=(await import('node:fs')).readFileSync(process.argv[2]);
 assert.equal((await stage(bytes)).status,201);
 const url='/owner-preview?release='+(await import('node:crypto')).createHash('sha256').update(bytes).digest('hex');
 assert.equal((await call('',origin,url)).status,401);
 assert.equal((await call('wrong',origin,url)).status,403);
 assert.equal((await call(env.OWNER_KEY,origin,'/owner-preview?release=unknown')).status,404);
 const res=await call(env.OWNER_KEY,origin,url);
 assert.equal(res.status,200);assert.match(res.headers.get('Cache-Control'),/no-store/);
 assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
 assert.equal((await call('wrong')).status,403);
}
console.log('Owner preview relay checks passed');
