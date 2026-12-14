import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fixture } from './fixture.mjs';
import { manager } from '../../skills/siesta/scripts/lead.mjs';

const enabled = 'lead: { enabled: true, shared_paths: [contracts, package.json] }\n';
function setup(t, config = enabled) {
  const f = fixture(t,config);
  const input = data => f.put('../input.json',JSON.stringify(data));
  const pm = (action, roadmap, session = 'pm-'+roadmap, evidence) =>
    f.cli('pm',input({ action, roadmap, session, evidence }));
  const start = (...ids) => {
    for (const id of ids) {
      assert.equal(pm('start',id).execute,true);
      pm('heartbeat',id);
    }
  };
  const add = (roadmap, id, fields = '') => {
    const plan = readFileSync(join(f.root,'.siesta/roadmaps/r.md'),'utf8');
    f.put('.siesta/roadmaps/'+roadmap+'.md',plan.replace('id: r','id: '+roadmap));
    const file = f.epic(id,'planned',fields);
    f.put('.siesta/epics/'+id+'/spec.md',readFileSync(file,'utf8').replace('roadmap: r','roadmap: '+roadmap));
  };
  return { ...f, input, pm, start, add };
}

test('Lead is opt-in, repository-only and validates shared directories', t => {
  const f = setup(t,'');
  f.epic('one');
  f.save();
  f.put('.siesta/config.local.yaml',enabled);
  assert.throws(()=>f.cli('lead'),/lead.enabled/);
  assert.throws(()=>f.pm('start','r'),/disabled/);
  assert.equal(f.cli('claim','one').id,'one');
  const g = setup(t,'lead: { enabled: true, shared_paths: [../src] }\n');
  g.save();
  assert.match(g.cli('validate').errors.join(),/shared_paths/);
  const h = setup(t);
  h.epic('one');
  h.save();
  h.put('.siesta/config.local.yaml','lead: { enabled: false }\n');
  assert.throws(()=>h.cli('claim','one'),/live PM/);
});

test('one slot rotates across three roadmaps, even after a snapshot loss', t => {
  const f = setup(t,enabled+'execution: { max_parallel_epics: 1 }\n');
  f.add('r','a');
  f.add('s','b');
  f.add('t','c');
  f.save();
  assert.deepEqual(f.cli('lead').roadmaps.map(r => r.next),['start-pm','start-pm','start-pm']);
  assert.deepEqual(f.cli('next').candidates,[]);
  f.start('r','s','t');
  for (const [id,pm] of [['a','pm-r'],['b','pm-s'],['c','pm-t'],['a','pm-r']]) {
    assert.deepEqual(f.cli('next').candidates,[id]);
    f.cli('claim',id,'--pm',pm);
    assert.deepEqual(f.cli('next').candidates,[]);
    f.cli('release',id,'--pm',pm);
    unlinkSync(join(f.root,'.git/siesta/state.json'));
  }
});

test('capacity follows eligible work across PMs and keeps shared resources reserved', t => {
  const f = setup(t);
  f.add('r','a','touches: [ui]');
  f.add('r','b','touches: [api]');
  f.add('s','c','touches: [ui/forms]');
  f.add('s','d','touches: [docs]');
  f.save();
  f.start('r','s');
  const lead = f.cli('lead');
  assert.deepEqual(lead.roadmaps.map(r=>r.dispatch),[['a'],['d']]);
  assert.match(lead.roadmaps[1].held[0].reasons.join(),/overlap/);
  assert.throws(()=>f.cli('claim','d','--pm','pm-r'),/live PM/);
  f.cli('claim','a','--pm','pm-r');
  assert.throws(()=>f.cli('claim','b','--pm','pm-r'),/limit/);
  f.cli('claim','d','--pm','pm-s');
  assert.equal(f.cli('lead').used.open,2);
});

