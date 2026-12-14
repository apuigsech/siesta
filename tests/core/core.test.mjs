import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, delivery } from './fixture.mjs';

test('reservations are durable, exclusive and retain disjointness', t => {
  const f = fixture(t);
  f.epic('a','planned','touches: [ui]');
  f.epic('b','planned','touches: [ui/forms]');
  f.epic('c');
  f.save();
  assert.deepEqual(f.cli('next').candidates,['a','c']);
  f.cli('claim','a');
  assert.throws(() => f.cli('claim','a'), /Not schedulable/);
  assert.throws(() => f.cli('claim','b'), /overlap/);
  assert.deepEqual(f.cli('reconcile').pending,['a']);
  f.cli('release','a');
  assert.deepEqual(f.cli('reconcile').pending,[]);
  f.cli('claim','a');
  f.epic('a','completed','touches: [ui]',true);
  f.save();
  assert.deepEqual(f.cli('reconcile','--apply').closed,['a']);
  assert.deepEqual(f.cli('reconcile').closed,[]);
});

test('blocked work keeps resource ownership but can free running capacity', t => {
  const f = fixture(t,'execution: { max_parallel_epics: 1, max_open_epics: 4, max_blocked: 3, max_in_review: 2 }\n');
  f.epic('a','active','touches: [ui]\nblocked: { since: 2026-01-01, reason: Credentials }');
  f.epic('b','planned','touches: [ui]');
  f.epic('c');
  f.epic('d');
  f.save();
  assert.deepEqual(f.cli('next').candidates,['c']);
  assert.deepEqual(f.cli('next').used,{open:1,blocked:1,running:0,review:0});
  assert.throws(() => f.cli('claim','b'), /overlap/);
});

test('invalid capacity, cycles and missing dependencies stop dispatch', t => {
  const f = fixture(t, 'execution: { max_running_workers: 0 }\n');
  f.epic('a','planned','depends_on: [b, lost]');
  f.epic('b','planned','depends_on: [a]');
  f.epic('c');
  f.save();
  assert.deepEqual(f.cli('next').candidates,[]);
  for (const pattern of [/max_running/,/cycle/,/lost/]) assert.match(f.cli('validate').errors.join(),pattern);
});

test('allocations include branches and persist across invocations', t => {
  const f = fixture(t);
  f.save();
  f.git('switch','-qc','feat/other');
  f.put('docs/decisions.md','## D-009 — Yes\n');
  f.save();
  f.git('switch','-q','main');
  assert.equal(f.cli('allocate','D').id,'D-010');
  assert.equal(f.cli('allocate','D').id,'D-011');
});

test('merge gate pins consent and checks to the candidate', t => {
  const f = delivery(t);
  assert.deepEqual(f.gate({}).errors,[]);
  for (const change of [{ actions:['delete'] }, { actions:['security'] }, { base:'old' }, { reviewed:'old' },
    { openFindings:1 }, { checks:[{passed:false}] }, { approvals:[] }, { independent:false }, { hostPassed:false }]) {
    assert.equal(f.gate(change).ok,false);
  }
  f.put('.siesta/config.local.yaml','git: { merge: { by: pm } }\n');
  assert.equal(f.gate({approvals:[]}).ok,false);
});

test('ambiguous YAML and ignored trailing blocks are rejected', t => {
  const f = fixture(t);
  f.epic('cart','planned','depends_on: []\ndepends_on: [lost]');
  f.save();
  assert.throws(() => f.cli('validate'), /duplicate key/);
  f.put('.siesta/config.yaml','version: 1\n  git: { integration_branch: main }');
  assert.throws(() => f.cli('validate'), /indentation/);
});
