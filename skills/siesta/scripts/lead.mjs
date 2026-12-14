import { pauseReason } from './pauses.mjs';
import { demand, git, strings, validate } from './project.mjs';

// The Lead owns one clone. A missed heartbeat is never evidence that a session ended.
export function manager(state, roadmap, now = Date.now()) {
  const pm = state.managers?.find(row => row.roadmap === roadmap && !row.ended);
  if (!pm) return null;
  const last = Date.parse(pm.heartbeat ?? pm.started);
  const status = now - last > 120000 ? 'verify-session' : pm.heartbeat ? 'live' : 'starting';
  return { ...pm, status };
}

function checkLead(p) {
  demand(p.config.lead.enabled === true, 'Project Lead is disabled');
  const errors = validate(p, { scope:'*' });
  demand(!errors.length, errors.join(', '));
}

export function updateManager(p, state, { action, roadmap, session, evidence }) {
  checkLead(p);
  demand(strings([roadmap, session]), 'Expected roadmap and unique PM session id');
  const now = new Date().toISOString();
  state.managers ??= [];
  const previous = state.managers.find(row => row.session === session);
  if (action === 'start') {
    if (previous) {
      demand(previous.roadmap === roadmap, 'Session belongs to another roadmap');
      return { execute:false, manager:previous };
    }
    const pause = pauseReason(state,roadmap);
    demand(!pause, pause);
    const plan = p.status.roadmaps.find(r => r.id === roadmap);
    demand(plan && ['active','accepted'].includes(plan.status), 'Expected an active or accepted roadmap');
    demand(!manager(state,roadmap), 'Verify the existing PM before replacing it');
    const row = { roadmap, session, started:now };
    state.managers.push(row);
    return { execute:true, manager:row };
  }
  demand(previous && previous.roadmap === roadmap && !previous.ended, 'Unknown or ended PM');
  if (action === 'heartbeat') previous.heartbeat = now;
  else {
    demand(action === 'stop' && strings([evidence]), 'Stopping a PM requires evidence');
    Object.assign(previous, { ended:now, evidence });
  }
  return { manager:previous };
}

// Choose among the first remaining items of each roadmap. Only a selected item
// changes load. Oldest turn wins ties, then the scheduler's critical path order.
export function* distribute(waiting, active, selected, turns = []) {
  const groups = new Map();
  waiting.forEach((e,index) => {
    if (!groups.has(e.roadmap)) groups.set(e.roadmap, {
      queue:[], load:active.filter(a => a.roadmap === e.roadmap).length, last:turns.indexOf(e.roadmap),
    });
    groups.get(e.roadmap).queue.push(index);
  });
  let turn = turns.length;
  while (groups.size) {
    const group = [...groups.values()].sort((a,b) =>
      a.load-b.load || a.last-b.last || a.queue[0]-b.queue[0])[0];
    const epic = waiting[group.queue.shift()];
    if (!group.queue.length) groups.delete(epic.roadmap);
    yield epic;
    if (selected.at(-1) === epic) {
      group.load++;
      group.last = turn++;
    }
  }
}

export function checkManager(p, state, epic, session) {
  if (!p.config.lead.enabled) return;
  const id = p.byId.get(epic)?.roadmap;
  demand(p.status.roadmaps.some(r => r.id === id && ['active','accepted'].includes(r.status)),
    'Expected an active or accepted roadmap');
  const owner = manager(state, id);
  demand(owner?.status === 'live' && owner.session === session, 'Expected the live PM for ' + epic);
}

// Shared with the offline queue preview. Keep this function self-contained.
export function queueWaits(rows, { roadmap, shared, files }) {
  return rows.filter(row => row.roadmap === roadmap ||
    (shared.length && row.shared.length) || files.some(file => row.files.includes(file))).map(row => row.epic);
}

