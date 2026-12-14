import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, delivery } from './fixture.mjs';
import { slack } from '../../skills/siesta/scripts/slack.mjs';

test('workspace requires completed upstream work at dispatch and at merge', t => {
  const ui = fixture(t), api = fixture(t);
  const manifest = ui.put('workspace.json',JSON.stringify({repositories:{api:api.root,ui:ui.root}}));
  ui.epic('cart','planned','external: [api/schema]'); ui.save();
  api.epic('schema'); api.save();
  assert.throws(() => ui.cli('claim','cart','--workspace',manifest),/external/);
  api.epic('schema','completed','',true); api.save();
  assert.deepEqual(ui.cli('next').candidates,[]);
  assert.deepEqual(ui.cli('next','--workspace',manifest).candidates,['cart']);
  ui.cli('claim','cart','--workspace',manifest);
  const f = delivery(t,'','external: [api/schema]');
  const check = f.put('ws.json',JSON.stringify({repositories:{api:api.root,shop:f.root}}));
  assert.equal(f.gate({}).ok,false);
  assert.equal(f.cli('verify-merge',f.put('proof.json',JSON.stringify(f.proof)),'--workspace',check).ok,true);
});

test('workspace rejects dependency cycles and unknown aliases', t => {
  const a = fixture(t), b = fixture(t);
  a.epic('one','planned','external: [b/two]'); a.save();
  b.epic('two','planned','external: [a/one, c/three]'); b.save();
  const result = a.cli('workspace',a.put('ws.json',JSON.stringify({repositories:{a:a.root,b:b.root}})));
  assert.match(result.errors.join(),/cycle/);
  assert.match(result.errors.join(),/Unknown/);
  assert.deepEqual(result.repositories.flatMap(r=>r.candidates),[]);
});

test('answers are bound to an immutable snapshot, subject to human verification', t => {
  const f = fixture(t); f.save();
  const path = '.siesta/checkpoint.md';
  f.put(path,'**Q-5 - Choice.** </script><script>unexpected()</script>\n**a) One**\n**b) Two**');
  assert.doesNotMatch(f.cli('checkpoint','web'),/<script>unexpected/);
  const {digest} = f.cli('checkpoint');
  const answer = {id:'Q-5',answer:'a'};
  const load = rows => f.cli('answers', f.put('answers.json',JSON.stringify({digest,answers:rows})));
  assert.equal(load([answer]).pendingHumanVerification,true);
  assert.throws(() => load([answer,answer]),/repeated/);
  assert.throws(() => load([{id:'Q-7',answer:'a'}]),/Unknown/);
  f.put(path,'**Q-5 - Another question.**\n');
  assert.throws(() => load([answer]),/changed/);
});

test('Slack requires a reviewed digest and reads only the named human in the correct thread', async t => {
  const f = fixture(t); f.save();
  f.put('.siesta/checkpoint.md','**Q-1 - Choice.** What now?\n');
  const s = f.cli('checkpoint');
  const env = {SIESTA_SLACK_USER:'U1',SIESTA_SLACK_CHANNEL:'C1',SIESTA_SLACK_TOKEN:'fixture'};
  const row = {user:'U1',thread_ts:'1.2',ts:'2.3',text:'Q-1 yes'};
  let calls = 0;
  const request = async (url, opts) => {
    calls++;
    assert.equal(url.host,'slack.com');
    if (opts.method === 'POST') assert.deepEqual(JSON.parse(opts.body).blocks, f.cli('checkpoint','slack').payload.blocks);
    const messages = url.searchParams.has('cursor') ? [row] : [
      {ts:'1.2',text:'Siesta '+s.digest},{...row,user:'U2'},{...row,bot_id:'bot'},{...row,thread_ts:'3.4'}];
    return {ok:true,json:async()=>({ok:true,ts:'1.2',messages,response_metadata:{next_cursor:calls===2?'next':''}})};
  };
  await assert.rejects(slack(s,'slack-send','stale',env,request),/Preview/);
  assert.equal(calls,0);
  const receipt = await slack(s,'slack-send',s.digest,env,request);
  const result = await slack(s,'slack-replies',receipt,env,request);
  assert.equal(calls,3);
  assert.deepEqual(result.answers,[{id:'Q-1',answer:'yes',ts:'2.3',user:'U1'}]);
});