test('no duplicate PM after a lost reply or timeout, replacement inherits pending work', t => {
  const f = setup(t);
  f.epic('a');
  f.save();
  const first = f.pm('start','r');
  assert.equal(first.execute,true);
  assert.equal(f.pm('start','r').execute,false);
  assert.throws(()=>f.cli('claim','a','--pm','pm-r'),/live PM/);
  const expired = manager({managers:[first.manager]},'r',Date.parse(first.manager.started)+120001);
  assert.equal(expired.status,'verify-session');
  assert.throws(()=>f.pm('start','r','second'),/existing PM/);
  f.pm('heartbeat','r');
  f.cli('claim','a','--pm','pm-r');
  const launch = f.input({ id:'1',kind:'launch',target:'worker-a',epic:'a' });
  assert.throws(()=>f.cli('begin',launch),/live PM/);
  assert.equal(f.cli('begin',launch,'--pm','pm-r').execute,true);
  assert.throws(()=>f.pm('stop','r'),/evidence/);
  f.pm('stop','r','pm-r','Harness confirmed session exit');
  assert.equal(f.pm('start','r').execute,false);
  f.pm('start','r','second');
  f.pm('heartbeat','r','second');
  assert.throws(()=>f.pm('heartbeat','r'),/ended/);
  const resume = f.cli('resume','--apply');
  assert.deepEqual(resume.lead.roadmaps[0].assignments,[{epic:'a',next:'verify-operation'}]);
  assert.deepEqual(resume.plan.candidates,[]);
  assert.equal(f.cli('begin',f.input({ id:'1',kind:'launch',target:'worker-a',epic:'a' }),
    '--pm','second').execute,false);
});

test('one answer reaches both PMs and holds only the affected dependency chain', t => {
  const f = setup(t);
  f.add('r','form');
  f.add('r','route');
  f.add('s','notify','depends_on: [route]');
  f.save();
  f.start('r','s');
  const write = content => f.put('.siesta/checkpoint.md',content);
  write('**Q-1 - Which inbox?**\n<!-- siesta {"blocks":["route"]} -->\n'+
    '**H-2 - Draft layout.**\n<!-- siesta {"roadmaps":["s"]} -->\n');
  const lead = f.cli('lead');
  assert.deepEqual(lead.dependencies,[{ epic:'notify',roadmap:'s',needs:'route',from:'r' }]);
  assert.deepEqual(lead.roadmaps.map(r=>r.decisions),[['Q-1'],['Q-1','H-2']]);
  assert.deepEqual(lead.checkpoint.map(i=>i.id),['Q-1','H-2']);
  assert.deepEqual(f.cli('attention').meanwhile,['form']);
  assert.match(f.cli('checkpoint','web'),/r, s/);
  assert.match(JSON.stringify(f.cli('checkpoint','slack')),/r, s/);
  write('**Q-1 - Choose.**\n<!-- siesta {"roadmaps":["unknown"]} -->\n');
  assert.throws(()=>f.cli('lead'),/Invalid checkpoint/);
});

function queueFixture(t) {
  const f = setup(t);
  for (const [id,roadmap] of Object.entries({a:'r', b:'s', c:'t', d:'u', e:'v'})) f.add(roadmap,id);
  const base = f.save();
  f.start('r','s','t','u','v');
  function branch(epic, path) {
    const pr = 'https://example.com/pull/'+epic;
    f.git('switch','-qc','feat/'+epic);
    const file = '.siesta/epics/'+epic+'/spec.md';
    f.put(file,readFileSync(join(f.root,file),'utf8').replace('status: planned',
      'status: completed\ndelivery: { urls: ['+pr+'] }').replace('[ ]','[x]'));
    f.put(path,epic);
    const head = f.save();
    f.git('switch','-q','main');
    return { epic, pr, head };
  }
  const a = branch('a','contracts/api');
  const b = branch('b','package.json');
  const c = branch('c','app/main');
  const d = branch('d','app/main');
  const e = branch('e','contracts-v2/schema');
  const publish = (entries,revision=0) => f.cli('queue',f.input({entries,revision,base}));
  const proof = row => ({...row,base,validated:row.head,reviewed:row.head,independent:true,
    closed:true,hostPassed:true,clean:true,criteriaVerified:true,openFindings:0,checks:[],actions:[],
    approvals:[{action:'merge',head:row.head,pr:row.pr,source:'Q-3',said:'yes'}]});
  const gate = (row,pm,changes={}) => f.cli('verify-merge',f.input({...proof(row),...changes}),'--pm',pm);
  return {...f, a,b,c,d,e,publish,gate,proof};
}

