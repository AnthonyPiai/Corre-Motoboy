// Recebe os avisos do jogo e soma nos contadores do dia. Não guarda nome, e-mail nem endereço IP.
const { banco, pronto, agora, corpo } = require('./_banco');
const ORIGENS = ['instagram', 'tiktok', 'whatsapp', 'youtube', 'facebook', 'google', 'direto', 'outros'];
const num = (v, max) => Math.min(max, Math.max(0, Math.round(+v || 0)));

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const o = req.headers.origin;
  try { if (o && new URL(o).host !== req.headers.host) return res.status(403).end(); } catch { return res.status(403).end(); }
  // robôs (prévia da Vercel, buscadores) não são visitas; "Cubot" é marca de celular
  if (/(?<!cu)bot|headless|vercel|crawl|spider|lighthouse|screenshot/i.test(req.headers['user-agent'] || '')) return res.status(204).end();
  const e = corpo(req), id = String(e.id || '');
  if (!/^[a-f0-9-]{16,40}$/.test(id) || !pronto()) return res.status(204).end();
  const { dia, hora } = agora(), D = 'cm:d:' + dia, soma = (campo, n = 1) => ['HINCRBY', D, campo, n], c = [];
  if (e.t === 'visita') {
    const uf = String(req.headers['x-vercel-ip-country-region'] || ''), pais = String(req.headers['x-vercel-ip-country'] || '');
    c.push(soma('v'), soma('h:' + hora), soma(e.cel ? 'dc' : 'dp'), soma('o:' + (ORIGENS.includes(e.o) ? e.o : 'outros')),
      soma('r:' + (pais === 'BR' && /^[A-Z]{2}$/.test(uf) ? uf : pais && pais !== 'BR' ? 'Fora do Brasil' : 'Não informado')),
      ['PFADD', 'cm:u:' + dia, id], ['PFADD', 'cm:u', id]);
    if (e.novo) c.push(soma('n'));
  } else if (e.t === 'turno') c.push(soma('t'), ['PFADD', 'cm:j:' + dia, id]);
  else if (e.t === 'entrega') c.push(soma('e'), ['PFADD', 'cm:q:' + dia, id]);
  else if (e.t === 'fim') { const g = num(e.g, 5000); c.push(soma('f'), soma('g', g)); if (g) c.push(['ZADD', 'cm:rec', 'GT', g, id], ['ZREMRANGEBYRANK', 'cm:rec', 0, -51]); }
  else if (e.t === 'tempo') c.push(soma('s', num(e.s, 90)));
  else return res.status(204).end();
  if (e.t !== 'tempo' || !e.sai) c.push(['ZADD', 'cm:on', Date.now(), id]); else c.push(['ZREM', 'cm:on', id]);
  try { await banco(c); } catch (x) { console.error(x.message); }
  res.status(204).end();
};
