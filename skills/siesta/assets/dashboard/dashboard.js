'use strict';

const paths = {
  home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tree:'M9 3h6v5H9z M2 16h6v5H2z M16 16h6v5h-6z M12 8v4 M5 16v-4h14v4',
  inbox:'M2 12l4-8h12l4 8v7a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z M2 12h6l2 3h4l2-3h6',
  pr:'M5 8v8 M8 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M8 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M19 16V9a4 4 0 0 0-4-4h-3 M15 2l-3 3 3 3',
  activity:'M2 12h5l3-9 4 18 3-9h5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v5m0-9v.4',
  arrow:'m9 6 6 6-6 6',
  right:'M4 12h16m-6-6 6 6-6 6',
  branch:'M6 3v12 M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M18 9a9 9 0 0 1-9 9',
  reset:'M3 11a9 9 0 1 1 2 7 M3 5v6h6',
  pause:'M6 5h4v14H6z M14 5h4v14h-4z',
  play:'M6 4v16l13-8z',
  monitor:'M3 4h18v13H3z M12 17v4M8 21h8',
  person:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2 M19 6v6m-3-3h6',
  check:'m5 12 4 4L19 6',
  target:'M21 12a9 9 0 1 1-9-9 M16 12a4 4 0 1 1-4-4 M12 12l9-10 M18 2v4h4',
  merge:'M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M6 8v8M6 8c0 3 4 5 9 5h6 M9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M17 9l4 4-4 4',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
  close:'M6 6l12 12M6 18 18 6',
  link:'M15 3h6v6m-1-5L10 14M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  flag:'M5 21V4c6-4 8 4 15 0v10c-7 4-9-4-15 0',
  alert:'M10 4 2 18q-1 2 2 2h16q3 0 2-2L14 4q-2-3-4 0 M12 9v4m0 3v.4',
  key:'M21 5H3v14h18zM6 8l4 4-4 4m7-1h4',
  box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10',
  spark:'M10 3c0 6 4 9 8 9-5 0-8 4-8 9 0-6-4-9-8-9 5 0 8-4 8-9 M19 2v6m-3-3h6',
  up:'M12 20V4m-6 6 6-6 6 6',
  down:'M12 4v16m-6-6 6 6 6-6',
  wallet:'M21 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h16V7 M21 12h-6v4h6',
  left:'M20 12H4m6-6-6 6 6 6',
  book:'M12 6C8 3 4 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-2-1-6-2-10 1v14',
};

const $ = selector => document.querySelector(selector);
const data = JSON.parse($('#data').textContent);
const { roads, epics, decisions, days, plan, observed, queue, source } = data;
const es = data.language==='es' || (data.language==='auto' && navigator.language.startsWith('es'));
document.documentElement.lang = es ? 'es' : 'en';
document.title += ' · ' + data.repo;
const t = (en,spanish) => es ? spanish : en;
const time = value => new Date(value).toLocaleString(es?'es-ES':'en-GB',{dateStyle:'medium',timeStyle:'short'});
const usd = value => new Intl.NumberFormat(es?'es-ES':'en-US',{style:'currency',currency:'USD'}).format(value);
const fraction = (n,total) => total ? Math.round(n*100/total)+'%' : '—';
const epic = id => epics.find(e=>e.id===id);
const road = id => roads.find(r=>r.id===id);
const own = r => epics.filter(e=>e.roadmap===r.id);
const jobs = epics.filter(e=>e.next);
const completed = epics.filter(e=>e.status==='completed').length;
const activity = days.flatMap(day=>day.events);
const peak = Math.max(1,...days.map(day=>day.events.length));
const blocked = e => e.blocked || ['human','paused'].includes(e.stage) ||
  decisions.some(q=>!q.reference && q.direct.includes(e.id));
const warnings = [...new Set([...plan.errors,...data.warnings])];
const { github } = data;
const summary = { home:'Visibility & Control', tree:t('Sessions','Sesiones'), inbox:t('Decisions','Decisiones'),
  pr:t('Merge queue','Cola de merges'), activity:t('Activity and costs','Actividad y costes') };
const navigation = { ...summary, home:t('Overview','Vista general'), activity:t('Activity','Actividad') };
const mobile = { ...navigation, home:t('Home','Inicio'), pr:'Merges' };
const drawer = $('#drawer');
const urgency = key => ({ now:t('Now','Ahora'), soon:t('Soon','Pronto'), later:t('Later','Después'),
  info:t('FYI','Informativo') })[key];

let pauses, order, drafts, later, view='home', filter='all', date='', historyStack=[], timer;
function reset() {
  pauses = structuredClone(data.pauses);
  order = queue?.entries.slice() ?? [];
  drafts = new Map();
  later = new Set();
}
reset();
const hasPause = e => pauses.project || pauses.roadmaps.includes(e.roadmap) || pauses.epics.includes(e.id);
const changed = () => JSON.stringify(pauses)!==JSON.stringify(data.pauses);
const reordered = () => order.some((row,i)=>row!==queue.entries[i]);
const waiting = () => decisions.filter(q=>!drafts.has(q) && !later.has(q));
const observedExtra = (observed ?? []).filter(pr=>!order.some(row=>row.pr===pr.url));
const pulls = () => [...order,...observedExtra];
const openCount = observed?.length ?? order.length;

