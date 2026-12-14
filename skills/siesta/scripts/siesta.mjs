#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { project, currentConfig, demand, validate, transact, loadState } from './project.mjs';
import { schedule, claim, reconcile, allocate } from './scheduler.mjs';
import { costs, record, limits, reconcileCost } from './metrics.mjs';
import { assess, horizons } from './evaluate.mjs';
import { answers, page, snapshot } from './checkpoint.mjs';
import { payload, slack } from './slack.mjs';
import { workspace } from './workspace.mjs';
import { begin, finish, resume } from './resume.mjs';
import { checkManager, publishQueue, updateManager } from './lead.mjs';
import { pauses, replacePauses } from './pauses.mjs';
import { dashboard } from './dashboard.mjs';
import { verify } from './gate.mjs';

export const json = file => JSON.parse(readFileSync(file === '-' ? 0 : file, 'utf8'));

export function run(root, [command, arg, ...extra]) {
  if (command === 'dashboard') return dashboard(root, arg === undefined ? [] : [arg,...extra]);
  if (command === 'workspace') return workspace(arg).report();
  let session;
  const flag = extra.indexOf('--pm');
  if (flag !== -1) {
    demand(['claim','verify-merge','begin','release'].includes(command) && extra[flag+1], 'Unexpected or missing PM session');
    session = extra.splice(flag,2)[1];
  }
  if (arg === '--workspace') { extra.unshift(arg); arg = undefined; }
  let external = () => false;
  if (extra[0] === '--workspace') {
    const view = workspace(extra[1], project(root));
    if (view.errors.length) return { errors:view.errors };
    external = view.external;
    extra.splice(0,2);
  }
  const change = fn => transact(root, (p,state) => {
    // A coordinator whose checkout predates Lead adoption must not bypass ownership.
    if (['begin','release','pauses'].includes(command)) {
      demand(currentConfig(p), 'Repository configuration differs from integration');
    }
    return fn(p,state);
  }, command);
  if (command === 'pauses' && arg) {
    demand(extra.length === 1 && extra[0] === '--apply', 'Expected pauses FILE --apply');
    const input = json(arg);
    return change((p,state)=>replacePauses(p,state,input));
  }
  demand(!extra.length, 'Unexpected arguments');
  if (command === 'pm') return change((p,state)=>updateManager(p,state,json(arg)));
  if (command === 'queue') return change((p,state)=>publishQueue(p,state,json(arg)));
  if (command === 'begin') return change((p,state)=>{
    const input = json(arg);
    checkManager(p,state,input.epic,session);
    if (p.config.lead.enabled && input.kind === 'merge') {
      demand(input.proof && input.proof.epic === input.epic && input.proof.pr === input.target,
        'Expected matching merge proof');
      const verdict = verify(p,input.proof,state,external,session);
      demand(verdict.ok,verdict.errors.join(', '));
    }
    return begin(p,state,input);
  });
  if (command === 'finish') return change((p,state)=>finish(state,json(arg)));
  if (command === 'resume') {
    demand(!arg || arg === '--apply','Expected resume [--apply]');
    if (arg) return change((p,state)=>resume(p,state,external,true));
    const p = project(root);
    return resume(p,loadState(p.dir),external);
  }
  if (command === 'record') return change((p, state) => record(p, state, json(arg)));
  if (command === 'reconcile-cost') return change((p, state) => reconcileCost(p, state, json(arg)));
  if (command === 'claim') return change((p, state) => claim(p, state, arg, external, session));
  if (command === 'heartbeat') return change((p, state) => {
    const assignment = state.claims.find(c => c.id === arg);
    demand(assignment && p.byId.has(arg), 'Unknown reservation');
    assignment.heartbeat = new Date().toISOString();
    return { id:arg, heartbeat:assignment.heartbeat };
  });
  if (command === 'allocate') return change((p, state) => allocate(p, state, arg));
  if (command === 'reconcile' && arg === '--apply') return change((p, state) => reconcile(p, state, true));
  if (command === 'release') return change((p, state) => {
    checkManager(p,state,arg,session);
    const e = p.byId.get(arg);
    demand(!state.operations.some(x=>x.epic===arg && (x.status==='pending' || (x.kind==='launch' && x.status==='done'))),
      'Resolve the outstanding assignment before releasing');
    demand(e && !e.active && !e.branch && !e.worktree && !e.delivery.length && state.claims.some(c => c.id === arg),
      'Only an unstarted reservation may be released');
    state.claims = state.claims.filter(c => c.id !== arg);
    return { released: arg };
  });
  const p = project(root);
  const state = loadState(p.dir);
  switch (command) {
    case 'pauses': return pauses(p,state);
    case 'lead':
      demand(p.config.lead.enabled && !arg, 'Expected lead with lead.enabled set in repository configuration');
      return resume(p,state,external).lead;
    case 'attention': {
      const horizon = arg===undefined ? p.config.checkpoints.horizon_minutes : Number(arg);
      demand(Number.isSafeInteger(horizon) && horizon>0,'Expected positive horizon in minutes');
      const items = p.status.checkpoint.available && (p.status.checkpoint.questions.length || p.status.checkpoint.hypotheses.length)
        ? snapshot(p,horizon).items : [];
      const plan=schedule(p,state,external);
      return { horizon, items, askNow:items.filter(i=>i.urgency==='now').map(i=>i.id),
        meanwhile:plan.candidates, errors:plan.errors };
    }
    case 'checkpoint': {
      const s = snapshot(p);
      if (arg === 'web') return page(s);
      if (arg === 'slack') return { digest:s.digest, payload:payload(s) };
      demand(!arg, 'Expected web or slack');
      return s;
    }
    case 'answers': return answers(snapshot(p), json(arg));
    case 'slack-send': return slack(snapshot(p), command, arg);
    case 'slack-replies': return slack(snapshot(p), command, json(arg));
    case 'validate': return { errors: validate(p), warnings: p.status.warnings };
    case 'status': return p.status;
    case 'plan':
    case 'next': return schedule(p, state, external);
    case 'reconcile': return reconcile(p, state);
    case 'costs': return costs(p, state);
    case 'evaluate': return assess(p, json(arg));
    case 'horizons': return horizons(p);
    case 'budget': {
      demand(p.byId.has(arg), 'Unknown epic');
      const result = limits(p, state, p.byId.get(arg));
      return { ...result, ok: !result.stop };
    }
    case 'verify-merge': return verify(p, json(arg), state, external, session);
    default: throw new Error('Unknown command. See references/core.md');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const result = await run(process.cwd(), process.argv.slice(2));
    console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
    if (result.errors?.length || result.ok === false) process.exitCode = 1;
  } catch (e) { console.error(e.message); process.exitCode = 2; }
}
