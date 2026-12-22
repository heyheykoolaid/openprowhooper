'use strict';
const assert=require('node:assert/strict');
const {describe,distances,votes,predict,evaluate}=require('../tools/recognition/blends');
function make(fn){
  return {a:0,b:1,group:'development',pilot:'x',trace:'x',cross:[],
    samples:Array.from({length:101},(_,i)=>[i/100,...fn(i),0])};
}
const roll=make(()=>[360,0,0]),flip=make(()=>[0,360,0]);
const desc=w=>describe(w,0,1);
const bank=[roll,flip].flatMap((w,i)=>['a','b'].map(pilot=>({...w,pilot,trace:pilot+i,name:i?'Flip':'Roll',desc:desc(w)})));
assert.equal(distances(desc(roll),desc(make(()=>[-360,0,0])))[0],0);
assert.ok(distances(desc(flip),desc(make(()=>[0,-360,0])))[0]>.65);
const gap=desc({...roll,cross:[{kind:'G',flat:true,square:true,t:.5}]});
assert.deepEqual(distances(desc(roll),gap),[0,.2]);
assert.deepEqual(votes(desc(roll),[...bank,{...bank[0],name:'Other'}]),[null,null]);
const target=make(i=>i<50?[720,0,0]:[0,720,0]);
assert.deepEqual(predict(target,bank).adjacent.names,['Roll','Flip']);
assert.equal(predict({...target,pilot:'a'},bank).overlap,null);
assert.equal(predict({...target,trace:'a0'},bank).spatial,null);
assert.equal(predict(target,bank.map(e=>({...e,group:'test'}))).adjacent,null);
const blended=make(()=>[600,0,0]);
assert.equal(predict(blended,bank).overlap.overlap,.2);
assert.deepEqual(predict(blended,bank).spatial.names,['Roll','Roll']);
assert.equal(predict(roll,bank).guarded,null);
assert.throws(()=>evaluate({}));
console.log('5E overlap, context, ties and isolation passed');