test('the queue pins delivery heads, serializes shared paths and leaves independent PRs free', t => {
  const {a,b,c,d,e,gate,publish,cli,put,save} = queueFixture(t);
  assert.equal(gate(a,'pm-r').ok,false);
  assert.throws(()=>publish([a,a]),/Duplicate/);
  const queue = publish([a,b,c,d,e]);
  assert.deepEqual(queue.entries.map(r=>r.waitsFor),[[],['a'],[],['c'],[]]);
  assert.equal(gate(a,'pm-r').ok,true);
  assert.equal(gate(c,'pm-t').ok,true);
  assert.throws(()=>gate(b,'pm-r'),/live PM/);
  assert.match(gate(b,'pm-s').errors.join(),/Merge turn/);
  assert.match(gate(d,'pm-u').errors.join(),/Merge turn/);
  assert.match(gate(c,'pm-t',{ approvals:[] }).errors.join(),/Human approval/);
  assert.match(gate(c,'pm-t',{ pr:a.pr }).errors.join(),/missing from/);
  assert.throws(()=>publish([b,a]),/queue changed/);
  publish([b,a],1);
  assert.equal(gate(b,'pm-s').ok,true);
  put('readme','new base');
  save();
  assert.equal(cli('lead').queue.stale,true);
  assert.match(gate(b,'pm-s').errors.join(),/stale Lead/);
  assert.throws(()=>publish([b],2),/advanced/);
});

test('a pending merge locks its turn until the Lead reconciles the receipt', t => {
  const f = queueFixture(t);
  f.publish([f.a,f.b]);
  f.cli('resume','--apply');
  const attempt = (row,pm) => f.cli('begin',f.input({kind:'merge',epic:row.epic,target:row.pr,
    id:row.epic+'-merge',proof:f.proof(row)}),'--pm',pm);
  assert.throws(()=>attempt(f.b,'pm-s'),/Merge turn/);
  assert.equal(attempt(f.a,'pm-r').execute,true);
  assert.throws(()=>f.publish([f.b],1),/pending merge/);
  f.cli('finish',f.input({id:'a-merge',status:'absent',evidence:'verified on host'}));
  assert.equal(f.publish([f.b],1).revision,2);
});

test('a checkout from before Lead adoption cannot drop an owner check', t => {
  const f = setup(t);
  f.epic('one');
  f.save();
  f.start('r');
  f.cli('claim','one','--pm','pm-r');
  const config = '.siesta/config.yaml';
  const tracked = readFileSync(join(f.root,config),'utf8');
  f.put(config, tracked.replace(enabled,''));
  assert.throws(()=>f.cli('release','one'),/differs from integration/);
  const attempt = f.input({id:'job',epic:'one',kind:'launch',target:'worker'});
  assert.throws(()=>f.cli('begin',attempt),/differs from integration/);
  f.put(config,tracked);
  assert.throws(()=>f.cli('release','one','--pm','another'),/live PM/);
  assert.equal(f.cli('begin',attempt,'--pm','pm-r').execute,true);
});

test('a renamed file still blocks a PR touching its original shared directory', t => {
  const f = setup(t);
  f.add('r','first');
  f.add('s','second');
  f.put('contracts/schema','original');
  const base = f.save();
  f.git('switch','-qc','chore/move');
  f.git('mv','contracts/schema','new-schema');
  const head = f.save();
  f.git('switch','-q','main');
  f.git('switch','-qc','chore/second');
  f.put('package.json','{}');
  const other = f.save();
  f.git('switch','-q','main');
  const entries = [{epic:'first',pr:'https://example.com/1',head},
    {epic:'second',pr:'https://example.com/2',head:other}];
  const queue = f.cli('queue',f.input({base,revision:0,entries}));
  assert.deepEqual(queue.entries[0].shared,['contracts/schema']);
  assert.deepEqual(queue.entries[1].waitsFor,['first']);
});