// Take the full ordered list from the Lead, but derive conflicts from fetched Git objects.
// Never trust a worker's self-reported list of changed files.
export function publishQueue(p, state, { base, revision, entries }) {
  checkLead(p);
  demand(base === p.status.source.commit, 'Integration advanced');
  demand(revision === (state.mergeQueue?.revision ?? 0), 'Merge queue changed');
  demand(!state.operations.some(op => op.kind === 'merge' && op.status === 'pending'),
    'Verify the pending merge before editing the queue');
  demand(Array.isArray(entries), 'Expected merge queue entries');
  const rows = [];
  const paths = p.config.lead.shared_paths;
  for (const { epic, pr, head } of entries) {
    const e = p.byId.get(epic);
    demand(e && ['planned','active'].includes(e.status) && typeof pr === 'string' && /^https:\/\/\S+$/.test(pr) &&
      typeof head === 'string' && /^[a-f0-9]{40,64}$/.test(head), 'Invalid queue entry');
    demand(!rows.some(row => row.epic === epic || row.pr === pr || row.head === head), 'Duplicate queue entry');
    demand(git(p.status.root, 'rev-parse', '--verify', head+'^{commit}') === head, 'Unknown queue head');
    const files = git(p.status.root, 'diff', '--no-renames', '--name-only', '-z', base+'...'+head)
      .split('\0').filter(Boolean);
    demand(files.length, 'Empty queue diff');
    const shared = files.filter(file => paths.some(path => file === path || file.startsWith(path+'/')));
    const waitsFor = queueWaits(rows,{roadmap:e.roadmap, shared, files});
    rows.push({ epic, roadmap:e.roadmap, pr, head, files, shared, waitsFor });
  }
  state.mergeQueue = { base, revision:revision+1, entries:rows };
  return state.mergeQueue;
}

export function queueErrors(p, state, { epic, pr, head }) {
  const queue = state.mergeQueue;
  if (queue?.base !== p.status.source.commit) return ['Missing or stale Lead merge queue'];
  const row = queue.entries.find(row => row.epic === epic && row.pr === pr && row.head === head);
  if (!row) return ['PR or head missing from Lead merge queue'];
  return row.waitsFor.length ? ['Merge turn waits for '+row.waitsFor.join(', ')] : [];
}

export function leadReport(p, state, plan, items, jobs) {
  const { source, roadmaps } = p.status;
  const queue = state.mergeQueue ?? { revision:0, base:null, entries:[] };
  const dependencies = [];
  const open = p.epics.filter(e => !['cancelled','completed'].includes(e.status));
  for (const e of open) {
    for (const id of e.dependsOn) {
      const other = p.byId.get(id);
      if (other && other.roadmap !== e.roadmap && other.status !== 'completed') {
        dependencies.push({ epic:e.id, roadmap:e.roadmap, needs:id, from:other.roadmap });
      }
    }
  }
  const reports = roadmaps.map(r => {
    const pm = manager(state,r.id);
    const own = id => p.byId.get(id)?.roadmap === r.id;
    const assignments = jobs.filter(j => own(j.id)).map(j => ({ epic:j.id, next:j.next }));
    const running = ['active','accepted'].includes(r.status);
    let next = running ? 'start-pm' : 'wait';
    if (pm) next = running && pm.status === 'live' ? 'coordinate' : 'verify-session';
    if (pauseReason(state,r.id)) next = 'wait';
    if (plan.errors.length) next = 'resolve-errors';
    return { id:r.id, title:r.title, status:r.status, completed:r.completed, total:r.total,
      pm, next, assignments, dispatch:plan.candidates.filter(own), held:plan.held.filter(h => own(h.id)),
      decisions:items.filter(i => i.roadmaps.includes(r.id)).map(i => i.id) };
  });
  const orphaned = (state.managers ?? []).filter(m => !m.ended &&
    !roadmaps.some(r => r.id === m.roadmap && ['accepted','active'].includes(r.status)));
  return { source, roadmaps:reports, orphaned, dependencies, used:plan.used, limits:plan.limits,
    queue:{ ...queue, stale:queue.base !== source.commit }, checkpoint:items, errors:plan.errors };
}
