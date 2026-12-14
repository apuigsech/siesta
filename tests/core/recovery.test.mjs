import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hostname } from 'node:os';
import { readFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fixture } from './fixture.mjs';

function setup(t) {
  const f = fixture(t);
  f.epic('checkout'); f.epic('search'); f.save();
  const dir = join(f.root,'.git','siesta');
  const send = (cmd,body) => f.cli(cmd,f.put('../input.json',JSON.stringify(body)));
  return {...f,dir,send};
}
const op = { id:'run-1', epic:'checkout', kind:'launch', target:'worker-1' };
test('resume replays a lost snapshot, pending work never grants another launch', t=>{
  const f = setup(t);
  f.cli('claim','checkout');
  assert.equal(f.send('begin',op).execute,true);
  f.cli('allocate','Q');
  const cache=join(f.dir,'state.json');
  rmSync(cache);
  const plan=f.cli('resume');
  assert.equal(existsSync(cache),false);
  assert.equal(plan.jobs[0].next,'verify-operation');
  assert.equal(plan.pending[0].target,'worker-1');
  assert.deepEqual(plan.plan.candidates,['search']);
  assert.throws(()=>f.cli('release','checkout'),/outstanding/);
  assert.equal(f.send('begin',op).execute,false);
  assert.throws(()=>f.send('begin',{...op,id:'another'}),/already exists/);
  assert.throws(()=>f.send('begin',{...op,target:'new'}),/Conflicting/);
  f.put('.git/siesta/state.json','{');
  f.cli('resume','--apply');
  assert.equal(JSON.parse(readFileSync(cache)).counters.Q,1);
  const result={id:op.id,status:'done',evidence:'session-12345'};
  f.send('finish',result);
  assert.ok(f.send('finish',result).duplicate);
  assert.throws(()=>f.send('finish',{...result,status:'absent'}),/Conflicting/);
  assert.equal(f.cli('resume').outcomes[0].evidence,'session-12345');
  assert.equal(f.cli('resume').pending.length,0);
});
test('absent requires evidence before a fresh attempt and old ids stay spent', t=>{
  const f=setup(t); f.cli('claim','checkout'); f.send('begin',op);
  assert.throws(()=>f.send('finish',{id:op.id,status:'absent'}),/evidence/);
  f.send('finish',{id:op.id,status:'absent',evidence:'launcher confirmed no process'});
  assert.equal(f.send('begin',op).execute,false);
  assert.equal(f.send('begin',{...op,id:'run-2'}).execute,true);
});
test('legacy records survive migration, cost correction and stale snapshot replay',t=>{
  const f=setup(t);
  const old={ version:1,claims:[],events:[{id:'m1',epic:'checkout',role:'pm',usd:null}],counters:{Q:8} };
  f.put('.git/siesta/state.json',JSON.stringify(old));
  f.cli('claim','checkout');
  const stale=readFileSync(join(f.dir,'state.json'));
  f.send('reconcile-cost',{id:'m1',source:'bill',usd:3});
  f.put('.git/siesta/state.json',stale);
  f.cli('resume','--apply');
  assert.equal(f.cli('costs')[0].knownUsd,3);
  assert.equal(f.cli('allocate','Q').id,'Q-9');
});
test('only recover dead writers on this host and reject damaged history', t=>{
  const f=setup(t);f.cli('claim','checkout');
  const lock=(pid,host=hostname())=>f.put('.git/siesta/writer.lock',JSON.stringify({pid,host}));
  lock(process.pid);
  assert.throws(()=>f.cli('resume','--apply'),/still running/);
  lock(2147483647,'other-machine');
  assert.throws(()=>f.cli('resume','--apply'),/Unknown writer/);
  lock(2147483647);
  assert.equal(f.cli('resume','--apply').jobs.length,1);
  f.put('.git/siesta/journal/000000000001.json','{}');
  assert.throws(()=>f.cli('resume','--apply'),/Damaged journal/);
});
test('resume adopts observed work once, then frees only completed assignments',t=>{
  const f=setup(t);
  f.epic('search','active');f.save();
  assert.deepEqual(f.cli('resume').reservations.untracked,['search']);
  f.cli('resume','--apply');
  assert.deepEqual(f.cli('resume','--apply').reservations.untracked,[]);
  f.epic('search','completed','',true);f.save();
  assert.deepEqual(f.cli('resume','--apply').reservations.closed,['search']);
  assert.deepEqual(f.cli('resume').jobs,[]);
});
test('a truncated journal must not silently roll back a recorded launch',t=>{
  const f=setup(t);f.cli('claim','checkout');f.send('begin',op);
  assert.throws(()=>f.send('begin',{...op,id:'worker2',target:'new'}),/pending/);
  rmSync(join(f.dir,'journal','000000000002.json'));
  assert.throws(()=>f.cli('resume','--apply'),/Journal incomplete/);
});
