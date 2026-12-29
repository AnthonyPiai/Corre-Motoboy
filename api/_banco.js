// Conversa com o banco Redis (Upstash) por HTTP. As chaves vêm das variáveis de ambiente da Vercel.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

exports.pronto = () => !!(URL_ && TOKEN);
exports.banco = async comandos => {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(comandos) });
  if (!r.ok) throw Error('banco respondeu ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw Error(x.error); return x.result; });
};
// data e hora sempre no fuso de São Paulo
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
exports.agora = (t = Date.now()) => { const p = Object.fromEntries(fmt.formatToParts(t).map(x => [x.type, x.value])); return { dia: `${p.year}-${p.month}-${p.day}`, hora: +p.hour }; };
exports.corpo = req => { try { const b = req.body; return (typeof b === 'string' ? JSON.parse(b) : b) || {}; } catch { return {}; } };
