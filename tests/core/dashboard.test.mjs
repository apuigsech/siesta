import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fixture, delivery } from './fixture.mjs';

const file = (f,data) => f.put('../input.json',JSON.stringify(data));
const apply = (f,input) => f.cli('pauses',file(f,input),'--apply');

// Exercise the actual embedded renderer and proposal builders without a browser dependency.
function display(f,...args) {
  const page = f.cli('dashboard',...args);
  const textContent = page.match(/id="data">(.+?)<\/script>/s)[1];
  const script = page.match(/<script>([\s\S]+?)<\/script>/)[1];
  const nodes = { '#data':{textContent}, '#drawer':{addEventListener(){}} };
  const document = { documentElement:{}, addEventListener(){},
    querySelector:key=>nodes[key] ??= {} };
  const context = { document,navigator:{language:'en'},structuredClone };
  const run = code=>runInNewContext(code,context,{timeout:2000});
  run(script);
  for (const key of ['tree','pr','activity','inbox','home']) run("view='"+key+"';render()");
  run('for(const e of epics) epicDetail(e); for(const q of decisions) decisionDetail(q);');
  return { page, data:JSON.parse(textContent), nodes, run,
    proposals:()=>JSON.parse(run('JSON.stringify(outputs())')) };
}

test('standalone dashboard is read-only and handles empty, hostile and unplanned records', t=>{
  const f = fixture(t);
  f.save();
  assert.equal(display(f).data.epics.length,0);
  const attack = '</script><img src=x onerror=alert(1)>$&';
  f.epic('one','active','title: "'+attack+'"');
  f.epic('two','completed','',true);
  f.epic('gone','cancelled');
  f.save();
  const { page,data,nodes,run } = display(f,'--lang','es');
  assert.equal(data.epics.length,2);
  assert.equal(data.epics[0].title,attack);
  assert.equal(data.epics[0].tasks,null);
  assert.equal(data.roads[0].completed,1);
  assert.equal(data.roads[0].total,2);
  assert.equal(data.queue,null);
  assert.match(nodes['#app'].innerHTML,/Avance global/);
  assert.match(nodes['#app'].innerHTML,/50%/);
  assert.match(run('epicDetail(epics[0]).value'),/&lt;img/);
  assert.doesNotMatch(page,/<img|<script src=/i);
  assert.equal(page.includes(f.base),false);
  assert.equal(existsSync(join(f.root,'.git','siesta')),false);
  assert.equal(f.git('status','--porcelain'),'');
  assert.throws(()=>f.cli('dashboard','--lang','other'),/lang/);
  assert.throws(()=>f.cli('dashboard','--prs'),/Expected/);
  assert.throws(()=>f.cli('dashboard','--apply'),/Expected/);
});

test('tracked references stay separate from checkpoint answers, graph and recorded spend match Core', t=>{
  const f = fixture(t);
  f.epic('form','planned','waits_for: [OQ-2, OQ-5]');
  f.epic('send','planned','depends_on: [form]');
  f.put('docs/open-questions.md','## OQ-2 — Which inbox?\n| OQ-5 | Which sender? | Notes |\n');
  f.save();
  f.put('docs/open-questions.md','## OQ-2 — Uncommitted title\n');
  f.put('.siesta/checkpoint.md','Q-8 - Confirm inbox\n<!-- siesta {"questions":["OQ-2"]} -->\n');
  f.cli('record',file(f,{id:'1',epic:'form',role:'pm',usd:null,private:'omit-this'}));
  f.cli('record',file(f,{id:'2',epic:'form',role:'worker',usd:0.25}));
  const { data,page,run,proposals } = display(f);
  assert.deepEqual(data.plan.criticalPath,['form','send']);
  assert.deepEqual(data.decisions.map(q=>q.title),['Confirm inbox','Which inbox?','Which sender?']);
  assert.deepEqual(data.decisions[1].affected,['form','send']);
  assert.deepEqual(data.roads[0].cost,{knownUsd:0.25,unknownCosts:1,events:2,attention:null});
  assert.doesNotMatch(page,/omit-this/);
  assert.doesNotMatch(run('decisionDetail(decisions[1]).value'),/textarea/);
  run("drafts.set(decisions[0],'Support')");
  const [{value}] = proposals();
  assert.equal(f.cli('answers',file(f,value)).pendingHumanVerification,true);
  f.put('.siesta/checkpoint.md','Q-8 - New question\n');
  assert.throws(()=>f.cli('answers',file(f,value)),/changed/);
});

