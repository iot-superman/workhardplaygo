'use strict';
// AI 額度與用量:數字來自 Groq 回應標頭(依官方文件:requests 類是「每日請求」,tokens 類是「每分鐘 token」)
// 以及超限訊息。查詢額度不會呼叫 Groq、也不消耗額度。
const audit = require('./audit.js');

const models = new Map();
const startedAt = Date.now();
const totals = { calls: 0, tokens: 0, limited: 0, errors: 0 };

const dayOf = (t) => new Date(t + 8 * 3600000).toISOString().slice(0, 10);

// "2m59.56s"、"7.66s"、"120ms"、"1h2m3s" → 毫秒
function duration(s) {
  let ms = 0;
  for (const m of String(s || '').matchAll(/([\d.]+)(ms|h|m|s)/g)) ms += Number(m[1]) * { ms: 1, s: 1000, m: 60000, h: 3600000 }[m[2]];
  return Math.round(ms);
}
function state(id) {
  if (!models.has(id)) models.set(id, { id, at: 0, tpm: null, rpd: null, tpd: null, blockedUntil: 0, daily: false, day: dayOf(Date.now()), tokensToday: 0, callsToday: 0 });
  const s = models.get(id);
  const today = dayOf(Date.now());
  if (s.day !== today) Object.assign(s, { day: today, tokensToday: 0, callsToday: 0 });
  return s;
}
function bucket(headers, kind, now) {
  const limit = Number(headers.get('x-ratelimit-limit-' + kind));
  const raw = headers.get('x-ratelimit-remaining-' + kind);
  if (!limit || raw === null || raw === '') return null;
  return { limit, remaining: Math.max(0, Number(raw)), resetAt: now + duration(headers.get('x-ratelimit-reset-' + kind)) };
}

/* 每次呼叫 Groq 之後記一筆。info: { model, kind: 'solve'|'chat', status, headers, body, retryAfter, message } */
function observe(req, who, info) {
  const now = Date.now();
  const s = state(info.model);
  s.at = now;
  if (info.headers) {
    s.tpm = bucket(info.headers, 'tokens', now) || s.tpm;
    s.rpd = bucket(info.headers, 'requests', now) || s.rpd;
  }
  const u = (info.body && info.body.usage) || {};
  const tokens = Number(u.total_tokens) || 0;
  let result = 'ok';
  if (info.status === 429) {
    result = 'limited';
    totals.limited++;
    const wait = Number(info.retryAfter) || 30;
    const msg = String(info.message || '');
    s.daily = /per day|\bTPD\b|\bRPD\b/i.test(msg) || wait > 900;
    s.blockedUntil = now + wait * 1000;
    const m = /(?:per day|\(TPD\)|\bTPD\b)[^]*?Limit[: ]+([\d,]+)[^]*?Used[: ]+([\d,]+)/i.exec(msg);
    if (m) s.tpd = { limit: Number(m[1].replace(/,/g, '')), used: Number(m[2].replace(/,/g, '')), at: now };
  } else if (info.status >= 200 && info.status < 300) {
    s.blockedUntil = 0; s.daily = false;
    totals.calls++; totals.tokens += tokens; s.callsToday++; s.tokensToday += tokens;
    if (s.tpd && dayOf(s.tpd.at) === dayOf(now)) { s.tpd.used += tokens; s.tpd.at = now; } else s.tpd = null;
  } else { result = 'error'; totals.errors++; }
  const label = info.kind === 'chat' ? '問答' : '解題';
  audit.record(req, who, result === 'limited' ? 'AI 額度限制' : result === 'ok' ? 'AI 用量' : 'AI 呼叫失敗',
    `${label} · ${info.model}` + (result === 'ok' ? ` · ${tokens} tokens` : result === 'limited' ? ` · ${s.daily ? '今日額度用完' : '短時間限制'},約 ${Math.ceil((s.blockedUntil - now) / 1000)} 秒後` : ` · HTTP ${info.status}`),
    result === 'ok' ? 'info' : 'warn',
    { kind: info.kind, model: info.model, result, tokens, daily: result === 'limited' ? s.daily : undefined });
}

function view(b, now) {
  if (!b) return null;
  const resetIn = Math.max(0, Math.ceil((b.resetAt - now) / 1000));
  // 兩種額度都會隨時間回補:過了 Groq 給的恢復時間就是滿的
  const remaining = resetIn ? b.remaining : b.limit;
  return { limit: b.limit, used: Math.max(0, b.limit - remaining), resetIn };
}
function snapshot() {
  const now = Date.now(), today = dayOf(now);
  return {
    since: startedAt, now, totals,
    models: [...models.values()].sort((a, b) => b.at - a.at).map((s) => ({
      id: s.id, ago: Math.round((now - s.at) / 1000),
      tpm: view(s.tpm, now), rpd: view(s.rpd, now),
      tpd: s.tpd && dayOf(s.tpd.at) === today ? { limit: s.tpd.limit, used: Math.min(s.tpd.used, s.tpd.limit) } : null,
      blockedIn: Math.max(0, Math.ceil((s.blockedUntil - now) / 1000)), daily: s.blockedUntil > now && s.daily,
      tokensToday: s.day === today ? s.tokensToday : 0, callsToday: s.day === today ? s.callsToday : 0,
    })),
  };
}

module.exports = { observe, snapshot, duration };
