// Entrega os números ao painel, só para quem tem a senha (variável PAINEL_SENHA na Vercel).
const { createHash, timingSafeEqual } = require('crypto');
const { banco, pronto, agora, corpo } = require('./_banco');
const h = s => createHash('sha256').update(String(s)).digest();

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const S = process.env.PAINEL_SENHA || '', b = corpo(req);
  if (S.length < 8) return res.status(503).json({ erro: 'Falta criar a senha: variável PAINEL_SENHA, com 8 letras ou mais.' });
  if (!pronto()) return res.status(503).json({ erro: 'Falta ligar o banco de dados ao projeto na Vercel.' });
  try {
    if (!timingSafeEqual(h(b.senha || ''), h(S))) {
      const k = 'cm:erros:' + Math.floor(Date.now() / 600000), [n] = await banco([['INCR', k], ['EXPIRE', k, 700]]);
      await new Promise(r => setTimeout(r, Math.min(4000, 300 * n))); // cada erro demora mais
      return res.status(401).json({ erro: 'Senha errada.' });
    }
    const N = [1, 7, 30, 90].includes(b.dias) ? b.dias : 7, dias = Array.from({ length: N * 2 }, (_, i) => agora(Date.now() - (N * 2 - 1 - i) * 864e5).dia), at = dias.slice(N), an = dias.slice(0, N);
    const pf = (p, l) => ['PFCOUNT', ...l.map(d => `cm:${p}:${d}`)];
    const R = await banco([...dias.map(d => ['HGETALL', 'cm:d:' + d]), ...at.map(d => pf('u', [d])), pf('u', at), pf('u', an), pf('j', at), pf('j', an), pf('q', at), ['PFCOUNT', 'cm:u'],
      ['ZREMRANGEBYSCORE', 'cm:on', 0, Date.now() - 95e3], ['ZCARD', 'cm:on'], ['ZREVRANGE', 'cm:rec', 0, 0, 'WITHSCORES']]);
    const H = R.slice(0, N * 2).map(l => { const o = {}; for (let i = 0; i < (l || []).length; i += 2) o[l[i]] = +l[i + 1]; return o; }), u = R.slice(N * 2, N * 3), x = R.slice(N * 3);
    const junta = l => l.reduce((a, o) => { for (const k in o) a[k] = (a[k] || 0) + o[k]; return a; }, {});
    const A = junta(H.slice(N)), B = junta(H.slice(0, N)), grupo = p => Object.entries(A).filter(([k]) => k.startsWith(p)).map(([k, v]) => [k.slice(p.length), v]).sort((a, b) => b[1] - a[1]);
    const res_ = (o, p, j) => ({ pessoas: p, visitas: o.v || 0, jogaram: j, partidas: o.t || 0, entregas: o.e || 0, tempo: o.v ? Math.round((o.s || 0) / o.v) : 0, media: o.f ? Math.round((o.g || 0) / o.f) : 0, novos: o.n || 0 });
    res.status(200).json({ dias: N, atual: res_(A, x[0], x[2]), antes: res_(B, x[1], x[3]), entregaram: x[4], sempre: x[5], online: x[7], recorde: +(x[8] || [])[1] || 0,
      serie: at.map((d, i) => { const o = H[N + i]; return { dia: d, pessoas: u[i], visitas: o.v || 0, partidas: o.t || 0, entregas: o.e || 0, tempo: o.v ? Math.round((o.s || 0) / o.v) : 0 }; }),
      horas: Array.from({ length: 24 }, (_, i) => A['h:' + i] || 0), origens: grupo('o:'), estados: grupo('r:'), celular: A.dc || 0, computador: A.dp || 0 });
  } catch (e) { console.error(e.message); res.status(502).json({ erro: 'O banco de dados não respondeu. Tente de novo.' }); }
};
