import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { prioritize,summary } from './attention.mjs';
import { demand } from './checks.mjs';
import { parseCheckpoint } from '../../siesta-status/scripts/read-status.mjs';

export function snapshot(p,horizon) {
  const { checkpoint, project, repo, source, language } = p.status;
  demand(checkpoint.available, 'No open checkpoint');
  const content = readFileSync(checkpoint.path, 'utf8');
  const items = prioritize(p,parseCheckpoint(content),horizon);
  demand(items.length > 0, 'No questions or hypotheses');
  demand(items.every(item => item.detail.length < 8000), 'Move long details into a linked note');
  const digest = createHash('sha256').update(JSON.stringify([repo,source.commit,content])).digest('hex').slice(0,20);
  return { project, repo, commit:source.commit, language, digest, items };
}

export function answers(s, input) {
  demand(input.digest === s.digest, 'Checkpoint changed. Read the current questions again.');
  demand(Array.isArray(input.answers) && input.answers.length, 'Empty answer set');
  const seen = new Set();
  for (const { id, answer } of input.answers) {
    demand(s.items.some(item => item.id === id) && !seen.has(id), 'Unknown or repeated question ' + id);
    demand(typeof answer === 'string' && answer.trim() && answer.length <= 2000, 'Empty or long answer');
    seen.add(id);
  }
  return { digest:s.digest, answers:input.answers, pendingHumanVerification: true };
}

export function page(s) {
  const template = readFileSync(new URL('../assets/checkpoint.html',import.meta.url),'utf8');
  const items=s.items.map(i=>({...i,labels:[summary(i,false),summary(i,true)]}));
  return template.replace('CHECKPOINT_JSON', () => JSON.stringify({...s,items}).replaceAll('<','\\u003c'));
}