// Escape every interpolation, including repository text and attribute values.
// Only markup built with this tagged template is trusted.
class Fragment { constructor(value) { this.value = value; } }
function escapeText(value) {
  if (value instanceof Fragment) return value.value;
  if (Array.isArray(value)) return value.map(escapeText).join('');
  return String(value ?? '').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
}
function html(strings,...values) {
  return new Fragment(strings.reduce((s,part,i)=>s+part+escapeText(values[i]),''));
}
function put(selector,content) { $(selector).innerHTML = content.value; }
const icon = (i,cls='') => html`<svg aria-hidden="true" class="i ${cls}" viewBox="0 0 24 24"><path d="${paths[i]}"/></svg>`;
const logo = html`<svg width="31" height="31" viewBox="0 0 36 36" aria-hidden="true">
  <path d="M16 3a15.6 15.6 0 1 0 16 21A14.3 14.3 0 0 1 16 3" fill="currentColor"/>
  <path d="M25 5q0 6-6 6 6 0 6 6 0-6 6-6-6 0-6-6M32 1q0 3-3 3 3 0 3 3 0-3 3-3-3 0-3-3" fill="currentColor"/></svg>`;
const arrow = icon('arrow','arrow');
const tag = (text,cls='') => html`<span class="tag ${cls}">${text}</span>`;
const num = n => html`<span class="count">${n}</span>`;
const btn = (a,text,i,cls='') => html`<button class="btn ${cls}" data-a="${a}">${i?icon(i):''}${text}</button>`;
const jump = (a,text) => html`<button class="textbtn" data-a="${a}">${text}${icon('right')}</button>`;
const control = (a,i,title) => html`<button class="ico flat" data-a="${a}" title="${title}" aria-label="${title}">${icon(i)}</button>`;
const head = (title,n,action) => html`<div class="head"><h2>${title} ${n==null?'':num(n)}</h2>${action}</div>`;
const empty = text => html`<div class="pad helptext">${text}</div>`;
const note = (text,warn=false) => html`<div class="notice ${warn?'':'info'}">${icon(warn?'alert':'info')}<div>${text}</div></div>`;
const dot = (cls='') => html`<i class="dot ${cls}"></i>`;
const roadAction = r=>'road:'+roads.indexOf(r);
const epicAction = e=>'epic:'+epics.indexOf(e);
const qAction = q=>'decision:'+decisions.indexOf(q);
const held = r=>pauses.project || pauses.roadmaps.includes(r.id);
const glyph = r=>html`<span class="glyph ${['violet','blue','green'][roads.indexOf(r)%3]}">
  ${icon(['monitor','person','branch'][roads.indexOf(r)%3])}</span>`;
