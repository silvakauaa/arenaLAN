// Lobby do servidor: quem está conectado (jogando ou não), grupos de até 3 e convites.
// Regras deste arquivo: sem imports, só "export const" / "export function" (é embutido no .exe, como public/shared).
export const GROUP_MAX = 3;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sem O/0 e I/1, que se confundem ao ditar
export function makeCode(n, rand) { let s = ''; for (let i = 0; i < n; i++) s += LETTERS[rand(LETTERS.length)]; return s; }

// rand(n): inteiro sorteado em [0, n). info(): dados da sala mandados junto em cada atualização.
export function createLobby({ rand, info }) {
  const people = new Map();   // id -> pessoa
  const groups = new Map();   // código -> { code, m: [ids] } (o primeiro é o líder)
  let nextId = 1, timer = null;

  function push() {   // junta várias mudanças seguidas numa mensagem só
    if (timer) return;
    timer = setTimeout(() => { timer = null; for (const p of people.values()) sendTo(p); }, 60);
  }
  function sendTo(p) {
    const g = p.group;
    p.conn.send({ t: 'lob', eu: p.id, dono: p.host ? 1 : 0, sala: info(), g: g ? { cod: g.code, m: g.m } : null, inv: [...p.invites],
                  p: [...people.values()].map(o => [o.id, o.name, o.lv, o.sk, o.w, o.cm, o.player ? 1 : 0, o.group ? 1 : 0]) });
  }
  function add(conn, host) {
    const p = { id: nextId++, conn, host, name: 'Jogador', lv: 1, sk: 0, w: 0, cm: 0, group: null, invites: new Set(), asked: new Map(), player: null };
    people.set(p.id, p);
    return p;
  }
  function remove(p) { leaveGroup(p); people.delete(p.id); for (const o of people.values()) o.invites.delete(p.id); push(); }
  function leaveGroup(p) {
    const g = p.group;
    if (!g) return;
    p.group = null;
    g.m = g.m.filter(id => id !== p.id);
    for (const id of g.m) notice(people.get(id), `${p.name} saiu do grupo`);
    if (g.m.length < 2) { for (const id of g.m) { const o = people.get(id); if (o) o.group = null; } groups.delete(g.code); }
    push();
  }
  function notice(p, m) { p?.conn.send({ t: 'av', m }); }
  // p entra no grupo de "to" (ou cria um com os dois)
  function join(p, to) {
    if (p === to || (p.group && p.group === to.group)) return;
    let g = to.group;
    if (g && g.m.length >= GROUP_MAX) return notice(p, 'Esse grupo já está cheio.');
    leaveGroup(p);
    if (!g) { do { g = { code: makeCode(4, rand), m: [to.id] }; } while (groups.has(g.code)); groups.set(g.code, g); to.group = g; }
    for (const id of g.m) notice(people.get(id), `${p.name} entrou no grupo`);
    g.m.push(p.id); p.group = g; p.invites.clear();
    push();
  }
  // mensagens do grupo; devolve true se tratou
  function handle(p, m) {
    const o = people.get(m.id | 0);
    switch (m.t) {
      case 'gi': {   // convidar
        if (!o || o === p || (p.group && (p.group.m.length >= GROUP_MAX || p.group.m.includes(o.id)))) return true;
        if (Date.now() - (p.asked.get(o.id) || 0) < 4000) return true;   // não deixa encher o outro de convites
        p.asked.set(o.id, Date.now());
        o.invites.add(p.id); notice(p, `Convite enviado para ${o.name}`); push();
        return true;
      }
      case 'ga': if (o && p.invites.has(o.id)) { p.invites.delete(o.id); join(p, o); push(); } return true;   // aceitar
      case 'gn': p.invites.delete(m.id | 0); push(); return true;                                            // recusar
      case 'gs': leaveGroup(p); return true;                                                                 // sair
      default: return false;
    }
  }
  // avisa o grupo quando alguém entra na partida
  function entered(p) {
    for (const id of p.group?.m || []) { const o = people.get(id); if (o !== p && !o?.player) notice(o, `${p.name} entrou na partida. Clique em JOGAR para ir junto.`); }
    push();
  }
  return { people, add, remove, handle, push, entered };
}
