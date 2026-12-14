import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture,delivery } from './fixture.mjs';

test('critical path wins, then a completed dependency dynamically changes the next batch',t=>{
  const f=fixture(t,'execution: { max_parallel_epics: 1 }\n');
  f.epic('a','planned','estimate_minutes: 20');
  f.epic('b','planned','estimate_minutes: 15');
  f.epic('c','planned','estimate_minutes: 10\ndepends_on: [b]');
  f.save();
  const plan=f.cli('plan');
  assert.deepEqual(plan.criticalPath,['b','c']);
  assert.equal(plan.unit,'minutes');
  assert.equal(plan.length,25);
  assert.deepEqual(plan.candidates,['b']);
  assert.equal(plan.ranking.find(x=>x.id==='a').slack,5);
  assert.throws(()=>f.cli('claim','a'),/limit/);
  f.epic('b','completed','',true);f.save();
  assert.deepEqual(f.cli('next').candidates,['a']);
  assert.deepEqual(f.cli('resume').plan.criticalPath,['a']);
});
test('a diamond counts each descendant once, missing estimates never invent time',t=>{
  const f=fixture(t);
  f.epic('a','planned','estimate_minutes: 50\ntouches: [ui]');
  f.epic('start','planned','touches: [ui/editor]');
  f.epic('b','planned','depends_on: [start]');
  f.epic('c','planned','depends_on: [start]');
  f.epic('final','planned','depends_on: [b, c]');
  f.save();
  const plan=f.cli('next');
  assert.equal(plan.unit,'epics');
  assert.equal(plan.length,3);
  assert.equal(plan.ranking[0].dependents,3);
  assert.deepEqual(plan.candidates,['start']);
  assert.ok(plan.held.find(x=>x.id==='a').reasons.includes('overlap with start'));
});
test('legacy ordering stays available and prerequisites stay enforced',t=>{
  const f=fixture(t,'execution: { max_parallel_epics: 1, scheduling: roadmap }\n');
  f.epic('a'); f.epic('b'); f.epic('c','planned','depends_on: [b]'); f.save();
  assert.deepEqual(f.cli('next').candidates,['a']);
});
test('forecasts count committed work once, even between cost updates and reservations',t=>{
  const f=fixture(t,'budget: { roadmap: { max_cost_usd: 10 } }\n');
  f.epic('a','planned','estimate_usd: 6');f.epic('b','planned','estimate_usd: 5');
  f.epic('c','planned','estimate_usd: 4');f.save();
  assert.deepEqual(f.cli('next').candidates,['a','c']);
  f.cli('claim','a');
  f.cli('record',f.put('../cost.json',JSON.stringify({id:'m',role:'worker',epic:'a',usd:3})));
  assert.deepEqual(f.cli('next').candidates,['c']);
  assert.throws(()=>f.cli('claim','b'),/estimated roadmap cost/);
});
test('warn keeps candidates with a forecast warning, malformed estimates prevent scheduling',t=>{
  const f=fixture(t,'budget: { epic: { max_cost_usd: 1 }, on_exceeded: warn }\n');
  f.epic('a','planned','estimate_usd: 2'); f.save();
  assert.deepEqual(f.cli('next').candidates,['a']);
  assert.deepEqual(f.cli('next').ranking[0].warnings,['estimated epic cost']);
  f.epic('b','planned','estimate_usd: -1\nestimate_minutes: 0');f.save();
  assert.equal(f.cli('next').candidates.length,0);
  assert.equal(f.cli('validate').errors.length,2);
});
test('an author cannot alter approved estimates in a delivery',t=>{
  const f=delivery(t,'','estimate_usd: 4');
  f.git('switch','-q','feat/cart');
  const file='.siesta/epics/cart/spec.md';
  f.put(file,f.git('show','HEAD:'+file).replace('estimate_usd: 4','estimate_usd: 1'));
  const head=f.save(); f.git('switch','-q','main');
  assert.match(f.gate({head,validated:head,reviewed:head,approvals:[{...f.proof.approvals[0],head}]}).errors.join(),/estimate_usd/);
});
