import { demand, strings } from './checks.mjs';

const nonnegative = n => Number.isFinite(n) && n >= 0;
const channels = ['worker','review','pm','evaluator'];
const measures = ['attentionMinutes','autonomousMinutes','decisions','avoidableEscalations','escapedDefects','reworkMinutes','buildMinutes'];
const sum = (rows, key) => rows.reduce((v,r) => v + (r[key] ?? 0), 0);
const ratio = (a,b) => b > 0 ? a / b : null;

export function budgetErrors(config) {
  const b = config.budget;
  const errors = [];
  for (const [section,key] of [['roadmap','max_cost_usd'],['epic','max_cost_usd'],['epic','max_duration_hours'],['review','max_cost_ratio']]) {
    const value = b?.[section]?.[key];
    if (value !== null && (!nonnegative(value) || (section === 'review' && value > 1))) errors.push('Invalid budget.' + section + '.' + key);
  }
  if (!['checkpoint','warn'].includes(b?.on_exceeded)) errors.push('Invalid budget.on_exceeded');
  if (typeof config.review?.pull_request?.cross_model !== 'boolean') errors.push('Invalid review.pull_request.cross_model');
  return errors;
}

export function record(p, state, event) {
  demand(strings([event.id, event.epic]) && p.byId.has(event.epic), 'Expected unique event id and known epic');
  const existing = state.events.find(row => row.id === event.id);
  if (existing) {
    demand(JSON.stringify(existing) === JSON.stringify(event), 'Conflicting event id');
    return { duplicate: true, id: event.id };
  }
  demand(channels.includes(event.role), 'Unknown role');
  demand(Object.hasOwn(event,'usd') && (event.usd === null || nonnegative(event.usd)), 'Supply measured usd or null');
  for (const key of measures) if (Object.hasOwn(event,key)) {
    demand(nonnegative(event[key]) && (key.endsWith('Minutes') || Number.isSafeInteger(event[key])), 'Invalid ' + key);
  }
  if (event.role === 'review') demand(strings([event.reviewer]) && strings(event.findings) &&
    new Set(event.findings).size === event.findings.length, 'Supply reviewer and deduplicated finding ids');
  state.events.push(event);
  return { id: event.id, limits: limits(p, state, p.byId.get(event.epic)) };
}

export function reconcileCost(p, state, evidence) {
  const { id, usd, source } = evidence;
  const event = state.events.find(row => row.id === id);
  demand(event && nonnegative(usd) && strings([source]), 'Expected an event, measured cost and provider evidence');
  if (event.usd === usd && event.costSource === source) return { id, duplicate:true };
  demand(event.usd === null, 'A measured cost cannot be replaced');
  event.usd = usd;
  event.costSource = source;
  return { id, limits:limits(p,state,p.byId.get(event.epic)) };
}

export function limits(p, state, epic, now = Date.now()) {
  const b = p.config.budget;
  const roadmap = state.events.filter(row => p.byId.get(row.epic)?.roadmap === epic.roadmap);
  const own = roadmap.filter(row => row.epic === epic.id);
  const reasons = [];
  function cap(rows, max, label) {
    if (max == null) return;
    if (rows.some(e => e.usd === null)) reasons.push(label + ' unknown cost');
    if (sum(rows,'usd') >= max) reasons.push(label + ' cost');
  }
  cap(roadmap, b.roadmap.max_cost_usd, 'roadmap');
  cap(own, b.epic.max_cost_usd, 'epic');
  const at = state.claims.find(c => c.id === epic.id)?.at;
  if (b.epic.max_duration_hours != null && at && now-Date.parse(at) >= b.epic.max_duration_hours*3600000) reasons.push('epic duration');
  if (b.review.max_cost_ratio != null && own.some(e => e.role === 'review')) {
    if (own.some(e => e.usd === null)) reasons.push('review cost unknown');
    else if (ratio(sum(own.filter(e => e.role === 'review'),'usd'), sum(own,'usd')) > b.review.max_cost_ratio) reasons.push('review ratio');
  }
  return { reasons, stop: reasons.length > 0 && b.on_exceeded === 'checkpoint' };
}

export function costs(p, state) {
  return p.status.roadmaps.map(r => {
    const items = p.epics.filter(e => e.roadmap === r.id);
    const rows = state.events.filter(row => p.byId.get(row.epic)?.roadmap === r.id);
    const delivered = items.filter(e => e.status === 'completed');
    const spent = rows.filter(row => p.byId.get(row.epic).status === 'completed');
    const covered = delivered.filter(e => spent.some(row => row.epic === e.id)).length;
    const complete = covered === delivered.length && covered > 0;
    const measured = name => complete && delivered.every(e => spent.some(row => row.epic === e.id && name in row));
    const perEpic = name => measured(name) ? sum(spent,name)/covered : null;
    const reviews = rows.filter(row => row.role === 'review');
    const reviewers = [...new Set(reviews.map(row => row.reviewer))].map(reviewer => {
      const mine = reviews.filter(row => row.reviewer === reviewer);
      const keys = rs => new Set(rs.flatMap(row => row.findings.map(id => JSON.stringify([row.epic,id]))));
      const others = keys(reviews.filter(row => row.reviewer !== reviewer));
      const unique = [...keys(mine)].filter(k => !others.has(k)).length;
      return { reviewer, runs: mine.length, confirmed: keys(mine).size, unique,
        knownUsd: sum(mine,'usd'), usdPerUnique: mine.some(row => row.usd === null) ? null : ratio(sum(mine,'usd'),unique) };
    });
    return { roadmap:r.id, delivered:delivered.length, covered, knownUsd:sum(rows,'usd'),
      unknownCosts:rows.filter(row => row.usd === null).length, reviewers,
      totals:Object.fromEntries(measures.map(k => [k, rows.some(row => k in row) ? sum(rows,k) : null])),
      perDelivered:{ usd: complete && !spent.some(row => row.usd === null) ? sum(spent,'usd')/covered : null,
        attentionMinutes:perEpic('attentionMinutes'), decisions:perEpic('decisions'),
        escapedDefects:perEpic('escapedDefects'), avoidableEscalations:perEpic('avoidableEscalations') },
      deliveredPerAttentionHour: measured('attentionMinutes') ? ratio(60*covered,sum(spent,'attentionMinutes')) : null,
      reworkRatio: measured('reworkMinutes') && measured('buildMinutes') ? ratio(sum(spent,'reworkMinutes'),sum(spent,'buildMinutes')) : null,
      items:items.map(e => ({ id:e.id, knownUsd:sum(rows.filter(row => row.epic === e.id),'usd'), ...limits(p,state,e) })) };
  });
}
