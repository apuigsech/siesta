// Longest remaining dependency paths, ignoring resource contention. Never mix minutes and counts.
export function graph(epics) {
  const live = epics.filter(e=>!['cancelled','completed'].includes(e.status));
  const measured = live.length > 0 && live.every(e=>Number.isSafeInteger(e.estimateMinutes) && e.estimateMinutes>0);
  const nodes = new Map(live.map(e=>[e.id,{
    id:e.id, weight:measured ? e.estimateMinutes : 1, children:[], parents:[],
    start:0, downstream:new Set(), path:0, next:null,
  }]));
  for (const e of live) {
    const node = nodes.get(e.id);
    for (const dependency of new Set(e.dependsOn)) {
      const parent = nodes.get(dependency);
      if (!parent) continue;
      parent.children.push(node);
      node.parents.push(parent);
    }
    node.remaining = node.parents.length;
  }
  const queue = [...nodes.values()].filter(n=>!n.remaining);
  let length = 0;
  for (const node of queue) {
    const finish = node.start+node.weight;
    length = Math.max(length,finish);
    for (const child of node.children) {
      child.start = Math.max(child.start,finish);
      if (--child.remaining === 0) queue.push(child);
    }
  }
  const cyclic = queue.length!==nodes.size;
  for (const node of queue.reverse()) {
    for (const child of node.children) {
      node.downstream.add(child.id);
      for (const id of child.downstream) node.downstream.add(id);
      if (child.path > node.path) {
        node.path = child.path;
        node.next = child;
      }
    }
    node.path += node.weight;
    node.slack = length-node.start-node.path;
  }
  const criticalPath = [];
  if (!cyclic) {
    let n = [...nodes.values()].find(x=>x.path===length);
    while (n) { criticalPath.push(n.id); n=n.next; }
  }
  return { nodes, cyclic, length:cyclic ? null : length, criticalPath, unit:measured ? 'minutes' : 'epics' };
}

// An estimate is the total planned spend. Only its unspent part is still committed.
export function forecast(p,state,active) {
  const spent = new Map(), committed = new Map();
  function add(map,id,cost) { map.set(id,(map.get(id) ?? 0)+cost); }
  for (const event of state.events) {
    if (event.usd == null) continue;
    add(spent,event.epic,event.usd);
    add(committed,p.byId.get(event.epic)?.roadmap,event.usd);
  }
  const remainder = e=>Math.max(0,(e.estimateUsd ?? 0)-(spent.get(e.id) ?? 0));
  const reserve = e=>add(committed,e.roadmap,remainder(e));
  active.forEach(reserve);
  const budget = p.config.budget;
  function check(e) {
    if (e.estimateUsd == null) return [];
    const warnings = [];
    if (budget.epic.max_cost_usd!=null && e.estimateUsd>budget.epic.max_cost_usd)
      warnings.push('estimated epic cost');
    if (budget.roadmap.max_cost_usd!=null &&
        (committed.get(e.roadmap) ?? 0)+remainder(e)>budget.roadmap.max_cost_usd+1e-9)
      warnings.push('estimated roadmap cost');
    return warnings;
  }
  return { check, reserve };
}
