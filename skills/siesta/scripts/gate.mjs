import { pauseReason } from './pauses.mjs';
import { checkManager, queueErrors } from './lead.mjs';
import { holds } from './attention.mjs';
import { evaluationErrors } from './evaluate.mjs';
import { limits } from './metrics.mjs';
import { demand, git, strings, validate } from './project.mjs';
import { frontmatter } from '../../siesta-sync-github/scripts/sync-github.mjs';
import { countChecks, prose } from '../../siesta-status/scripts/read-status.mjs';

// Authorised scope must already be on integration. A delivery can mark a criterion checked.
function criteria(text) {
  return prose(text).split(/^## Acceptance criteria\s*$/im)[1]?.split(/^## /m)[0]
    ?.replace(/^(\s*[-+*] )\[[ xX]\]/gm,'$1[ ]').trim();
}

// This verifies a caller's fresh host snapshot. The host still enforces the actual merge.
export function verify(p, input, state, external = () => false, session) {
  const { status, config } = p;
  const { head, base, pr, actions, checks, approvals = [], grants = [] } = input;
  const errors = validate(p, { scope: input.epic });
  const check = (ok, reason) => { if (!ok) errors.push(reason); };
  demand(/^https:\/\/\S+$/.test(pr) && strings(actions), 'Expected PR URL and classified actions');
  demand(typeof head === 'string' && /^[a-f0-9]{40,64}$/.test(head), 'Expected full head SHA');
  check(base === status.source.commit, 'Integration advanced');
  check(input.reviewed === head && input.validated === head && input.closed === true, 'Review or validation is stale or open');
  check(input.clean === true && input.hostPassed === true, 'Host checks or mergeability');
  check(input.criteriaVerified === true, 'Unverified acceptance criteria');
  check(input.openFindings === 0, 'Unresolved findings');
  check(typeof input.independent === 'boolean', 'Missing independence verdict');
  check(git(status.root, 'rev-parse', '--verify', head + '^{commit}') === head, 'Unknown head');
  check(git(status.root, 'merge-base', status.source.commit, head) === status.source.commit, 'Head does not include integration');
  const files = git(status.root, 'diff', '--name-only', '-z', status.source.commit, head).split('\0').filter(Boolean);
  check(files.length > 0, 'Empty diff');
  const e = p.byId.get(input.epic);
  demand(e && !['completed','cancelled','proposed'].includes(e.status), 'An accepted epic or spike is required');
  if (config.lead.enabled) {
    checkManager(p,state,e.id,session);
    errors.push(...queueErrors(p,state,input));
  }
  const pause = pauseReason(state,e.roadmap,e.id);
  if (pause) errors.push(pause);
  const questions = holds(p).get(e.id);
  if (questions) errors.push('Open checkpoint '+questions.join(', '));
  const budget = limits(p, state, e);
  if (budget.stop) errors.push(...budget.reasons);
  errors.push(...evaluationErrors(e, input));
  check(e.detail === 'full', 'Refine the epic before delivery');
  check(e.external.every(external), 'Unresolved external dependency');
  check(e.dependsOn.every(id => p.byId.get(id)?.status === 'completed') && !e.waitsFor.length, 'Unresolved dependencies');
  check(status.roadmaps.find(r => r.id === e.roadmap)?.phases.some(x => x.slug === e.phase && x.status === 'accepted'), 'Phase not accepted');
  const text = git(status.root, 'show', head + ':' + e.path);
  const accepted = git(status.root, 'show', status.source.commit + ':' + e.path);
  const original = frontmatter(accepted);
  const meta = frontmatter(text);
  check(criteria(accepted) === criteria(text), 'Acceptance criteria changed. Approve a plan revision first.');
  for (const key of ['scenarios','external','depends_on','waits_for','touches']) {
    check(JSON.stringify(meta[key] ?? []) === JSON.stringify(original[key] ?? []), key + ' changed. Approve a plan revision first.');
  }
  for (const key of ['estimate_minutes','estimate_usd'])
    check((meta[key] ?? null)===(original[key] ?? null), 'Approve estimate changes on integration first: '+key);
  check((meta.detail ?? 'full') === 'full' && (meta.kind ?? 'epic') === e.kind, 'Work type changed');
  check((meta.profile ?? 'default') === (e.profile ?? 'default'), 'Approve a profile change on integration first');
  check(meta.id === e.id && meta.roadmap === e.roadmap && meta.phase === e.phase, 'Epic identity changed');
  check(!e.blocked && !meta.blocked && ['active','completed'].includes(meta.status), 'Blocked or invalid lifecycle');
  check(Array.isArray(meta.delivery?.urls) && meta.delivery.urls.includes(pr), 'Missing delivery link');
  if (meta.status === 'completed') {
    const criteria = countChecks(text.split(/^## Acceptance criteria\s*$/im)[1]?.split(/^## /m)[0]);
    check(criteria?.total && criteria.total === criteria.done, 'Incomplete criteria');
  }
  demand(Array.isArray(approvals) && strings(grants), 'Invalid approval evidence');
  const required = new Set(['merge', ...actions]);
  if (input.independent !== true) required.add('merge-without-panel');
  if (files.includes('.siesta/config.yaml') || files.some(f => f.startsWith('.siesta/profiles/'))) required.add('policy-change');
  if ((meta.profile || 'default') !== (e.profile || 'default')) required.add('scope-change');
  if (files.some(f => /(^|\/)(auth|iam|permissions|secrets|security)([./-]|$)/i.test(f))) required.add('security');
  const effective = required.has('security') ? config : p.configs.get(e.id);
  if (effective.review.pull_request.cross_model) {
    check(input.independent && strings([input.authorFamily]) && strings(input.reviewerFamilies) &&
      input.reviewerFamilies.some(family => family.trim().toLowerCase() !== input.authorFamily.trim().toLowerCase()),
      'Review from another model family required');
  }
  check(Array.isArray(checks) && checks.every(c => c.passed === true && c.head === head && c.base === base) &&
    effective.execution.before_pr.every(command => checks.some(c => c.command === command)), 'Missing or failed repository checks');
  const a = config.autonomy;
  check(['never','waits_for_human','standing_approvals'].every(k => Object.hasOwn(p.repository.autonomy ?? {}, k)),
    'Confirm repository autonomy through setup');
  for (const action of required) {
    if (a.never.includes(action)) { errors.push('Prohibited: ' + action); continue; }
    const explicit = action === 'policy-change' || (action === 'merge' && config.git.merge.by === 'human');
    if (!explicit && !a.waits_for_human.includes(action)) continue;
    if (!explicit && a.standing_approvals.some(g => g.allows === action && grants.includes(g.id))) continue;
    check(approvals.some(x => x.action === action && x.head === head && x.pr === pr && strings([x.source, x.said])),
      'Human approval required: ' + action);
  }
  return { ok: !errors.length, head, base, pr, required: [...required], errors };
}
