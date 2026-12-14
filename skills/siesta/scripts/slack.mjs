import { summary } from './attention.mjs';
import { demand } from './checks.mjs';
import { answers } from './checkpoint.mjs';

export function payload(s) {
  const instruction = s.language === 'es' ? 'Responde en el hilo, una línea por pregunta.' : 'Reply in thread, one line per question.';
  const text = 'Siesta · ' + s.digest + ' · ' + instruction + '  Q-1 a';
  const sections = [text + '\n' + s.project, ...s.items.map(i => summary(i,s.language==='es')+'\n'+i.detail)];
  demand(sections.length <= 50 && sections.every(t => t.length <= 3000), 'Use web for long checkpoints');
  return { text, unfurl_links:false, unfurl_media:false, blocks:sections.map(t => ({
    type:'section', text:{ type:'plain_text', text:t, emoji:false },
  })) };
}

export async function slack(s, operation, receipt, env = process.env, request = fetch) {
  const { SIESTA_SLACK_CHANNEL: channel, SIESTA_SLACK_USER: user, SIESTA_SLACK_TOKEN: token } = env;
  demand(/^[CDG][A-Z0-9]+$/.test(channel) && /^[UW][A-Z0-9]+$/.test(user) && token, 'Set Slack channel, user and token');
  async function api(method, data) {
    const url = new URL('https://slack.com/api/' + method);
    const post = method === 'chat.postMessage';
    const options = { method:post ? 'POST' : 'GET', redirect:'error', signal:AbortSignal.timeout(15000),
      headers:{ Authorization:'Bearer ' + token } };
    if (post) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(data);
    } else url.search = new URLSearchParams(data);
    const response = await request(url, options);
    demand(response.ok, 'Slack HTTP ' + response.status);
    const result = await response.json();
    demand(result.ok, 'Slack refused request: ' + result.error);
    return result;
  }
  if (operation === 'slack-send') {
    demand(receipt === s.digest, 'Preview the current digest with checkpoint slack before sending');
    const sent = await api('chat.postMessage', { ...payload(s), channel });
    return { digest:s.digest, channel, user, ts:sent.ts };
  }
  demand(receipt.digest === s.digest && receipt.channel === channel && receipt.user === user &&
    /^\d+\.\d+$/.test(receipt.ts), 'Stale or mismatched thread');
  const rows = [], seen = new Set();
  let cursor = '';
  do {
    demand(!seen.has(cursor) && seen.size < 100, 'Incomplete thread');
    seen.add(cursor);
    const page = await api('conversations.replies',{ channel, ts:receipt.ts, limit:'15', ...(cursor ? {cursor} : {}) });
    rows.push(...page.messages);
    cursor = page.response_metadata?.next_cursor || '';
    demand(!page.has_more || cursor, 'Truncated Slack replies');
  } while (cursor);
  demand(rows.some(r => r.ts === receipt.ts && r.text?.includes(s.digest)), 'Missing checkpoint parent');
  const replies = [];
  for (const row of rows) {
    if (row.user !== user || row.bot_id || row.subtype || row.thread_ts !== receipt.ts || row.ts === receipt.ts) continue;
    for (const line of row.text.split('\n')) {
      const match = /^((?:Q|H)-\d+)\s+(.+)$/.exec(line.trim());
      if (match) replies.push({id:match[1],answer:match[2],ts:row.ts,user});
    }
  }
  return replies.length ? answers(s,{digest:s.digest, answers:replies}) : {pending:true};
}