test('optional PR observations are scoped to this repo and integration and never create queue entries', t=>{
  const f = fixture(t);
  f.git('remote','add','origin','https://github.com/acme/shop.git');
  f.save();
  const pr = n=>({url:'https://github.com/acme/shop/pull/'+n,number:n,title:'change',state:'OPEN',
    baseRefName:'main',files:[{path:'app.js'}],isDraft:false});
  const rows = [pr(1),pr(2),{...pr(3),baseRefName:'other'},{...pr(4),state:'MERGED',mergedAt:new Date().toISOString()}];
  const { data,run,proposals } = display(f,'--prs',file(f,rows));
  assert.equal(data.observed.length,2);
  assert.equal(data.days.flatMap(d=>d.events).length,1);
  assert.match(run('pullDetail(pulls()[0]).value'),/#2/);
  assert.deepEqual(proposals(),[]);
  assert.throws(()=>f.cli('dashboard','--prs',file(f,[pr(1),pr(1)])),/Duplicate/);
  assert.throws(()=>f.cli('dashboard','--prs',file(f,[{...pr(1),url:'javascript:void(0)'}])),/foreign/);
});

test('nested pauses survive journal recovery, reject stale writes and preserve pending operations', t=>{
  const f = fixture(t);
  f.epic('a');
  f.epic('b');
  f.save();
  f.cli('claim','a');
  const begin = id=>f.cli('begin',file(f,{id,epic:'a',kind:'launch',target:id}));
  assert.equal(begin('first').execute,true);
  const {run,proposals} = display(f);
  run("pauses.epics.push('a'); pauses.roadmaps.push('r'); pauses.project=true");
  const [{value}] = proposals();
  assert.throws(()=>f.cli('pauses',file(f,value)),/--apply/);
  const project = apply(f,value);
  assert.throws(()=>apply(f,value),/Pauses changed/);
  assert.throws(()=>f.cli('claim','b'),/project paused/);
  assert.equal(f.cli('resume').jobs[0].next,'verify-operation');
  f.cli('finish',file(f,{id:'first',status:'absent',evidence:'checked'}));
  f.cli('heartbeat','a');
  assert.equal(f.cli('resume').jobs[0].next,'wait');
  assert.equal(f.cli('resume').jobs[0].pause,'project paused');
  assert.equal(f.cli('plan').used.running,1);
  assert.throws(()=>begin('second'),/project paused/);
  const roadmap = apply(f,{...project,project:false});
  assert.throws(()=>begin('second'),/roadmap paused/);
  const epic = apply(f,{...roadmap,roadmaps:[]});
  unlinkSync(join(f.root,'.git/siesta/state.json'));
  assert.deepEqual(f.cli('pauses'),epic);
  assert.throws(()=>begin('second'),/epic paused/);
  assert.deepEqual(f.cli('plan').candidates,['b']);
  assert.throws(()=>apply(f,{...epic,epics:['missing']}),/Unknown/);
  assert.throws(()=>apply(f,{...epic,roadmaps:['r','r']}),/duplicate/);
  assert.throws(()=>apply(f,{...epic,project:'false'}),/flag/);
  apply(f,{...epic,epics:[]});
  assert.equal(begin('second').execute,true);
  f.put('new','base'); f.save();
  assert.throws(()=>apply(f,epic),/integration changed/);
});

test('a project pause blocks PM startup, an epic pause fails merge preflight', t=>{
  const f = fixture(t,'lead: { enabled: true }\n');
  f.epic('one');
  f.save();
  apply(f,{...f.cli('pauses'),project:true});
  assert.equal(f.cli('lead').roadmaps[0].next,'wait');
  assert.throws(()=>f.cli('pm',file(f,{action:'start',roadmap:'r',session:'pm'})),/paused/);
  const g = delivery(t);
  assert.equal(g.gate().ok,true);
  apply(g,{...g.cli('pauses'),epics:['cart']});
  assert.match(g.gate().errors.join(),/epic paused/);
});

test('queue edits export only identifiers and heads and revalidate the revision on publish',t=>{
  const f = fixture(t,'lead: { enabled: true }\n');
  f.epic('a'); f.epic('b');
  const base = f.save();
  const entries = ['a','b'].map(epic=>{
    f.git('switch','-qc','feat/'+epic);
    f.put('file',epic);
    const head = f.save();
    f.git('switch','-q','main');
    return {epic,head,pr:'https://example.test/pull/'+epic};
  });
  const publish = proposal=>f.cli('queue',file(f,proposal));
  publish({base,revision:0,entries});
  const {run,proposals} = display(f);
  run('order.reverse()');
  assert.equal(run('waits(order[1])[0]'),'b');
  const [{value}] = proposals();
  assert.deepEqual(value,{base,revision:1,entries:entries.reverse()});
  assert.deepEqual(publish(value).entries[1].waitsFor,['b']);
  assert.throws(()=>publish(value),/queue changed/);
  f.put('new','base'); f.save();
  const stale = display(f);
  assert.equal(stale.data.queue.stale,true);
  assert.doesNotMatch(stale.run('mergeView().value'),/data-a="up:/);
});
