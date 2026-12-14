import { demand, strings } from './checks.mjs';
import { graph } from './planning.mjs';

const marker = /^\s*<!--\s*siesta\s+(.+?)\s*-->\s*$/gm;
const fields = ['blocks','questions','due','reversible','recommend','roadmaps'];
const tiers = ['now','soon','later','info'];

function describe(p,item) {
  const matches = [...item.detail.matchAll(marker)];
  const invalid = 'Invalid checkpoint metadata for '+item.id;
  demand(matches.length<=1 && matches.length===(item.detail.match(/<!--\s*siesta\b/g) ?? []).length,invalid);
  let data = {};
  if (matches.length) {
    try { data = JSON.parse(matches[0][1]); } catch { throw new Error(invalid); }
    demand(data && typeof data==='object' && !Array.isArray(data) &&
      Object.keys(data).every(key=>fields.includes(key)),invalid);
  }
  const {blocks=[],questions=[],due=null,reversible=null,recommend=null}=data;
  demand(strings(blocks) && blocks.every(id=>p.byId.has(id)) && strings(questions) &&
    questions.every(id=>/^OQ-\d+$/.test(id)), invalid);
  demand(due===null || (typeof due==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(due)
    && Number.isFinite(Date.parse(due)) && new Date(due).toISOString().replace('.000Z','Z')===due),invalid);
  demand(reversible===null || typeof reversible==='boolean',invalid);
  demand(recommend===null || (strings([recommend]) && recommend.length<=200),invalid);
  const roadmaps = data.roadmaps === undefined ? [] : data.roadmaps;
  demand(strings(roadmaps) && roadmaps.every(id => p.status.roadmaps.some(r => r.id === id)),invalid);
  const info = item.id.startsWith('H-');
  demand(!info || !(blocks.length || questions.length || due),invalid);
  const direct = info ? [] : p.epics.filter(e=>!['completed','cancelled'].includes(e.status) &&
    (blocks.includes(e.id) || e.waitsFor.some(id=>questions.includes(id)) ||
      (e.stage?.key==='human' && e.stage.detail?.match(/\bQ-\d+\b/g)?.includes(item.id)))).map(e=>e.id);
  return {...item, roadmaps, detail:item.detail.replace(marker,'\n').trim(), direct, info, due, reversible, recommend};
}

export function holds(p) {
  const result = new Map();
  for (const item of p.status.checkpoint.questions) {
    for (const id of describe(p,item).direct) {
      if (!result.has(id)) result.set(id,[]);
      result.get(id).push(item.id);
    }
  }
  return result;
}

export function prioritize(p,items,horizon=p.config.checkpoints.horizon_minutes,now=Date.now()) {
  demand(Number.isSafeInteger(horizon) && horizon>0,'Expected positive horizon in minutes');
  const g = graph(p.epics);
  const timed = g.unit==='minutes' && !g.cyclic;
  const rows = items.map(item=>{
    const row = describe(p,item);
    const affected = new Set(row.direct);
    let path = 0;
    for (const id of row.direct) {
      const node = g.nodes.get(id);
      for (const child of node.downstream) affected.add(child);
      path = Math.max(path,node.path);
    }
    const slack = timed && path ? g.length-path : null;
    const dueIn = row.due ? Math.floor((Date.parse(row.due)-now)/60000) : null;
    const bounds = [slack,dueIn].filter(n=>n!==null);
    const needInMinutes = bounds.length ? Math.min(...bounds) : null;
    const delayMinutes = slack===null ? null : Math.max(0,horizon-slack);
    const urgency = row.info ? 'info'
      : (needInMinutes!==null && needInMinutes<=0) || (!timed && row.direct.length && path===g.length) ? 'now'
      : (needInMinutes!==null && needInMinutes<=horizon) || (!timed && row.direct.length) ? 'soon' : 'later';
    const roadmaps = [...new Set([...row.roadmaps,...Array.from(affected,id=>p.byId.get(id).roadmap)])];
    return { ...row, roadmaps, urgency, affected:[...affected], needInMinutes, delayMinutes, horizon };
  });
  return rows.sort((a,b)=>tiers.indexOf(a.urgency)-tiers.indexOf(b.urgency)
    || (a.needInMinutes ?? Infinity)-(b.needInMinutes ?? Infinity)
    || b.affected.length-a.affected.length || Number(a.reversible===true)-Number(b.reversible===true));
}

export function summary(row,es) {
  const label = (en,spanish)=>es ? spanish : en;
  const names = es ? ['Ahora','Pronto','Después','Informativo'] : ['Now','Soon','Later','FYI'];
  const parts = [names[tiers.indexOf(row.urgency)]];
  if (row.roadmaps?.length) parts.push(row.roadmaps.join(', '));
  if (row.affected.length) parts.push(row.affected.length+label(' affected',' afectadas'));
  if (row.delayMinutes!==null) parts.push(label('Delay','Retraso')+' +'+row.delayMinutes+' min'+
    label(' if you wait ',' si esperas ')+row.horizon+' min');
  if (row.needInMinutes>0) parts.push(label('Needed in ','Responder en ')+row.needInMinutes+' min');
  if (row.due) parts.push(row.due);
  if (row.reversible!==null) parts.push(row.reversible ? 'Reversible' : 'Irreversible');
  if (row.recommend) parts.push(label('Suggested ','Sugerencia ')+row.recommend);
  return parts.join(' · ');
}