function link(url,label) {
  if (!/^https:\/\/[^/@\s]+\//i.test(url)) return '';
  return html`<a class="simplelink" href="${url}" target="_blank" rel="noopener noreferrer">${label}${icon('link')}</a>`;
}
const file = path => github ? link(github+'blob/'+source.commit+'/'+path.split('/').map(encodeURIComponent).join('/'),path) : path;
function pauseButton(scope,index=0,small=false) {
  const on = scope==='project' ? pauses.project : pauses[scope].includes((scope==='epics'?epics:roads)[index].id);
  const a = 'toggle:'+scope+':'+index;
  const title = on?t('Resume','Reanudar'):t('Pause','Pausar');
  const i = on?'play':'pause';
  const label = { project:t('project','proyecto'),roadmaps:'roadmap',epics:t('epic','épica') }[scope];
  if (small) return control(a,i,title+' '+label);
  return btn(a,html`${title} <span class="${scope==='project'?'desktop':''}">${label}</span>`,i,'primary');
}
function signal(e) {
  if (hasPause(e) || e.stale) return 'sleep';
  if (blocked(e) || e.waitsFor.length || e.operations.length) return 'wait';
  return e.activity?.state==='running' || e.lastHeartbeat ? '' : 'sleep';
}
function sidebar() {
  const counts = { inbox:waiting().length, pr:openCount };
  const nav = bottom=>Object.keys(navigation).map(key=>html`
    <button class="${bottom?'':'navitem'} ${view===key?'active':''}" data-a="go:${key}">
      ${icon(key)}${(bottom?mobile:navigation)[key]}
      ${!bottom && key in counts?html`<span class="navnum ${key==='inbox'?'warm':''}">${counts[key]}</span>`:''}
    </button>`);
  put('#side',html`<div class="brand">${logo} Siesta <span class="version">Local</span></div>
    <nav>${nav(false)}</nav>
    <div class="sideTree"><div class="up">${t('Coordination','Coordinación')}</div>
    <button class="node leadNode" data-a="go:tree">${icon('spark')}<b>${data.lead?'Project Lead':t('Project','Proyecto')}</b>
      <span class="grow"></span>${dot(pauses.project?'sleep':'')}</button>
    <div class="treebranch">${roads.filter(r=>r.manager || r.status!=='completed' || jobs.some(e=>e.roadmap===r.id)).map(r=>html`
      <div><button class="node" data-a="${roadAction(r)}" title="${r.title}">
        ${icon('tree')}<b class="clip">${r.manager?'PM · ':''}${r.title}</b><span class="grow"></span>
        ${dot(held(r)||!r.manager?'sleep':r.manager.status==='live'?'':'wait')}</button>
      <div class="treebranch">${jobs.filter(e=>e.roadmap===r.id).map(e=>html`
        <button class="node child" data-a="${epicAction(e)}" title="${e.title}">
          ${dot(signal(e))}<span class="clip">${e.title}</span></button>`)}</div></div>`)}
    </div></div>
    <div class="sidefoot"><button class="navitem" data-a="sources">${icon('info')}
      <span><b>${t('Data and checks','Datos y avisos')}</b><small>${source.commit.slice(0,8)}</small></span>
      <span class="grow"></span>${arrow}</button></div>`);
  put('#bottom',html`${nav(true)}`);
  put('#bar',html`<div class="row"><span class="mobile logo">${logo}</span>
    <span class="repo clip" title="${data.repo}">${data.repo}</span><span class="tag branch">${icon('branch')}<span class="clip">${source.ref}</span></span></div>
    <div class="row">${changed()||drafts.size||reordered()?btn('export',t('Export','Exportar'),'box','primary'):''}
      <button class="row sm muted desktop" data-a="sources">${icon('clock')}${time(data.generatedAt)}</button>
      <button class="tag ${warnings.length?'amber':'green'}" data-a="sources">${icon('info')}${warnings.length || t('Snapshot','Captura')}</button>
      ${control('reset','reset',t('Reset drafts','Restablecer borradores'))}</div>`);
}

function status(e) {
  if (e.status==='completed') return tag(t('Done','Hecha'),'green');
  if (hasPause(e)) return tag(t('Paused','En pausa'),'amber');
  if (blocked(e)) return tag(t('Blocked','Bloqueada'),'amber');
  if (e.next) return tag(e.active?t('Active','Activa'):t('Reserved','Reservada'),'blue');
  return tag(e.status==='proposed'?t('Proposed','Propuesta'):t('Planned','Planificada'));
}
function progress(r) {
  const groups = ['done','run','wait','off'];
  const state = e=>e.status==='completed'?'done':blocked(e)?'wait':e.next?'run':'off';
  return html`<div class="progress">${groups.map(cls=>{
    const rows = own(r).filter(e=>state(e)===cls);
    if (r.total>48) return rows.length?html`<span class="${cls}" style="flex:${rows.length}"></span>`:'';
    return rows.map(e=>html`<span class="${cls}" title="${e.title}"></span>`);
  })}</div>`;
}
function roadLine(r) {
  const active = jobs.filter(e=>e.roadmap===r.id).length;
  const stopped = own(r).filter(e=>e.status!=='completed' && blocked(e)).length;
  return html`<button class="road" data-a="${roadAction(r)}">${glyph(r)}
    <div class="grow"><div class="row between"><h3>${r.title}</h3><span class="pct">${fraction(r.completed,r.total)}</span></div>
      ${progress(r)}<div class="row between"><small>${r.completed} / ${r.total} ${t('deliveries','entregas')}</small>
      <small class="${stopped||held(r)?'warning':''}">${held(r)?t('Paused','En pausa'):
        active+' '+t('assigned',active===1?'asignada':'asignadas')+(stopped?' · '+stopped+' '+t('blocked','bloq.'):'')}</small></div></div>${arrow}</button>`;
}
function qLine(q) {
  return html`<button class="qrow" data-a="${qAction(q)}"><span class="grow">
    <span class="meta wrap"><span class="mono">${q.id}</span>
    ${q.reference?t('Reference','Referencia'):urgency(q.urgency)} · ${q.direct.length} ${t('direct',q.direct.length===1?'directa':'directas')} · ${q.affected.length} total</span>
    <b class="clamp">${q.title}</b></span>${arrow}</button>`;
}
function taskList(items) {
  if (!items.length) return empty(t('No matching work','Sin entregas en esta vista'));
  return html`<div class="box">${items.map(e=>html`<button class="item" data-a="${epicAction(e)}">${dot(signal(e))}
    <span class="grow"><b>${e.title}</b><small class="clip">${road(e.roadmap)?.title ?? e.roadmap} · ${e.phase}</small></span>
    ${status(e)}${arrow}</button>`)}</div>`;
}
const byId = ids=>taskList(ids.map(epic).filter(Boolean));
const pathList = ids => ids.map((id,i)=>html`<button class="pathstep" data-a="${epicAction(epic(id))}">
  <span class="step">${i+1}</span><span class="grow clip">${epic(id).title}</span>${status(epic(id))}</button>`);
function kpis() {
  const card = (a,i,title,n,small,visual)=>html`<button class="stat box" data-a="${a}">
    <div class="statTitle">${icon(i)}${title}</div><div class="value">${n}</div><small>${small}</small>
    <div class="statVisual">${visual}</div></button>`;
  const { open,blocked } = plan.used, limit = plan.limits.open;
  const slots = Math.min(12, Math.max(open,limit ?? 0));
  const pct = fraction(completed,epics.length);
  return html`<div class="kpis">
    ${card('progress','target',t('Overall progress','Avance global'),pct,completed+' / '+epics.length+' '+t('deliveries','entregas'),
      html`<div class="ring" style="--p:${epics.length?pct:'0%'}">${icon('check')}</div>`)}
    ${card('go:tree','tree',t('Open work','En curso'),html`${open}<small class="limit"> / ${limit??'∞'}</small>`,
      blocked+' '+t('blocked',blocked===1?'bloqueada':'bloqueadas'),html`<div class="slots">${Array.from({length:slots},(_,i)=>
        html`<span class="${i>=open?'off':i>=open-blocked?'wait':''}"></span>`)}</div>`)}
    ${card('go:pr','pr',observed?t('Open PRs','PR abiertas'):t('Merge queue','Cola de merges'),openCount,
      observed?observed.filter(p=>p.isDraft).length+' '+t('drafts','en borrador'):data.lead?t('Lead entries','Entradas del Lead'):t('Lead disabled','Lead desactivado'),
      html`<div class="prGraph">${icon('branch')}</div>`)}
    ${card('go:activity','merge',observed?t('Merged PRs','PR integradas'):'Commits',activity.length,
      t('7 days · UTC','7 días · UTC'),html`<div class="bars">${days.map(d=>
        html`<span style="height:${Math.max(3,100*d.events.length/peak)}%" title="${d.date} · ${d.events.length}"></span>`)}</div>`)}
  </div>`;
}
const noPulls = () => empty(t('No entries. Import a PR list with --prs or publish a Lead queue.',
  'Sin entradas. Importa una lista con --prs o publica una cola del Lead.'));
const pathSummary = () => plan.length===null?t('Dependency cycle','Ciclo de dependencias'):
  plan.length+' '+(plan.unit==='minutes'?'min':t('deliveries','entregas'))+' · '+t('includes proposals','incluye propuestas');
function home() {
  const qs = waiting();
  const top = roads.filter(r=>r.status!=='completed');
  const visible = (top.length?top:roads).slice(0,4);
  const attention = epics.find(e=>e.status!=='completed' && blocked(e));
  const all = t('View all','Ver todo');
  return html`${kpis()}<div class="homeGrid">
    <section class="box panel">
      ${head('Roadmaps',roads.length,jump('progress',all))}
      ${visible.length?visible.map(roadLine):empty(t('No roadmaps yet','Aún no hay roadmaps'))}
      <div class="row foot legend wrap">
        ${[['#16a587',t('Done','Hecha')],['#709cf2',t('Active','Activa')],['#edb261',t('Blocked','Bloqueada')],['#e3eaec',t('Pending','Pendiente')]]
          .map(([c,label])=>html`<span class="row"><i style="background:${c}"></i>${label}</span>`)}
        ${attention?html`<span class="jumpBlock">${jump(epicAction(attention),t('Inspect blocker','Ver bloqueo'))}</span>`:''}
      </div>
    </section>
    <section class="box panel">${head(summary.inbox,qs.length,jump('go:inbox',all))}
      ${qs.length?qs.slice(0,3).map(qLine):empty(t('Nothing pending','Nada pendiente'))}
      <div class="foot">${jump(qs.length?qAction(qs[0]):'go:inbox',qs.length?t('Review next','Revisar siguiente'):summary.inbox)}</div>
    </section>
    <section class="box panel">${head(order.length?summary.pr:observed?t('Open PRs','PR abiertas'):summary.pr,pulls().length,jump('go:pr',all))}
      ${pulls().length?pulls().slice(0,4).map(p=>prLine(p)):noPulls()}
      <div class="foot">${order.length?t('Lead queue first','Primero la cola del Lead'):t('Only imported PRs appear here','Aquí se muestran las PR importadas')}</div>
    </section>
    <section class="box panel">${head(t('Critical path','Ruta crítica'),null,jump('path',t('Explore','Explorar')))}
      <div class="path"><div class="muted">${pathSummary()}</div>
        <div class="sp">${pathList(plan.criticalPath.slice(0,4))}</div></div>
      <div class="foot">${jump('next',t('What can start next?','¿Qué puede empezar?'))}</div>
    </section>
  </div>`;
}
function sessions() {
  const cross = epics.filter(e=>e.status!=='completed' && e.dependsOn.some(id=>epic(id) &&
    epic(id).roadmap!==e.roadmap && epic(id).status!=='completed'));
  return html`<div class="list">
    ${note(t('An assignment is not proof of a running process. Open it for activity, heartbeats and recovery steps.',
      'Una asignación puede no tener un proceso activo. Ábrela para consultar señales de actividad y recuperación.'))}
    <section class="box session"><div class="row between">
      <h2>${data.lead?'Project Lead':data.name}</h2>${jump('next',t('Next batch','Siguiente lote'))}</div>
      <div class="sp row wrap">${Object.entries(plan.used).map(([k,n],i)=>tag(
        [t('Open','Abiertas'),t('Running','En curso'),t('Review','Revisión'),t('Blocked','Bloqueadas')][i]
          +' '+n+' / '+(plan.limits[k]??'∞')))}</div>
      ${data.orphaned.length?note(t('Check PM ownership','Revisa los PM')+' · '+data.orphaned.join(', '),true):''}
    </section>
    ${roads.map((r,i)=>html`<section class="box session">
      <div class="head"><div class="row">${glyph(r)}<div><h3>${r.title}</h3>
        <small>${r.manager?'PM · '+r.manager.session+' · '+r.manager.status:data.lead?t('No registered PM','Sin PM registrado'):r.status}</small></div></div>
        <div class="row">${pauseButton('roadmaps',i,true)}${control(roadAction(r),'arrow',r.title)}</div></div>
      ${taskList(jobs.filter(e=>e.roadmap===r.id))}
      <div class="sp row between">${jump(roadAction(r),t('View roadmap','Ver roadmap'))}
        ${held(r)?tag(t('Paused','En pausa'),'amber'):tag(r.next ?? fraction(r.completed,r.total))}</div>
    </section>`)}
    ${cross.length?html`<section class="box">${head(t('Cross-roadmap dependencies','Dependencias entre roadmaps'))}${taskList(cross)}</section>`:''}
    ${data.pending.length?html`<section class="box">${head(t('Verify operations','Verificar operaciones'))}
      ${data.pending.map(o=>html`<div class="item">${o.epic} · ${o.kind} · ${time(o.at)}</div>`)}</section>`:''}
  </div>`;
}
function tabs(key,selected,choices) {
  return html`<div class="filters">${Object.entries(choices).map(([value,label])=>
    html`<button class="chip ${selected===value?'selected':''}" data-a="${key}:${value}">${label}</button>`)}</div>`;
}
function inbox() {
  const groups = { all:decisions, open:waiting(), later:[...later], drafts:[...drafts.keys()] };
  return html`<div class="list">
    ${tabs('filter',filter,{all:t('All','Todas'),open:t('Pending','Pendientes'),later:t('Later','Después'),drafts:t('Drafts','Borradores')})}
    ${note(t('Only checkpoint items accept replies. References show dependencies in the integration records.',
      'Solo el checkpoint admite respuestas. Las referencias muestran dependencias declaradas en integración.'))}
    ${groups[filter].length?groups[filter].map(q=>html`<button class="box pad clickable" data-a="${qAction(q)}">
      <div class="row wrap">${tag(q.id,'amber')}

      ${tag(q.reference?t('Reference','Referencia'):urgency(q.urgency))}
      ${drafts.has(q)?tag(t('Draft','Borrador'),'green'):later.has(q)?tag(t('Later','Después')):''}</div>
      <h2 class="sp">${q.title}</h2><div class="sp row between">
        <small>${q.direct.length} ${t('direct',q.direct.length===1?'directa':'directas')} · ${q.affected.length} total</small>${arrow}</div></button>`):
      empty(t('No items here','Sin entradas'))}
    ${drafts.size?btn('export',t('Review replies','Revisar respuestas'),'box','primary'):''}
  </div>`;
}

const prName = row => row.title ?? epic(row.epic)?.title ?? row.epic;
const prLabel = row => row.number?'#'+row.number:row.pr.match(/\/pull\/([0-9]+)/)?.[1]?.replace(/^/,'#') ?? row.head.slice(0,8);
const waits = row => queueWaits(order.slice(0,order.indexOf(row)),row);
function overlaps(row) {
  // Imported paths are informational only, never merged into the verified queue.
  const paths = new Set(row.files);
  return (row.epic?order:observed).filter(p=>p!==row).flatMap(p=>{
    const files = p.files.filter(f=>paths.has(f));
    return files.length?[{label:prLabel(p),files}]:[];
  });
}
function prLine(row,full=false) {
  const pos = order.indexOf(row);
  const label = row.epic ? (queue.stale?tag(t('Stale','Obsoleta'),'amber'):
    waits(row).length?tag(t('Waiting','En espera'),'amber'):tag(t('In turn','En turno'),'green')) :
    row.isDraft?tag(t('Draft','Borrador')):overlaps(row).length?tag(t('Overlap','Solape'),'violet'):tag(t('Imported','Importada'),'blue');
  const controls = pos>=0 && !queue.stale && order.length>1;
  return html`<div class="row prRow">
    <button class="pull" data-a="pull:${pulls().indexOf(row)}">${icon('pr','picon')}
      <div class="grow"><div class="prline"><span class="mono muted">${prLabel(row)}</span><b class="${full?'':'clip'}">${prName(row)}</b></div>
      <span class="tiny muted">${row.files.length} ${t(row.files.length===1?'file':'files',row.files.length===1?'archivo':'archivos')}</span></div>${label}${arrow}</button>
    ${full && controls?html`<div class="sort">
      ${pos?control('up:'+pos,'up',t('Move up','Subir')+' '+prLabel(row)):''}
      ${pos<order.length-1?control('down:'+pos,'down',t('Move down','Bajar')+' '+prLabel(row)):''}</div>`:''}</div>`;
}
function mergeView() {
  return html`<div class="list">
    ${queue?.base && queue.stale?note(t('Integration moved. Publish a fresh queue before editing.',
      'La integración ha cambiado. Publica una cola actualizada antes de editar.'),true):''}
    ${order.length?html`<section class="box">${head('Project Lead',order.length,tag('rev '+queue.revision))}
      ${order.map(p=>prLine(p,true))}
      <div class="foot">${t('The turn reflects ordering only. Check the current head, approvals and CI separately.',
        'El turno indica el orden. Verifica por separado la revisión actual, las aprobaciones y la CI.')}</div></section>
    `:''}
    ${reordered()?btn('export',t('Review queue proposal','Revisar propuesta de cola'),'box','primary'):''}
    ${observedExtra.length?html`<section class="box">${head(t('Imported outside the queue','Importadas fuera de la cola'),observedExtra.length)}
      ${observedExtra.map(p=>prLine(p,true))}
      <div class="foot">${t('File overlap is a coordination hint, not a conflict verdict. The import cannot authorize merges.',
        'Compartir archivos sugiere coordinar el trabajo. Solo Git puede confirmar un conflicto. La importación no autoriza merges.')}</div></section>`:''}
    ${!pulls().length?noPulls():''}
    ${!data.lead?note(t('Enable Project Lead to publish and reorder the verified queue.',
      'Activa Project Lead para publicar y reordenar la cola verificada.')):''}
  </div>`;
}
function pullDetail(p) {
  const overlap = overlaps(p);
  return html`<h2>${prLabel(p)} · ${prName(p)}</h2>
    <div class="action">${link(p.pr??p.url,t('Open PR','Abrir PR'))}
      ${epic(p.epic)?jump(epicAction(epic(p.epic)),t('View epic','Ver épica')):''}</div>
    ${p.epic?html`<p><code>${p.head}</code></p><h3>${t('Waits for','Espera a')}</h3>
      ${waits(p).length?byId(waits(p)):t('No earlier dependency','Sin dependencia previa')}
      ${p.shared.length?html`<h3>${t('Shared paths','Rutas compartidas')}</h3><p>${p.shared.join(', ')}</p>`:''}`:''}
    <h3>${t('Files in common','Archivos en común')}</h3>
    ${overlap.length?overlap.map(o=>html`<div class="asideblock sp"><b>${o.label}</b>
      ${o.files.map(f=>html`<p><code>${f}</code></p>`)}</div>`):
      t('No exact match in this list','Sin coincidencias exactas en esta lista')}
    <details class="sp"><summary>${p.files.length} ${t(p.files.length===1?'file':'files',p.files.length===1?'archivo':'archivos')}</summary>
      ${p.files.map(f=>html`<p><code>${f}</code></p>`)}</details>`;
}
function activityView() {
  const rows = date?days.find(d=>d.date===date).events:activity;
  return html`<div class="list"><div class="grid2">
    <section class="box pad"><h2>${observed?t('Merged PRs','PR integradas'):t('First-parent commits','Commits de la línea principal')}</h2>
      <div class="chart">${days.map(day=>html`<button class="column ${day.date===date?'selected':''}"
        title="${day.date}" data-a="day:${day.date}"><b>${day.events.length}</b>
        <i style="height:${Math.max(1,day.events.length*68/peak)}%"></i>${day.date.slice(-2)}</button>`)}</div>
      <small>${days[0].date} – ${days.at(-1).date} UTC · ${t('Last day partial','Último día parcial')}</small>
    </section>
    <section class="box pad"><h2>${t('Recorded costs','Costes registrados')}</h2>
      ${roads.map(({title,cost})=>html`<div class="item between">
        <div class="grow">${title}<small>${cost.unknownCosts?' · '+cost.unknownCosts+' '+t('unknown','sin importe'):''}
        ${cost.attention!=null?' · '+cost.attention+' min '+t('attention','de atención'):''}</small></div>
        <b>${cost.events>cost.unknownCosts?usd(cost.knownUsd):'—'}</b></div>`)}
      <small>${t('Only measured USD. A dash means no measurements.', 'Solo USD medidos. Un guion indica que faltan mediciones.')}</small></section>
    </div><section class="box">${head(date||summary.activity,rows.length,date?jump('day:',t('Clear filter','Quitar filtro')):'')}
      ${rows.map(row=>html`<div class="event">${icon('merge')}<b>${row.url?link(row.url,row.label):row.label}</b>
        <span class="grow clamp">${row.title}</span><small>${new Date(row.at).toISOString().slice(5,16).replace('T',' ')}</small></div>`)}
    </section></div>`;
}
function render() {
  sidebar();
  const views = {home,tree:sessions,inbox,pr:mergeView,activity:activityView};
  put('#app',html`<div class="row between title"><div><h1>${summary[view]}</h1>
    <p>${roads.length} roadmaps · ${t('Snapshot','Captura')} <span class="mono">${source.commit.slice(0,8)}</span></p></div>
    ${['tree','home'].includes(view)?pauseButton('project'):''}</div>
    ${changed()||drafts.size||reordered()?html`<div class="alert">${note(html`${t('Draft only. Review and apply from the CLI.',
      'Borrador local. Revisa y aplica desde la CLI.')} ${jump('export',t('Review changes','Revisar cambios'))}`,true)}</div>`:''}
    ${!changed() && (pauses.project||pauses.roadmaps.length||pauses.epics.length)?html`<div class="alert">${note(jump('export',t('Inspect active pauses','Ver pausas activas')),true)}</div>`:''}
    ${plan.errors.length?html`<div class="alert">${note(jump('sources',t('Planning stopped · ','Planificación detenida · ')+plan.errors.length+t(' issues',' incidencias')),true)}</div>`:''}
    ${views[view]()}
    <div class="pagefoot row between"><span>${data.repo} · ${source.ref} · ${time(data.generatedAt)}</span>
    ${jump('sources',t('Sources and checks','Datos y avisos'))}</div>`);
}

function roadDetail(r,show) {
  const list = own(r);
  const items = list.filter(e=>show==='all'||(show==='assigned'?e.next:show==='blocked'?blocked(e):e.status===show));
  return html`<div class="row">${glyph(r)}<h2>${r.title}</h2></div>
    <p>${r.completed} / ${r.total} · ${r.status}</p><div class="sp">${progress(r)}</div>
    <p>${file(r.path)}</p>
    ${r.manager?html`<p>PM · ${r.manager.session} · ${r.manager.status} · ${time(r.manager.at)}</p>`:''}
    <div class="action">${pauseButton('roadmaps',roads.indexOf(r))}${jump('go:tree',summary.tree)}</div>
    <p>${pauses.project?t('A project pause also applies.','También hay una pausa de proyecto.'):
      t('A roadmap pause covers all its assignments.','La pausa del roadmap afecta a todas sus asignaciones.')}</p>
    <h3>${t('Work','Entregas')}</h3>
    ${tabs('roadFilter',show,{all:t('All','Todas'),assigned:t('Assigned','Asignadas'),blocked:t('Blocked','Bloqueadas'),
      planned:t('Planned','Planificadas'),proposed:t('Proposed','Propuestas'),completed:t('Done','Hechas')})}
    <div class="sp">${taskList(items)}</div>`;
}
const checks = value => value ? value.done+'/'+value.total : '—';
function epicDetail(e) {
  const r = road(e.roadmap);
  const reasons = plan.held.find(h=>h.id===e.id)?.reasons ?? [];
  const qs = decisions.filter(q=>q.direct.includes(e.id));
  const children = epics.filter(other=>other.dependsOn.includes(e.id));
  return html`<div class="row wrap">${status(e)}${tag(e.kind)}${tag(e.phase)}</div>
    <h2 class="sp">${e.title}</h2><p>${file(e.path)}</p>
    <p>${t('Criteria','Criterios')} ${checks(e.criteria)} · ${t('Tasks','Tareas')} ${checks(e.tasks)} · ${e.readFrom}</p>
    ${r?jump(roadAction(r),r.title):''}
    ${e.profile?html`<p>${t('Profile','Perfil')} · ${e.profile}</p>`:''}
    ${e.reason?html`<div class="sp">${note([e.since,e.reason].filter(Boolean).join(' · '),true)}</div>`:''}
    ${e.next?html`<h3>${t('Assignment','Asignación')}</h3>
      <div class="asideblock">${e.session??t('No session id','Sin identificador de sesión')}
        <p>${[e.branch,e.stage,e.next].filter(Boolean).join(' · ')}</p>
        <p>${e.activity?e.activity.state+' · '+time(e.activity.at):t('No activity signal','Sin señal de actividad')}</p>
        ${e.lastHeartbeat?html`<p>Heartbeat · ${time(e.lastHeartbeat)}</p>`:''}
        ${e.stale?note(t('Verify the session before reconnecting.','Comprueba la sesión antes de reconectar.'),true):''}
      </div>`:''}
    ${e.status!=='completed'||pauses.epics.includes(e.id)?html`<div class="action">${pauseButton('epics',epics.indexOf(e))}</div>
      ${pauses.project||pauses.roadmaps.includes(e.roadmap)?html`<p>${t('A parent pause also applies.','También se aplica una pausa superior.')}</p>`:''}`:''}
    ${[...new Set([...reasons,...(e.budget?.reasons??[])])].map(reason=>html`<p>${reason}</p>`)}
    ${e.delivery.map((url,i)=>html`<p>${link(url,t('Delivery ','Entrega ')+(i+1))}</p>`)}
    ${qs.length?html`<h3>${summary.inbox}</h3><div class="box">${qs.map(qLine)}</div>`:''}
    ${e.dependsOn.length?html`<h3>${t('Depends on','Depende de')}</h3>${byId(e.dependsOn)}
      ${e.dependsOn.filter(id=>!epic(id)).map(id=>html`<p>${id} · ${t('Unavailable','No disponible')}</p>`)}`:''}
    ${children.length?html`<h3>${t('Dependents','Dependientes')}</h3>${taskList(children)}`:''}`;
}
function decisionDetail(q) {
  const i = decisions.indexOf(q);
  const indirect = q.affected.filter(id=>!q.direct.includes(id));
  return html`${tag(q.id,'amber')} <h2 class="sp">${q.title}</h2>
    ${q.reference?html`<p>${t('Tracked dependency. Resolve it in the project decision log.',
      'Dependencia registrada. Resuélvela en el registro de decisiones del proyecto.')}</p>`:
      html`<p class="preserve">${q.detail}</p><p>${urgency(q.urgency)} ${q.due?time(q.due):''}</p>
        ${q.recommend?note(q.recommend):''}
        ${q.delayMinutes!=null?html`<p>${t('Delay if you wait','Retraso si esperas')} ${q.horizon} min · +${q.delayMinutes} min</p>`:''}
        <label class="field sp">${t('Draft reply','Borrador de respuesta')}
          <textarea id="answer" maxlength="2000" rows="4">${drafts.get(q)??''}</textarea></label>
        <div class="action">${btn('save:'+i,t('Save draft','Guardar borrador'),'check','primary')}
          ${drafts.has(q)?btn('discard:'+i,t('Delete draft','Eliminar borrador')):''}</div>`}
    ${!drafts.has(q)?html`<div class="action">${btn('later:'+i,later.has(q)?t('Return to pending','Volver a pendientes'):t('Later','Para después'),'clock')}</div>`:''}
    <h3>${t('Direct impact','Impacto directo')} · ${q.direct.length}</h3>${byId(q.direct)}
    ${indirect.length?html`<h3>${t('Indirect impact','Impacto indirecto')} · ${indirect.length}</h3>${byId(indirect)}`:''}`;
}

function outputs() {
  const result = [];
  if (changed()) result.push({key:'pauses',value:pauses,command:'siesta pauses pauses.json --apply'});
  if (drafts.size) result.push({key:'answers',command:'siesta answers answers.json',
    value:{ digest:data.digest, answers:[...drafts].map(([q,answer])=>({id:q.id,answer})) }});
  if (reordered()) result.push({key:'queue',command:'siesta queue queue.json',
    value:{ base:queue.base, revision:queue.revision, entries:order.map(({epic,pr,head})=>({epic,pr,head})) }});
  return result;
}
function review() {
  return html`<h2>${t('Review changes','Revisar cambios')}</h2>
    <p>${t('Download each proposal, inspect it and run its command in this checkout. Regenerate the dashboard afterwards.',
      'Descarga cada propuesta, revísala y ejecuta su comando en esta copia del repositorio. Después, vuelve a generar el panel.')}</p>
    <div class="sp">${note(t('Pauses prevent new actions. They do not stop running processes. Answers still need human verification. No command here merges a PR.',
      'Pausar bloquea acciones nuevas. Los procesos en curso continúan. Las respuestas requieren verificación humana. Estos comandos no integran PR.'))}</div>
    <h3>${changed()?t('Proposed pauses','Pausas propuestas'):t('Current pauses','Pausas actuales')}</h3>
    ${pauses.project?html`<p>${tag(t('Project','Proyecto'),'amber')} ${jump('toggle:project:0',t('Resume','Reanudar'))}</p>`:''}
    ${pauses.roadmaps.map(id=>html`<p>${road(id)?.title??id} ${jump('remove:roadmaps:'+pauses.roadmaps.indexOf(id),t('Resume','Reanudar'))}</p>`)}
    ${pauses.epics.map(id=>html`<p>${epic(id)?.title??id} ${jump('remove:epics:'+pauses.epics.indexOf(id),t('Resume','Reanudar'))}</p>`)}
    ${!pauses.project&&!pauses.epics.length&&!pauses.roadmaps.length?t('None','Ninguna'):''}
    ${outputs().map(({key,value,command})=>html`<section class="asideblock sp">
      <details><summary>${key}.json</summary><pre>${JSON.stringify(value,null,2)}</pre></details>
      <p><code>${command}</code></p><div class="action">${btn('download:'+key,t('Download ','Descargar ')+key+'.json','down','primary')}</div>
    </section>`)}`;
}
function download(key) {
  const output = outputs().find(x=>x.key===key);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(output.value,null,2)+'\n'],{type:'application/json'}));
  a.download = key+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function sources() {
  return html`<h2>${data.name}</h2><p>${data.repo} · ${source.ref} · ${time(data.generatedAt)}</p>
    <p>${github?link(github+'commit/'+source.commit,source.commit.slice(0,12)):source.commit}</p>
    <p>${t('Private snapshot from local Git and coordinator records. Refresh the integration ref and regenerate the HTML for current data. Browser edits disappear on reload.',
      'Captura privada del Git local y los registros del coordinador. Actualiza la referencia de integración y genera el HTML de nuevo para ver cambios. Recargar descarta los borradores.')}</p>
    <p>${observed?t('PR counts cover imported records only. File lists may be incomplete.',
      'Los recuentos de PR cubren solo los datos importados. La lista de archivos puede ser parcial.'):
      t('No PR import. Activity uses the first-parent history of the integration branch.',
      'Sin importar PR. La actividad sigue el primer padre de la rama de integración.')}</p>
    ${jump('export',t('Review controls','Revisar controles'))}
    <h3>${t('Planning errors','Errores de planificación')} · ${plan.errors.length}</h3>
    ${plan.errors.map(w=>html`<p>${w}</p>`)}
    <h3>${t('Warnings','Avisos')} · ${data.warnings.length}</h3>
    ${data.warnings.map(w=>html`<p>${w}</p>`)}`;
}
const screens = {
  road:(i,filter)=>roadDetail(roads[i],filter||'all'),
  epic:i=>epicDetail(epics[i]), decision:i=>decisionDetail(decisions[i]), pull:i=>pullDetail(pulls()[i]),
  sources, export:review,
  progress:()=>html`<h2>${completed} / ${epics.length} · ${fraction(completed,epics.length)}</h2>
    <p>${t('All epics and spikes on integration, excluding cancellations.',
      'Todas las épicas y estudios técnicos de integración, excluidas las cancelaciones.')}</p>
    <div class="box sp">${roads.map(roadLine)}</div>
    ${epics.some(e=>!road(e.roadmap))?taskList(epics.filter(e=>!road(e.roadmap))):''}`,
  next:()=>html`<h2>${t('Next batch','Siguiente lote')}</h2>
    <p>${t('Planner snapshot. Recheck before claiming work.','Plan en el momento de la captura. Revisa antes de reservar trabajo.')}</p>
    ${plan.errors.length?jump('sources',t('Check errors','Ver errores')):''}
    <h3>${t('Candidates','Candidatas')}</h3>${byId(plan.candidates)}
    <h3>${t('Held','En espera')}</h3>${byId(plan.held.map(h=>h.id))}`,
  path:()=>html`<h2>${t('Critical path','Ruta crítica')}</h2><p>${pathSummary()}</p>
    <p>${t('One longest remaining dependency chain. Capacity and waiting time can extend it.',
      'Una de las cadenas de dependencias pendientes más largas. La capacidad y las esperas pueden alargar el plazo.')}</p>
    <div class="sp">${pathList(plan.criticalPath)}</div>`,
  reset:()=>html`<h2>${t('Discard local changes?','¿Descartar cambios locales?')}</h2>
    <p>${t('Restore the original snapshot, including its pauses.','Recupera la captura original, incluidas sus pausas.')}</p>
    <div class="action">${btn('confirm',t('Discard','Descartar'),'reset','primary')}

    ${btn('close',t('Cancel','Cancelar'))}</div>`,
};
function show(action) {
  if (action) historyStack.push(action);
  const [key,index,extra] = historyStack.at(-1).split(':');
  put('#drawer',html`<div class="drawerhead">
    ${historyStack.length>1?control('back','left',t('Back','Volver')):''}
    <div id="detail" class="grow up">Siesta · ${data.repo}</div>
    ${control('close','close',t('Close','Cerrar'))}</div>
    <div class="drawerbody">${screens[key](index,extra)}</div>`);
  if (!drawer.open) drawer.showModal();
  else drawer.querySelector('button').focus({preventScroll:true});
  drawer.scrollTop=0;
}
function closePanel() { historyStack=[]; drawer.close(); }
function update() {
  render();
  if (drawer.open) show();
}
function notify(text) {
  const slot = $('#toast');
  clearTimeout(timer);
  slot.textContent = text;
  slot.hidden = false;
  timer = setTimeout(()=>slot.hidden=true,2800);
}
function toggle(scope,index) {
  if (scope==='project') pauses.project=!pauses.project;
  else {
    const id = (scope==='epics'?epics:roads)[index].id;
    const ids = pauses[scope];
    if (ids.includes(id)) ids.splice(ids.indexOf(id),1);
    else ids.push(id);
  }
  update();
  if (!drawer.open) notify(t('Draft updated','Borrador actualizado'));
}
document.addEventListener('click',event=>{
  const action = event.target.closest('[data-a]')?.dataset.a;
  if (!action) return;
  const [key,arg,index] = action.split(':');
  switch (key) {
    case 'go': closePanel(); view=arg; filter='all'; render(); window.scrollTo(0,0); break;
    case 'close': closePanel(); break;
    case 'back': historyStack.pop(); show(); break;
    case 'toggle': toggle(arg,index); break;
    case 'remove': pauses[arg].splice(Number(index),1); update(); break;
    case 'filter': filter=arg; render(); break;
    case 'day': date=date===arg?'':arg; render(); break;
    case 'roadFilter': {
      const current = historyStack.pop();
      historyStack.push('road:'+current.split(':')[1]+':'+arg);
      show(); break;
    }
    case 'save': {
      const field = $('#answer');
      if (!field.value.trim()) {
        field.setCustomValidity(t('Enter a reply','Escribe una respuesta'));
        field.reportValidity();
        field.oninput=()=>field.setCustomValidity('');
        break;
      }
      later.delete(decisions[arg]);
      drafts.set(decisions[arg],field.value.trim());
      closePanel(); render(); notify(t('Draft saved locally','Borrador guardado en esta vista')); break;
    }
    case 'discard': drafts.delete(decisions[arg]); closePanel(); render(); break;
    case 'later': {
      const q = decisions[arg];
      if (later.has(q)) later.delete(q); else later.add(q);
      closePanel(); render(); break;
    }
    case 'up': case 'down': {
      const i = Number(arg), next = i+(key==='up'?-1:1);
      if (queue && !queue.stale && order[i] && order[next]) {
        [order[i],order[next]]=[order[next],order[i]];
        render();
      }
      break;
    }
    case 'confirm': closePanel(); reset(); filter='all'; date=''; render(); break;
    case 'download': download(arg); break;
    default: show(action);
  }
});
drawer.addEventListener('cancel',()=>historyStack=[]);
drawer.addEventListener('click',event=>{
  if (event.target===drawer && event.clientX<drawer.getBoundingClientRect().left) closePanel();
});
render();
