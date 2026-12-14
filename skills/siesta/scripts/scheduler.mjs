import { pauseReason } from './pauses.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { manager, checkManager, distribute } from './lead.mjs';
import { holds } from './attention.mjs';
import { graph, forecast } from './planning.mjs';
import { limits as budgetLimits } from './metrics.mjs';
import { demand, git, validate } from './project.mjs';

const done = e => ['completed', 'cancelled'].includes(e?.status);
const overlap = (a,b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
const category = e => e.blocked || ['paused','human'].includes(e.stage?.key) ? 'blocked'
  : ['review','recheck','ready'].includes(e.stage?.key) ? 'review' : 'running';

export function schedule(p, state, external = () => false) {
  const x = p.config.execution;
  const limits = { open: x.max_open_epics ?? x.max_parallel_epics, running: x.max_running_workers ?? x.max_parallel_epics,
    review: x.max_in_review, blocked: x.max_blocked };
  const active = p.epics.filter(e => !done(e) && (e.active || state.claims.some(c => c.id === e.id)));
  const used = { open: active.length, running: 0, review: 0, blocked: 0 };
  const decisions = holds(p);
  // A pause does not stop a process. Keep its original slot reserved.
  for (const e of active) used[decisions.has(e.id) ? 'blocked' : category(e)]++;
  const errors = validate(p, { scope: '*' });
  const missing = state.claims.filter(c => !p.byId.has(c.id));
  for (const c of missing) errors.push('Unresolved reservation: ' + c.id);
  const candidates = [], held = [], selected = [];
  const eligible = new Set(p.status.roadmaps.flatMap(r => r.ready.map(e => e.id)));
  const priority = e => e.kind === 'spike' && p.epics.some(w => w.dependsOn.includes(e.id)) ? 0 : 1;
  const analysis = graph(p.epics);
  const spend = forecast(p,state,active);
  const ranking = [];
  const order = (a,b) => {
    const left = analysis.nodes.get(a.id), right = analysis.nodes.get(b.id);
    if (x.scheduling === 'roadmap' || analysis.cyclic) return priority(a)-priority(b);
    return right.path-left.path || right.downstream.size-left.downstream.size || priority(a)-priority(b);
  };
  const lead = p.config.lead.enabled;
  const waiting = p.epics.filter(e => e.status === 'planned' && !active.includes(e)).sort(order);
  const owners = new Map();
  if (lead) {
    for (const r of p.status.roadmaps) {
      if (['accepted','active'].includes(r.status)) owners.set(r.id,manager(state,r.id));
    }
  }
  const ordered = lead ? distribute(waiting, active, selected, state.turns) : waiting;
  for (const e of ordered) {
    const budget = budgetLimits(p, state, e);
    const reasons = budget.stop ? [...budget.reasons] : [];
    const pause = pauseReason(state,e.roadmap,e.id);
    if (pause) reasons.push(pause);
    if (lead && owners.get(e.roadmap)?.status !== 'live') reasons.push('waiting for PM '+e.roadmap);
    if (decisions.has(e.id)) reasons.push('checkpoint '+decisions.get(e.id).join(', '));
    const predicted = spend.check(e);
    if (p.config.budget.on_exceeded==='checkpoint') reasons.push(...predicted);
    const node = analysis.nodes.get(e.id);
    ranking.push({id:e.id, path:analysis.cyclic ? null : node.path, slack:node.slack ?? null,
      dependents:node.downstream.size, estimateUsd:e.estimateUsd, warnings:[...budget.reasons,...predicted]});
    if (e.profile && !e.profileError && validate(p, { scope: e.id }).length) reasons.push('profile validation');
    if (!eligible.has(e.id)) {
      if (e.blocked) reasons.push('blocked');
      if (e.profileError) reasons.push('profile');
      if (e.waitsFor.length) reasons.push('waiting for '+e.waitsFor.join(', '));
      const waiting = e.dependsOn.filter(id=>p.byId.get(id)?.status!=='completed');
      if (waiting.length) reasons.push('dependencies: '+waiting.join(', '));
      if (!reasons.length) reasons.push('phase or detail');
    }
    if (!Array.isArray(e.external) || e.external.some(dep => !external(dep))) reasons.push('external dependency');
    if (errors.length) reasons.push('validation');
    for (const k of Object.keys(used)) {
      const proposed = ['open','running'].includes(k) ? selected.length : 0;
      if (limits[k] != null && used[k] + proposed >= limits[k]) reasons.push(k + ' limit');
    }
    if (!errors.length && x.parallel_when === 'disjoint-files') {
      for (const other of [...active, ...selected]) {
        if (e.touches.some(a => other.touches.some(b => overlap(a,b)))) reasons.push('overlap with ' + other.id);
      }
    }
    if (reasons.length) held.push({ id: e.id, reasons });
    else {
      candidates.push(e.id);
      selected.push(e);
      spend.reserve(e);
    }
  }
  return { candidates, held, used, limits, errors, strategy:x.scheduling,
    criticalPath:analysis.criticalPath, length:analysis.length, unit:analysis.unit, ranking };
}

export function claim(p, state, id, external, session) {
  checkManager(p,state,id,session);
  const plan = schedule(p, state, external);
  demand(plan.candidates.includes(id), 'Not schedulable: ' + id + ' ' + JSON.stringify(plan.held.find(e => e.id === id) ?? plan.errors));
  const item = { id, commit: p.status.source.commit, at: new Date().toISOString() };
  if (p.config.lead.enabled) {
    const roadmap = p.byId.get(id).roadmap;
    state.turns = [...(state.turns ?? []).filter(r => r !== roadmap), roadmap];
  }
  state.claims.push(item);
  return item;
}

export function reconcile(p, state, apply = false) {
  const closed = state.claims.filter(c => done(p.byId.get(c.id))).map(c => c.id);
  const pending = state.claims.filter(c => !closed.includes(c.id) && !p.byId.get(c.id)?.active).map(c => c.id);
  const stale = p.epics.filter(e => {
    const beat = state.claims.find(c => c.id === e.id)?.heartbeat;
    return !done(e) && (beat ? Date.now() - Date.parse(beat) > 120000 : e.active && e.activity?.state === 'gone');
  }).map(e => e.id);
  const untracked = p.epics.filter(e => e.active && !state.claims.some(c => c.id === e.id)).map(e => e.id);
  if (apply) state.claims = state.claims.filter(c => !closed.includes(c.id));
  return { closed, pending, stale, untracked, applied: apply };
}

// Reserve above all fetched references and the last local reservation, including parallel workers.
export function allocate(p, state, kind) {
  demand(['D','OQ','Q','H'].includes(kind), 'Expected D, OQ, Q or H');
  const { root, checkpoint } = p.status;
  const pattern = new RegExp('\\b' + kind + '-(\\d+)\\b', 'g');
  const refs = git(root, 'for-each-ref', '--format=%(objectname)', 'refs/heads', 'refs/remotes/origin').split('\n');
  let n = state.counters[kind] ?? 0;
  const scan = text => { for (const m of text.matchAll(pattern)) n = Math.max(n, Number(m[1])); };
  for (const item of [...checkpoint.questions, ...checkpoint.hypotheses]) scan(item.id);
  if (['Q','H'].includes(kind)) {
    try { scan(readFileSync(join(p.notes,'checkpoint-log.md'),'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  for (const ref of new Set(refs)) {
    try { scan(git(root, 'grep', '-h', '-E', kind + '-[0-9]+', ref, '--', '*.md')); }
    catch (e) { if (e.status !== 1) throw e; }
  }
  demand(Number.isSafeInteger(n + 1), 'Invalid identifier counter');
  state.counters[kind] = ++n;
  return { id: kind + '-' + String(n).padStart(kind === 'D' ? 3 : kind === 'OQ' ? 2 : 1, '0') };
}
