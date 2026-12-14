import { readFileSync } from 'node:fs';
import { demand, git, loadState, project } from './project.mjs';
import { workspace } from './workspace.mjs';
import { resume } from './resume.mjs';
import { costs } from './metrics.mjs';
import { snapshot } from './checkpoint.mjs';
import { pauses } from './pauses.mjs';
import { graph } from './planning.mjs';
import { queueWaits } from './lead.mjs';

const asset = name => readFileSync(new URL('../assets/dashboard/' + name, import.meta.url), 'utf8');
const open = e => !['cancelled','completed'].includes(e.status);

function githubRoot(p) {
  let remote;
  try { remote = git(p.status.root,'config','--get','remote.origin.url'); }
  catch { return null; }
  return /^(?:https:\/\/github\.com\/|(?:ssh:\/\/)?git@github\.com[:/])[\w.-]+\/[\w.-]+$/i.test(remote)
    ? 'https://github.com/'+p.status.repo+'/' : null;
}

// Tracked questions show dependencies but do not accept private checkpoint answers.
function references(p) {
  const links = new Map();
  for (const e of p.epics.filter(open)) {
    for (const id of e.waitsFor) {
      if (!links.has(id)) links.set(id, new Set());
      links.get(id).add(e.id);
    }
  }
  if (!links.size) return [];
  let text = '';
  const path = p.config.paths.open_questions;
  if (typeof path === 'string' && !path.includes('..') && !path.startsWith('/')) {
    try { text = git(p.status.root, 'show', p.status.source.commit + ':' + path); }
    catch { /* An id still gives a useful dependency when the document is missing. */ }
  }
  const titles = new Map();
  for (const line of text.split('\n')) {
    const match = /^#+\s+(\S+)\s+[—–:-]\s*(.+)/.exec(line) ??
      /^\|\s*([^| ]+)\s*\|\s*([^|]+)/.exec(line);
    if (match) titles.set(match[1],match[2].trim().split(/(?<=\?)\s/)[0].slice(0,320));
  }
  const { nodes, cyclic } = graph(p.epics);
  return [...links].map(([id, ids]) => {
    const direct = [...ids];
    const affected = new Set(direct);
    if (!cyclic) for (const parent of direct) {
      for (const child of nodes.get(parent).downstream) affected.add(child);
    }
    return { id, title:titles.get(id) || id, direct, affected:[...affected], reference:true };
  }).sort((a,b) => b.direct.length-a.direct.length || b.affected.length-a.affected.length);
}

const day = at => new Date(at).toISOString().slice(0,10);
function history(p, imported) {
  const now = Date.parse(p.status.generatedAt);
  const days = Array.from({length:7}, (_,i) => day(now-(6-i)*86400000));
  const events = [];
  if (imported) {
    for (const pr of imported) {
      if (pr.mergedAt && days.includes(day(pr.mergedAt))) {
        events.push({ at:pr.mergedAt, label:'#'+pr.number, title:pr.title, url:pr.url });
      }
    }
  } else {
    const log = git(p.status.root, 'log', '--first-parent', '--since='+days[0]+'T00:00:00Z',
      '--format=%ct%x09%h%x09%s', p.status.source.commit, '--');
    for (const line of log.split('\n').filter(Boolean)) {
      const [stamp,label,...subject] = line.split('\t');
      const at = new Date(Number(stamp)*1000).toISOString();
      if (days.includes(day(at))) events.push({at,label,title:subject.join(' ')});
    }
  }
  events.sort((a,b) => Date.parse(b.at)-Date.parse(a.at));
  return days.map(date => ({ date, events:events.filter(e => day(e.at) === date) }));
}

