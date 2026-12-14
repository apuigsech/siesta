import { pauseReason } from './pauses.mjs';
import { holds, prioritize } from './attention.mjs';
import { demand, strings } from './checks.mjs';
import { reconcile, schedule } from './scheduler.mjs';
import { leadReport } from './lead.mjs';
import { limits } from './metrics.mjs';

// A permit is only returned on first insert. After a lost reply check the host, never replay blindly.
export function begin(p,state,{id,epic,kind,target}) {
  demand(strings([id,epic,kind,target]) && p.byId.has(epic), 'Expected id, known epic, kind and target');
  const existing = state.operations.find(x=>x.id===id);
  if (existing) {
    demand(existing.epic===epic && existing.kind===kind && existing.target===target,'Conflicting operation id');
    return { execute:false, operation:existing };
  }
  demand(!state.operations.some(x=>x.epic===epic && x.kind===kind && x.target===target && x.status!=='absent'),
    'Operation already exists for this target');
  const e = p.byId.get(epic);
  demand(!['completed','cancelled'].includes(e.status) && state.claims.some(c=>c.id===epic), 'Expected a live reservation');
  const pause = pauseReason(state,e.roadmap,e.id);
  demand(!pause, pause);
  demand(!holds(p).has(epic) && !e.blocked && !['human','paused'].includes(e.stage?.key),'Human or project hold');
  demand(!state.operations.some(x=>x.epic===epic && x.kind===kind && x.status==='pending'),
    'Verify the pending operation first');
  demand(!limits(p,state,e).stop, 'Budget checkpoint');
  const operation = { id, epic, kind, target, status:'pending', commit:p.status.source.commit, at:new Date().toISOString() };
  state.operations.push(operation);
  return { execute:true, operation };
}
export function finish(state,{id,status,evidence}) {
  const operation = state.operations.find(x=>x.id===id);
  demand(operation && ['done','absent'].includes(status) && strings([evidence]), 'Expected operation, outcome and evidence');
  if (operation.status !== 'pending') {
    demand(operation.status===status && operation.evidence===evidence, 'Conflicting outcome');
    return { duplicate:true, operation };
  }
  Object.assign(operation,{status,evidence,finished:new Date().toISOString()});
  return { operation };
}

export function resume(p,state,external,apply=false) {
  const report = reconcile(p,state,apply);
  const pending = state.operations.filter(x=>x.status==='pending');
  const jobs = [];
  const decisions = holds(p);
  for (const e of p.epics) {
    if (['completed','cancelled'].includes(e.status)) continue;
    let c = state.claims.find(x=>x.id===e.id);
    if (!c && !e.active && !pending.some(x=>x.epic===e.id)) continue;
    if (apply && !c && e.active) {
      c = { id:e.id, commit:p.status.source.commit, at:new Date().toISOString(), adopted:true };
      state.claims.push(c);
    }
    const budget = limits(p,state,e);
    const stage = e.stage?.key;
    const next = pending.some(x=>x.epic===e.id) ? 'verify-operation'
      : pauseReason(state,e.roadmap,e.id) ? 'wait'
      : budget.stop ? 'budget-checkpoint'
      : decisions.has(e.id) || e.blocked || stage==='human' || stage==='paused' ? 'wait'
      : !e.active ? 'inspect-launch'
      : report.stale.includes(e.id) ? 'verify-session'
      : ['review','recheck','fixing','ready'].includes(stage) ? 'continue-'+stage
      : 'reconnect';
    jobs.push({ id:e.id, next, pause:pauseReason(state,e.roadmap,e.id), session:e.session, branch:e.branch, worktree:e.worktree, stage:e.stage,
      delivery:e.delivery, activity:e.activity, tasks:e.tasks, blocked:e.blocked, budget,
      reservedAt:c?.at ?? null, lastHeartbeat:c?.heartbeat ?? null,
      integrationChanged:c ? c.commit!==p.status.source.commit : null });
  }
  const plan = schedule(p,state,external);
  const attention = prioritize(p,[...p.status.checkpoint.questions,...p.status.checkpoint.hypotheses]);
  return { ...(p.config.lead.enabled ? { lead:leadReport(p,state,plan,attention,jobs) } : {}),
    applied:apply, integration:p.status.source, logs:p.status.pmSources, jobs, pending,
    outcomes:state.operations.filter(x=>x.status!=='pending'), checkpoint:p.status.checkpoint,
    attention, reservations:report, plan, warnings:p.status.warnings };
}
