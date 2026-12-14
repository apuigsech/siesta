// The immutable journal is authoritative. state.json is a replaceable snapshot for local readers.
import { createHash, randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import { join } from 'node:path';
import {
  closeSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync,
  readdirSync, renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { demand } from './checks.mjs';

const empty = () => ({ version:1, claims:[], counters:{}, events:[], operations:[] });
const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const read = path => JSON.parse(readFileSync(path,'utf8'));
function valid(state) {
  demand(state?.version === 1 && Array.isArray(state.claims) && Array.isArray(state.events) &&
    state.counters && Array.isArray(state.operations ?? []), 'Invalid Siesta state');
  state.operations ??= [];
  return state;
}
function sync(path) {
  const fd = openSync(path, 'r');
  try { fsyncSync(fd); } finally { closeSync(fd); }
}
function persist(dir, name, data, exclusive = false) {
  const tmp = join(dir,randomUUID()+'.tmp');
  const fd = openSync(tmp,'wx',0o600);
  try { writeFileSync(fd,JSON.stringify(data)+'\n'); fsyncSync(fd); }
  finally { closeSync(fd); }
  try {
    if (exclusive) linkSync(tmp, join(dir,name));
    else renameSync(tmp,join(dir,name));
    sync(dir);
  } finally { if (existsSync(tmp)) unlinkSync(tmp); }
}

// Only a known dead process on this host may be reclaimed. Never guess from elapsed time.
function reclaim(dir) {
  const guard = 'recovery.lock';
  persist(dir,guard,{ pid:process.pid, host:hostname() },true);
  try {
    const path = join(dir,'writer.lock');
    if (!existsSync(path)) return;
    const owner = read(path);
    demand(owner.host === hostname() && Number.isSafeInteger(owner.pid) && owner.pid > 0,
      'Unknown writer. Verify the owner manually.');
    try { process.kill(owner.pid,0); }
    catch (e) {
      if (e.code !== 'ESRCH') throw e;
      unlinkSync(path);
      return;
    }
    throw new Error('Coordinator writer is still running');
  } finally { unlinkSync(join(dir,guard)); }
}

function journal(dir) {
  const path = join(dir,'journal');
  const names = existsSync(path) ? readdirSync(path).filter(x=>x.endsWith('.json')).sort() : [];
  return { path,names };
}
const filename = seq => String(seq).padStart(12,'0')+'.json';
function entry(path, name, seq) {
  const row = read(join(path,name));
  const { checksum, ...body } = row;
  demand(filename(seq) === name && row.seq === seq && hash(body) === checksum, 'Damaged journal entry '+name);
  return row;
}
function apply(state, delta) {
  for (const [k,v] of Object.entries(delta)) {
    if (k === 'events' || k === 'operations') {
      for (const [i,row] of v) state[k][i] = row;
    } else state[k] = v;
  }
}
function changes(before, after) {
  const delta = {};
  for (const [key,value] of Object.entries(after)) {
    if (key === 'events' || key === 'operations') {
      const rows = [];
      value.forEach((v,i)=>{ if (JSON.stringify(v)!==JSON.stringify(before[key][i])) rows.push([i,v]); });
      if (rows.length) delta[key] = rows;
    } else if (JSON.stringify(value)!==JSON.stringify(before[key])) delta[key] = value;
  }
  return delta;
}

export function recover(dir, verify = false) {
  const {path,names} = journal(dir);
  const snapshot = join(dir,'state.json');
  if (!names.length) {
    const state = existsSync(snapshot) ? { ...empty(), ...valid(read(snapshot)) } : empty();
    demand(!state.revision, 'Journal missing. Restore the Siesta directory.');
    return { state, replayed:false, seq:0 };
  }
  const last = entry(path,names.at(-1),names.length);
  let cached;
  try { cached = read(snapshot); } catch (e) { if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e; }
  demand(!(cached?.revision > last.seq),'Journal incomplete. Restore the Siesta directory.');
  if (!verify && cached && hash(cached) === last.result) return { state:valid(cached), seq:last.seq, replayed:false };
  const state = empty();
  for (const [i,name] of names.entries()) {
    const row = entry(path,name,i+1);
    demand(row.parent === (i ? hash(state) : null), 'Broken journal chain at '+name);
    apply(state,row.delta);
    demand(hash(state) === row.result, 'Journal replay failed at '+name);
  }
  return { state:valid(state), seq:last.seq, replayed:true };
}

export function commitState(dir, action, fn, repair = false) {
  mkdirSync(dir,{recursive:true,mode:0o700});
  if (repair) reclaim(dir);
  const owner = { pid:process.pid, host:hostname(), since:new Date().toISOString() };
  persist(dir,'writer.lock',owner,true);
  try {
    const {state,seq} = recover(dir,repair);
    const before = structuredClone(state);
    const result = fn(state);
    if (!seq || hash(before)!==hash(state)) {
      state.revision = seq+1;
      const body = { seq:seq+1, at:owner.since, action, parent:seq ? hash(before) : null,
        delta:changes(seq ? before : empty(),state), result:hash(state) };
      const path = join(dir,'journal');
      mkdirSync(path,{recursive:true,mode:0o700});
      sync(dir);
      persist(path,filename(seq+1),{...body,checksum:hash(body)},true);
    }
    persist(dir,'state.json',state);
    return result;
  } finally { unlinkSync(join(dir,'writer.lock')); }
}
