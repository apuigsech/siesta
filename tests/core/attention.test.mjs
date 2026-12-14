import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, delivery } from './fixture.mjs';
import { prioritize } from '../../skills/siesta/scripts/attention.mjs';
import { project } from '../../skills/siesta/scripts/project.mjs';

const file='.siesta/checkpoint.md';
function example(t) {
  const f=fixture(t,'project: { language: { human: es } }\ncheckpoints: { horizon_minutes: 60 }\n');
  f.epic('api','planned','estimate_minutes: 30');
  f.epic('ui','planned','estimate_minutes: 60\ndepends_on: [api]');
  f.epic('docs','planned','estimate_minutes: 20');
  f.epic('tests','planned','estimate_minutes: 5');
  f.save();
  f.put(file,`## Decisiones
**Q-1 - Nombre del proyecto.** Decide el nombre.
<!-- siesta {"blocks":["docs"],"reversible":true} -->

**Q-2 - Moneda.** Elige moneda.
<!-- siesta {"blocks":["api"],"recommend":"a","reversible":false} -->
**a) Euro**
**b) Libra**

## Hipótesis
**H-3 - Usamos CSV.** Confirmar el formato.
`);
  return f;
}
test('attention orders decisions by project delay, holds only their work and reroutes the next launch',t=>{
  const f=example(t);
  const a=f.cli('attention');
  assert.equal(a.horizon,60);
  assert.deepEqual(a.askNow,['Q-2']);
  assert.deepEqual(a.items.map(i=>i.urgency),['now','later','info']);
  assert.deepEqual(a.items[0].affected,['api','ui']);
  assert.equal(a.items[0].delayMinutes,60);
  assert.equal(a.items[1].delayMinutes,0);
  assert.equal(a.items[1].needInMinutes,70);
  assert.deepEqual(a.meanwhile,['tests']);
  assert.throws(()=>f.cli('claim','api'),/checkpoint Q-2/);
  const later=f.cli('attention','120');
  assert.equal(later.items[1].urgency,'soon');
  assert.equal(later.items[1].delayMinutes,50);
  assert.throws(()=>f.cli('attention','-1'),/positive horizon/);
  f.put(file,'**Q-1 - Name.**\n<!-- siesta {"blocks":["docs"]} -->\n');
  assert.deepEqual(f.cli('next').candidates,['api','tests']);
});
test('web and Slack preserve IDs, sorted priorities and suggestions without exposing markup',t=>{
  const f=example(t);
  const snapshot=f.cli('checkpoint');
  assert.deepEqual(snapshot.items.map(i=>i.id),['Q-2','Q-1','H-3']);
  const web=f.cli('checkpoint','web');
  assert.match(web,/Trabajo afectado/);
  assert.match(web,/Retraso \+60 min/);
  const first=f.cli('checkpoint','slack').payload.blocks[1].text.text;
  assert.match(first,/Ahora.*2 afectadas.*Sugerencia a/);
  assert.match(first,/Q-2/);
  assert.doesNotMatch(first,/<!--/);
  const response={digest:snapshot.digest,answers:[{id:'Q-2',answer:'a'}]};
  const input=f.put('../reply.json',JSON.stringify(response));
  assert.ok(f.cli('answers',input).pendingHumanVerification);
  assert.throws(()=>f.cli('claim','api'),/checkpoint/);
  f.put(file,'**Q-2 - New meaning.**\n');
  assert.throws(()=>f.cli('answers',input),/changed/);
});
test('open questions map to their consumers, with no invented time or duplicate descendants',t=>{
  const f=fixture(t);
  f.epic('api','proposed','waits_for: [OQ-17]');
  f.epic('docs','planned','depends_on: [api]');
  f.epic('client','planned','depends_on: [api]');
  f.epic('release','planned','depends_on: [docs, client]');
  f.save();
  f.put(file,'## Q-4 - Which price?\n<!-- siesta {"questions":["OQ-17"]} -->\n');
  const [q]=f.cli('attention').items;
  assert.equal(q.urgency,'now');
  assert.deepEqual(q.direct,['api']);
  assert.equal(q.affected.length,4);
  assert.equal(q.delayMinutes,null);
  assert.equal(q.needInMinutes,null);
});
test('absolute deadlines can outrank the critical path and late decisions stay actionable',t=>{
  const f=fixture(t);f.save();
  const p=project(f.root);
  const items=[{id:'Q-2',detail:'Due\n<!-- siesta {"due":"2031-01-02T18:00:00Z"} -->'}];
  const due=Date.parse('2031-01-02T18:00:00Z');
  assert.equal(prioritize(p,items,60,due-30*60000)[0].urgency,'soon');
  assert.equal(prioritize(p,items,60,due+60000)[0].urgency,'now');
  assert.equal(prioritize(p,items,60,due-120*60000)[0].urgency,'later');
});
test('invalid directives never silently drop holds, and absent checkpoints need no answer',t=>{
  const f=fixture(t); f.epic('a'); f.save();
  assert.deepEqual(f.cli('attention').meanwhile,['a']);
  for (const data of ['{"blocks":["missing"]}','{"block":["a"]}','{"due":"2026-02-31T12:00:00Z"}','{']) {
    f.put(file,'**Q-2 - Question**\n<!-- siesta '+data+' -->\n');
    assert.throws(()=>f.cli('attention'),/Invalid checkpoint/);
    assert.throws(()=>f.cli('claim','a'),/Invalid checkpoint/);
  }
});
test('an active reservation with an explicit human hold resumes waiting',t=>{
  const f=fixture(t); f.epic('a');f.save();f.cli('claim','a');
  f.put(file,'**Q-1 - Choose**\n<!-- siesta {"blocks":["a"]} -->\n');
  const state=f.cli('resume');
  assert.equal(state.jobs[0].next,'wait');
  assert.equal(state.attention[0].id,'Q-1');
});
test('a late question protects delivery and counts against blocked capacity, not running capacity',t=>{
  const f=delivery(t);
  f.put(file,'**Q-5 - Pricing**\n<!-- siesta {"blocks":["cart"]} -->\n');
  assert.match(f.gate({}).errors.join(),/checkpoint Q-5/);
  const g=fixture(t,'execution: { max_parallel_epics: 1, max_open_epics: 3 }\n');
  g.epic('a');g.epic('b');g.save();
  g.cli('claim','a');
  g.put(file,'**Q-7 - Name**\n<!-- siesta {"blocks":["a"]} -->\n');
  assert.equal(g.cli('next').used.blocked,1);
  assert.deepEqual(g.cli('next').candidates,['b']);
  const attempt={id:'1',epic:'a',kind:'launch',target:'worker'};
  assert.throws(()=>g.cli('begin',g.put('../attempt.json',JSON.stringify(attempt))),/hold/);
});
