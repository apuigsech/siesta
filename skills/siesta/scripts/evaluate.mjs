import { demand, strings } from './checks.mjs';

// Scenario ids are public. The independent session keeps inputs and expected results private.
export function evaluationErrors(e, proof) {
  if (!e.scenarios.length) return [];
  const result = proof.evaluation;
  if (!result || !strings([result.session, proof.workerSession, result.target]) ||
      result.session === proof.workerSession || result.head !== proof.head || !Array.isArray(result.results)) {
    return ['Independent evaluation required for this head'];
  }
  return e.scenarios.filter(id => {
    const rows = result.results.filter(row => row.id === id);
    return rows.length !== 1 || rows[0].passed !== true || !strings([rows[0].evidence, rows[0].observed]);
  }).map(id => 'Unverified scenario: ' + id);
}

export function assess(p, proof) {
  const e = p.byId.get(proof.epic);
  demand(e && e.scenarios.length && /^[a-f0-9]{40,64}$/.test(proof.head), 'Expected epic with scenarios and full head SHA');
  return { epic: e.id, head: proof.head, errors: evaluationErrors(e, proof) };
}

export function horizons(p) {
  return p.status.roadmaps.map(r => {
    let n = 0;
    return { roadmap:r.id, phases:r.phases.map(phase => {
      const horizon = phase.status === 'completed' ? 'closed' : ['current','next'][n++] ?? 'later';
      const items = p.epics.filter(e => e.roadmap === r.id && e.phase === phase.slug && e.status !== 'cancelled');
      return { phase:phase.slug, horizon, refine:items.filter(e => e.detail === 'sketch').map(e => e.id),
        criteria:phase.criteria };
    }) };
  });
}
