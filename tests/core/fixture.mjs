import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { git as exec } from '../../skills/siesta/scripts/project.mjs';
import { run } from '../../skills/siesta/scripts/siesta.mjs';

export function fixture(t, options = '') {
  const base = mkdtempSync(join(tmpdir(), 'siesta-project-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const root = join(base, 'repo');
  mkdirSync(root);
  const git = (...args) => exec(root, ...args);
  const put = (path, data) => {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
    return file;
  };
  const save = () => {
    git('add', '.');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'sample');
    return git('rev-parse', 'HEAD');
  };
  git('init','-qb','main');
  put('.siesta/config.yaml','version: 1\ngit: { integration_branch: main }\npaths: { notes: ' + base +
    '/notes }\nautonomy:\n  never: [delete]\n  waits_for_human: [security, merge-without-panel]\n  standing_approvals: []\n' + options);
  put('.siesta/roadmaps/r.md','---\nid: r\nstatus: active\n---\n## Phase — One\n**Slug:** one\n**Status:** accepted\n- [ ] Works\n');
  const epic = (id, status='planned', more='', checked=false) =>
    put('.siesta/epics/' + id + '/spec.md', '---\nid: ' + id + '\nroadmap: r\nphase: one\nstatus: ' + status + '\n' +
      more + '\n---\n## Acceptance criteria\n- [' + (checked ? 'x' : ' ') + '] Works\n');
  const cli = (...args) => run(root, args);
  return { base, root, put, save, git, epic, cli };
}

export function delivery(t, config = '', spec = '') {
  const f = fixture(t, config);
  f.epic('cart','planned',spec);
  const base = f.save();
  f.git('switch','-qc','feat/cart');
  const pr = 'https://github.com/acme/shop/pull/42';
  f.epic('cart','completed',spec + '\n' + 'delivery: { urls: [' + pr + '] }',true);
  const head = f.save();
  f.git('switch','-q','main');
  const proof = { pr, base, head, reviewed:head, validated:head, epic:'cart', independent:true, actions:[],
    closed:true, clean:true, hostPassed:true, openFindings:0, checks:[], criteriaVerified:true,
    approvals:[{ action:'merge', head, pr, source:'Q-3', said:'yes' }] };
  const gate = diff => f.cli('verify-merge',f.put('proof.json',JSON.stringify({ ...proof, ...diff })));
  return { ...f, proof, gate };
}
