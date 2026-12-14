import { test } from 'node:test';
import assert from 'node:assert/strict';
import { delivery, fixture } from './fixture.mjs';
import { limits } from '../../skills/siesta/scripts/metrics.mjs';
import { project } from '../../skills/siesta/scripts/project.mjs';

const log = (f, event) => f.cli('record', f.put('last.json', JSON.stringify(event)));

test('a roadmap cap blocks dispatch, including on retry, without billing the same event twice', t => {
  const f = fixture(t,'budget: { roadmap: { max_cost_usd: 2.50 } }\n');
  f.epic('one'); f.epic('two'); f.save();
  f.cli('claim','one');
  const event = {id:'call-a',epic:'one',role:'worker',usd:2.5};
  assert.equal(log(f,event).limits.stop,true);
  assert.equal(log(f,event).duplicate,true);
  assert.throws(() => log(f,{...event,usd:3}), /Conflicting/);
  assert.equal(f.cli('costs')[0].knownUsd,2.5);
  assert.throws(() => f.cli('claim','two'), /roadmap cost/);
});

test('missing usage, configured time limits and warning-only ratios are explicit', t => {
  const f = fixture(t,'budget:\n  epic: { max_duration_hours: 1, max_cost_usd: 5 }\n  review: { max_cost_ratio: 0.3 }\n  on_exceeded: warn\n');
  f.epic('a'); f.save();
  log(f,{id:'1',epic:'a',role:'review',reviewer:'r',findings:[],usd:1});
  assert.deepEqual(f.cli('budget','a'),{reasons:['review ratio'],stop:false,ok:true});
  log(f,{id:'2',epic:'a',role:'worker',usd:null});
  const p = project(f.root);
  const state = {claims:[{id:'a',at:'2020-01-01'}],events:[]};
  assert.deepEqual(limits(p,state,p.byId.get('a'),Date.parse('2020-01-02')).reasons,['epic duration']);
  assert.ok(f.cli('budget','a').reasons.includes('epic unknown cost'));
});

test('review credit counts unique findings and attention uses only delivered work', t => {
  const f = fixture(t);
  f.epic('a','completed','',true); f.epic('b'); f.save();
  log(f,{id:'1',epic:'a',role:'review',reviewer:'X',findings:['42/F1','42/F2'],usd:2});
  log(f,{id:'2',epic:'a',role:'review',reviewer:'Y',findings:['42/F1'],usd:3});
  log(f,{id:'3',epic:'a',role:'worker',attentionMinutes:15,decisions:2,reworkMinutes:6,buildMinutes:30,usd:5});
  log(f,{id:'4',epic:'b',role:'pm',attentionMinutes:10,usd:8});
  const m = f.cli('costs')[0];
  assert.deepEqual(m.reviewers.map(r => r.unique),[1,0]);
  assert.equal(m.perDelivered.usd,10);
  assert.equal(m.deliveredPerAttentionHour,4);
  assert.equal(m.reworkRatio,0.2);
  assert.equal(m.perDelivered.escapedDefects,null);
});

test('cross-model enforcement refuses a same-family panel and respects configured budgets', t => {
  const f = delivery(t,'review:\n  pull_request: { cross_model: true }\nbudget: { epic: { max_cost_usd: 1 } }\n');
  assert.equal(f.gate({authorFamily:'A',reviewerFamilies:['a']}).ok,false);
  const panel = {authorFamily:'A',reviewerFamilies:['B']};
  assert.equal(f.gate(panel).ok,true);
  log(f,{id:'usage',epic:'cart',role:'worker',usd:2});
  assert.equal(f.gate(panel).ok,false);
});

test('the evaluator must be independent, complete, successful and on this exact build', t => {
  const f = delivery(t,'', 'scenarios: [refund]');
  const proof = {workerSession:'w',evaluation:{head:f.proof.head,session:'e',target:'preview',
    results:[{id:'refund',passed:true,evidence:'trace-4',observed:'refund credited'}]}};
  assert.equal(f.gate(proof).ok,true);
  assert.equal(f.gate({}).ok,false);
  for (const patch of [{session:'w'},{head:'old'},{results:[]},{results:[{id:'refund',passed:false}]}]) {
    assert.equal(f.gate({...proof,evaluation:{...proof.evaluation,...patch}}).ok,false);
  }
  assert.deepEqual(f.cli('evaluate',f.put('proof.json',JSON.stringify({...f.proof,...proof}))).errors,[]);
});

test('a sketch cannot start until it is refined and accepted', t => {
  const f = fixture(t);
  f.epic('future','proposed','detail: sketch'); f.save();
  assert.deepEqual(f.cli('horizons')[0].phases[0].refine,['future']);
  f.epic('future','planned','detail: sketch'); f.save();
  assert.match(f.cli('validate').errors.join(),/Refine/);
  assert.throws(() => f.cli('claim','future'));
});

test('a missing cost can be resolved once and only with evidence', t => {
  const f = fixture(t,'budget: { epic: { max_cost_usd: 10 } }\n');
  f.epic('a'); f.save();
  log(f,{id:'charge',role:'worker',epic:'a',usd:null});
  assert.equal(f.cli('budget','a').stop,true);
  const resolve = usd => f.cli('reconcile-cost', f.put('usage.json', JSON.stringify({id:'charge',usd,source:'receipt-1'})));
  assert.equal(resolve(4).limits.stop,false);
  assert.equal(resolve(4).duplicate,true);
  assert.throws(()=>resolve(2),/cannot be replaced/);
});
