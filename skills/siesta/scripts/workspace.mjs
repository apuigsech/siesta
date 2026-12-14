import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { demand, project, loadState, validate } from './project.mjs';
import { schedule } from './scheduler.mjs';

// Only an explicit operator-supplied manifest can give another repository a local path.
export function workspace(file, current) {
  const { repositories } = JSON.parse(readFileSync(file, 'utf8'));
  demand(repositories && Object.keys(repositories).length, 'Missing repositories');
  const projects = new Map(), nodes = new Map(), roots = new Set(), errors = [];
  for (const [alias, root] of Object.entries(repositories)) {
    demand(/^[a-z0-9][a-z0-9-]*$/.test(alias) && isAbsolute(root), 'Use a slug and absolute checkout path');
    const p = project(root);
    demand(!roots.has(p.dir), 'Repeated Git repository: ' + alias);
    roots.add(p.dir);
    projects.set(alias, p);
    for (const e of p.epics) nodes.set(alias + '/' + e.id, { alias, e });
    for (const error of validate(p)) errors.push(alias + ': ' + error);
  }
  if (current) {
    const member = [...projects.values()].find(p => p.status.root === current.status.root);
    demand(member && member.status.source.commit === current.status.source.commit, 'Checkout missing or moved during coordination');
  }
  const done = new Set(), visiting = new Set();
  function visit(key) {
    if (done.has(key)) return;
    if (visiting.has(key)) { errors.push('Workspace cycle at ' + key); return; }
    const node = nodes.get(key);
    if (!node) { errors.push('Unknown workspace dependency ' + key); return; }
    visiting.add(key);
    const { e, alias } = node;
    if (!['completed','cancelled'].includes(e.status)) {
      for (const id of e.dependsOn) visit(alias + '/' + id);
      for (const target of e.external) {
        if (nodes.get(target)?.e.status === 'cancelled') errors.push('Cancelled dependency ' + target);
        visit(target);
      }
    }
    visiting.delete(key);
    done.add(key);
  }
  for (const key of nodes.keys()) visit(key);
  const external = key => !errors.length && nodes.get(key)?.e.status === 'completed';
  const report = () => ({
    errors,
    repositories: [...projects].map(([alias,p]) => {
      const plan = schedule(p,loadState(p.dir),external);
      return { alias, repo:p.status.repo, source:p.status.source, ...plan, candidates:errors.length ? [] : plan.candidates };
    }),
  });
  return { errors, report, external };
}
