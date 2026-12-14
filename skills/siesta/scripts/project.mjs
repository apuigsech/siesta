// The reader owns configuration layering and Git discovery. Never authorize from display text.
import { budgetErrors } from './metrics.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { recover, commitState } from './journal.mjs';
import { readProject } from '../../siesta-status/scripts/read-status.mjs';

import { demand, strings } from './checks.mjs';
export { demand, strings };
export const positive = n => Number.isSafeInteger(n) && n > 0;
export const git = (root, ...args) => execFileSync('git', ['-C', root, ...args], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000, maxBuffer: 32 << 20,
}).trimEnd();

export function project(root) {
  const p = readProject({ root });
  const dir = git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  p.dir = join(dir, 'siesta');
  p.byId = new Map(p.epics.map(e => [e.id, e]));
  return p;
}

export function currentConfig({ status }) {
  const tracked = git(status.root, 'show', status.source.commit + ':.siesta/config.yaml');
  return tracked === readFileSync(join(status.root, '.siesta/config.yaml'), 'utf8').trimEnd();
}

export function validate(p, { scope } = {}) {
  const { config: c, repository, status, epics, byId } = p;
  const errors = status.warnings.filter(w => /^(Unknown configuration|Ambiguous worker|Incomplete phase|Closed phase|Ignored profile key|Legacy blocked|Epic has no)/.test(w));
  const check = (ok, label) => { if (!ok) errors.push(label); };
  errors.push(...budgetErrors(c));
  check(currentConfig(p),
    'Repository configuration differs from integration. Run the coordinator from a clean, current checkout.');
  check(repository.version === 1, 'Expected version: 1 in repository configuration');
  check(['human','pm'].includes(c.git.merge.by), 'Invalid git.merge.by');
  check(['merge','squash','rebase'].includes(c.git.merge.method), 'Invalid git.merge.method');
  check(['always','disjoint-files'].includes(c.execution.parallel_when), 'Invalid execution.parallel_when');
  for (const key of ['max_running_workers','max_in_review','max_blocked','max_open_epics']) {
    check(c.execution[key] === null || positive(c.execution[key]), 'Invalid execution.' + key);
  }
  check(['critical-path','roadmap'].includes(c.execution.scheduling),'Invalid execution.scheduling');
  check(typeof c.lead?.enabled === 'boolean', 'Invalid lead.enabled');
  const paths = c.lead?.shared_paths;
  check(strings(paths) && paths.every(path => path.trim() === path &&
    !/[\\*?\[\]\x00-\x1f]/.test(path) && !path.split('/').some(part => ['', '.', '..'].includes(part))),
    'Expected repository-relative files or directories in lead.shared_paths');
  check(positive(c.checkpoints.horizon_minutes),'Invalid checkpoints.horizon_minutes');
  const a = c.autonomy;
  check(strings(a?.never) && strings(a?.waits_for_human), 'Invalid autonomy action lists');
  const grants = a?.standing_approvals;
  check(Array.isArray(grants) && grants.every(g => g && strings([g.id, g.allows, g.granted])) &&
    new Set(grants.map(g => g.id)).size === grants.length, 'Invalid or duplicate standing approval');
  function review(r, path, plan = false) {
    const n = r?.reviewers;
    check(positive(n) || (!plan && positive(n?.default) && Object.values(n).every(positive)), path + '.reviewers');
    check(positive(r?.max_rounds) && strings(r?.blocking) && strings(r?.perspectives) && r.perspectives.length, path);
    check([true,false,'code','off','all','blocking'].includes(r?.recheck), path + '.recheck');
    if (!plan) check(typeof r?.cross_model === 'boolean', path + '.cross_model');
    if (!plan) check([true,false,'off','blocking','all'].includes(r?.mutation_check), path + '.mutation_check');
  }
  check(strings(c.execution.before_pr) && typeof c.execution.mutation_check === 'boolean', 'Invalid execution checks');
  check(['command','human','harness'].includes(c.sessions?.launcher) &&
    (c.sessions.launcher !== 'command' || strings([c.sessions.command])), 'Invalid session launcher');
  review(c.review?.plan, 'review.plan', true);
  review(c.review?.pull_request, 'review.pull_request');
  const slugs = new Set();
  for (const r of status.roadmaps) {
    check(new Set(r.phases.map(a => a.slug)).size === r.phases.length, 'Duplicate phase in ' + r.id);
    check(['proposed','active','accepted','completed'].includes(r.status), 'Invalid roadmap status ' + r.id);
    for (const phase of r.phases) {
      if (phase.status === 'completed') check(phase.completed === phase.total, 'Incomplete closed phase ' + phase.slug);
    }
  }
  for (const e of epics) {
    if (e.status === 'cancelled') continue;
    check(status.roadmaps.find(r => r.id === e.roadmap)?.phases.some(x => x.slug === e.phase), 'Unknown phase for ' + e.id);
    if (e.status === 'completed') {
      check(!e.blocked && e.criteria?.total && e.criteria.done === e.criteria.total, 'Incomplete delivery ' + e.id);
      continue;
    }
    check(e.estimateMinutes == null || positive(e.estimateMinutes),'Invalid estimate_minutes for '+e.id);
    check(e.estimateUsd == null || (Number.isFinite(e.estimateUsd) && e.estimateUsd>=0),'Invalid estimate_usd for '+e.id);
    check(strings(e.scenarios) && new Set(e.scenarios).size === e.scenarios.length, 'Invalid scenarios for ' + e.id);
    check(e.detail === 'full' || (e.detail === 'sketch' && e.status === 'proposed'), 'Refine before accepting ' + e.id);
    check(!slugs.has(e.slug), 'Duplicate live slug ' + e.slug);
    slugs.add(e.slug);
    if (!scope || scope === e.id) check(!e.profileError, e.id + ': ' + e.profileError);
    check(strings(e.touches) && strings(e.external), 'Invalid resource list ' + e.id);
    for (const d of e.dependsOn) check(byId.has(d) && byId.get(d).status !== 'cancelled', e.id + ' requires unavailable ' + d);
    const config = p.configs.get(e.id);
    check(strings(config.execution.before_pr) && typeof config.execution.mutation_check === 'boolean', 'Invalid checks for ' + e.id);
    if (e.profile && (!scope || scope === e.id)) review(config.review.pull_request, 'profile ' + e.profile);
  }
  const seen = new Set(), path = new Set();
  function visit(id) {
    if (path.has(id)) { errors.push('Dependency cycle through ' + id); return; }
    if (seen.has(id)) return;
    path.add(id);
    for (const d of byId.get(id)?.dependsOn ?? []) visit(d);
    path.delete(id);
    seen.add(id);
  }
  for (const e of epics) if (!['completed','cancelled'].includes(e.status)) visit(e.id);
  return [...new Set(errors)];
}

export const loadState = dir => recover(dir).state;

export function transact(root, operation, action = 'update') {
  const dir = join(git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'siesta');
  return commitState(dir, action, state => operation(project(root), state), action === 'resume');
}