// Optional gh pr list --json input. Host observations cannot add to the Lead queue.
function pullRequests(p, file) {
  if (!file) return null;
  const rows = JSON.parse(readFileSync(file === '-' ? 0 : file,'utf8'));
  demand(Array.isArray(rows),'Expected a JSON array from gh pr list');
  const seen = new Set();
  const result = [];
  const base = p.config.git.integration_branch || p.status.source.ref.replace(/^origin\//,'');
  for (const row of rows) {
    const { number, title, state, url, baseRefName, mergedAt, isDraft, files } = row ?? {};
    demand(Number.isSafeInteger(number) && number > 0 && typeof title === 'string' &&
      ['OPEN','MERGED','CLOSED'].includes(state) && typeof baseRefName === 'string' &&
      url === 'https://github.com/'+p.status.repo+'/pull/'+number, 'Invalid or foreign pull request');
    demand(!seen.has(number),'Duplicate pull request');
    seen.add(number);
    if (baseRefName !== base || state === 'CLOSED') continue;
    if (state === 'MERGED') {
      demand(typeof mergedAt === 'string' && Number.isFinite(Date.parse(mergedAt)), 'Expected mergedAt');
      result.push({ number, title, url, mergedAt });
    } else {
      demand(typeof isDraft === 'boolean' && Array.isArray(files) &&
        files.every(f => typeof f?.path === 'string' && f.path), 'Expected isDraft and files');
      result.push({ number, title, url, isDraft, files:files.map(f=>f.path) });
    }
  }
  return result;
}

export function dashboardData(p, state, { language, prs, external } = {}) {
  const { repo, project:name, source, generatedAt, warnings, checkpoint, roadmaps } = p.status;
  const { lead, jobs, plan, pending, reservations } = resume(p,state,external);
  const questions = checkpoint.questions.length || checkpoint.hypotheses.length ? snapshot(p) : null;
  const imported = pullRequests(p,prs);
  const spend = costs(p,state);
  // Build an allowlist. Do not copy config, local paths, proofs, command lines,
  // full journal events, reviewer identities or unfiltered PM log text into HTML.
  const epics = p.epics.filter(e=>e.status !== 'cancelled').map(e => {
    const { id,title,kind,status,roadmap,phase,active,dependsOn,waitsFor,criteria,tasks,
      stage,activity,session,branch,delivery,path,readFrom,estimateMinutes } = e;
    const job = jobs.find(j=>j.id===id);
    return { id,title,kind,status,roadmap,phase,active,dependsOn,waitsFor,criteria,tasks,
      stage:stage?.key,activity,session,branch,path,readFrom,estimateMinutes,
      delivery:delivery.filter(url=>/^https:\/\/[^/@\s]+\//i.test(url)),
      profile:e.profile, since:e.blocked?.since, reason:e.blocked?.reason,
      blocked:Boolean(e.blocked || e.status==='blocked'), next:job?.next,
      lastHeartbeat:job?.lastHeartbeat, reservedAt:job?.reservedAt, budget:job?.budget,
      stale:reservations.stale.includes(id),
      operations:pending.filter(o=>o.epic===id).map(o=>({kind:o.kind,at:o.at})) };
  });
  const queue = lead?.queue ?? null;
  const roads = roadmaps.map(({ id,title,status,path,total,completed }) => {
    const report = lead?.roadmaps.find(r=>r.id===id);
    const pm = report?.pm;
    const { knownUsd,unknownCosts,totals } = spend.find(s=>s.roadmap===id);
    return { id,title,status,path,total,completed,next:report?.next,
      manager:pm && { session:pm.session, status:pm.status, at:pm.heartbeat ?? pm.started },
      cost:{ knownUsd, unknownCosts, attention:totals.attentionMinutes,
        events:state.events.filter(row=>p.byId.get(row.epic)?.roadmap===id).length } };
  });
  return { repo,name,source,generatedAt,github:githubRoot(p),language:language ?? p.status.language,
    lead:Boolean(lead), roads,epics,plan,queue,pauses:pauses(p,state),
    digest:questions?.digest, decisions:[...(questions?.items ?? []), ...references(p)],
    warnings, pending:pending.map(({epic,kind,at})=>({epic,kind,at})),
    orphaned:lead?.orphaned.map(pm=>pm.roadmap) ?? [],
    observed:imported?.filter(row=>!row.mergedAt) ?? null, days:history(p,imported) };
}

export function dashboard(root, args) {
  const flags = new Map();
  for (let i=0; i<args.length; i+=2) {
    const key = args[i], value = args[i+1];
    demand(['--lang','--prs','--workspace'].includes(key) && value && !value.startsWith('--') && !flags.has(key),
      'Expected dashboard [--lang en|es] [--prs FILE] [--workspace FILE]');
    flags.set(key,value);
  }
  const language = flags.get('--lang');
  demand(!language || ['en','es'].includes(language),'Expected --lang en or es');
  const p = project(root);
  const world = flags.has('--workspace') ? workspace(flags.get('--workspace'), p) : null;
  demand(!world?.errors.length,world?.errors.join(', '));
  const data = dashboardData(p,loadState(p.dir),{language,prs:flags.get('--prs'),external:world?.external});
  return renderDashboard(data);
}

export function renderDashboard(data) {
  const html = asset('index.html');
  const parts = {
    STYLE:asset('dashboard.css'),
    DATA:JSON.stringify(data).replaceAll('<','\\u003c'),
    SCRIPT:[queueWaits.toString(),asset('dashboard.js')].join('\n'),
  };
  return html.replace(/<!-- (STYLE|DATA|SCRIPT) -->/g, (_,key)=>parts[key]);
}
