import { demand } from './checks.mjs';

// A pause stops new coordinator permits, never an existing process or its heartbeat.
// Keep the independent scopes so lifting a parent pause preserves a child's pause.
export function pauseReason(state, roadmap, epic) {
  const { project, roadmaps, epics } = state.pauses ?? {};
  if (project) return 'project paused';
  if (roadmaps?.includes(roadmap)) return 'roadmap paused';
  if (epic && epics?.includes(epic)) return 'epic paused';
  return null;
}

export function pauses(p, state) {
  const { project = false, roadmaps = [], epics = [], revision = 0 } = state.pauses ?? {};
  return { repo:p.status.repo, base:p.status.source.commit, revision, project, roadmaps, epics };
}

export function replacePauses(p, state, input) {
  const current = pauses(p,state);
  demand(input.repo === current.repo && input.base === current.base, 'Repository or integration changed');
  demand(input.revision === current.revision, 'Pauses changed. Regenerate the dashboard.');
  demand(typeof input.project === 'boolean', 'Expected project pause flag');
  const valid = (list, test) => Array.isArray(list) && list.length === new Set(list).size &&
    list.every(id => typeof id === 'string' && test(id));
  demand(valid(input.roadmaps, id => p.status.roadmaps.some(r => r.id === id)), 'Unknown or duplicate roadmap');
  demand(valid(input.epics, id => p.byId.has(id)), 'Unknown or duplicate epic');
  state.pauses = { revision:current.revision+1, project:input.project, roadmaps:input.roadmaps, epics:input.epics };
  return pauses(p,state);
}
