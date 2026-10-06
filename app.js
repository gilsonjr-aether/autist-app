'use strict';
/* Caminho Azul — MVP. Dados ficam apenas neste aparelho (localStorage). */

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('ca_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ca_' + k, JSON.stringify(v)); } catch { toast('Sem espaço para salvar.'); } },
};

const MOODS = [['😣', 'Muito difícil'], ['😟', 'Difícil'], ['😐', 'Neutro'], ['🙂', 'Bom'], ['😄', 'Ótimo']];
const CRISIS = ['Nenhuma', 'Leve', 'Forte'];
const TRIGGERS = ['Barulho/luz', 'Mudança de rotina', 'Fome', 'Cansaço', 'Frustração', 'Não sei'];
const SLEEP = ['Bem', 'Regular', 'Mal'];
const FOOD = ['Comeu bem', 'Comeu pouco', 'Recusou'];
const EV_TYPES = ['Terapia', 'Consulta', 'Escola', 'Remédio (prescrito)', 'Outro'];

const fmtDate = (d) => new Date(d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
const dayKey = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}
function chips(name, opts, sel, big) {
  return `<div class="chips" data-group="${name}">${opts.map((o, i) => {
    const [v, lab] = Array.isArray(o) ? o : [o, o];
    return `<button type="button" class="chip${big ? ' big' : ''}" data-v="${esc(v)}" aria-label="${esc(lab)}" aria-pressed="${sel === v}">${esc(v)}</button>`;
  }).join('')}</div>`;
}
function bindChips(root, state, multi) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    const g = b.parentElement.dataset.group, v = b.dataset.v;
    if (multi && multi.includes(g)) {
      const a = state[g] = state[g] || [];
      const i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1);
      b.setAttribute('aria-pressed', i < 0);
    } else {
      const same = state[g] === v; state[g] = same ? undefined : v;
      b.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', !same && c === b));
    }
  });
}

/* ---------- Dados ---------- */
const settings = () => store.get('settings', { child: '' });
const events = () => store.get('events', []);
const logs = () => store.get('logs', []);

/* ---------- Telas ---------- */
const views = {
  home() {
    const s = settings(), today = dayKey();
    const ev = events().filter((e) => e.date === today).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const todayLogs = logs().filter((l) => dayKey(l.at) === today);
    return `
      ${s.child ? '' : `<div class="card"><label for="child">Como se chama seu filho(a)?</label>
        <div class="row"><input id="child" placeholder="Nome ou apelido" autocomplete="off"><button class="btn small" id="saveChild">Salvar</button></div></div>`}
      <h2>Hoje na agenda</h2>
      <div class="card">${ev.length ? ev.map((e) => `<div class="item"><span><b>${esc(e.time || 'Dia todo')}</b> · ${esc(e.title)}<br><span class="muted">${esc(e.type)}</span></span></div>`).join('') : '<span class="muted">Nada marcado para hoje. 💙</span>'}</div>
      <h2>Registros de hoje</h2>
      <div class="card"><span class="muted">${todayLogs.length ? `${todayLogs.length} registro(s) no diário.` : 'Ainda sem registros hoje.'}</span></div>
      <button class="btn" data-go="diary">+ Registro rápido</button>
      <h2>Cuidar de você</h2>
      <div class="card"><b>Respire por 1 minuto</b><p class="muted">Inspire contando até 4, segure até 4, solte contando até 6. Repita 5 vezes. Você também precisa de cuidado.</p>
      <p class="muted">Em caso de emergência, ligue <b>192</b> (SAMU). Apoio emocional: <b>188</b> (CVV, 24h).</p></div>
      <div class="note">Este app apoia a sua organização. Ele <b>não faz diagnóstico</b> e não indica medicação. Dúvidas de saúde: fale com a equipe do seu filho.</div>
      <h2>Seus dados</h2>
      <div class="card"><p class="muted">Tudo fica salvo só neste aparelho. Faça uma cópia de segurança de vez em quando.</p>
      <div class="row"><button class="btn ghost small" id="exp">Exportar</button><button class="btn ghost small" id="clr">Apagar tudo</button></div></div>`;
  },

  agenda() {
    const list = events().sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    const today = dayKey(), upcoming = list.filter((e) => e.date >= today), past = list.filter((e) => e.date < today).slice(-3);
    const grp = {}; upcoming.forEach((e) => (grp[e.date] = grp[e.date] || []).push(e));
    return `
      <div class="card"><form id="evForm">
        <label for="t">O que vai acontecer?</label><input id="t" required maxlength="80" placeholder="Ex.: Fonoaudiologia">
        <label for="ty">Tipo</label><select id="ty">${EV_TYPES.map((x) => `<option>${x}</option>`).join('')}</select>
        <div class="row"><div><label for="d">Data</label><input id="d" type="date" required value="${today}"></div>
        <div><label for="h">Hora</label><input id="h" type="time"></div></div>
        <label for="n">Observação (opcional)</label><input id="n" maxlength="140" placeholder="Local, profissional, o que levar...">
        <p></p><button class="btn">Adicionar à agenda</button></form></div>
      <h2>Próximos compromissos</h2>
      ${Object.keys(grp).length ? Object.entries(grp).map(([d, es]) => `<div class="card"><b>${fmtDate(d + 'T12:00')}</b>${es.map((e) => `
        <div class="item"><span>${esc(e.time || 'Dia todo')} · ${esc(e.title)}<br><span class="muted">${esc(e.type)}${e.note ? ' · ' + esc(e.note) : ''}</span></span>
        <button class="x" data-del-ev="${e.id}" aria-label="Remover ${esc(e.title)}">🗑️</button></div>`).join('')}</div>`).join('') : '<div class="card muted">Nenhum compromisso futuro.</div>'}
      ${past.length ? `<h2>Últimos passados</h2><div class="card">${past.map((e) => `<div class="item muted"><span>${fmtDate(e.date + 'T12:00')} · ${esc(e.title)}</span><button class="x" data-del-ev="${e.id}" aria-label="Remover">🗑️</button></div>`).join('')}</div>` : ''}`;
  },

  diary() {
    return `
      <div class="card"><b>Registro rápido</b><p class="muted">Toque no que aconteceu. Tudo é opcional.</p>
      <div id="dForm">
        <label>Humor ${esc(settings().child || 'da criança')}</label>${chips('mood', MOODS, null, true)}
        <label>Crise</label>${chips('crisis', CRISIS)}
        <div id="trig" hidden><label>O que veio antes?</label>${chips('triggers', TRIGGERS)}</div>
        <label>Sono (última noite)</label>${chips('sleep', SLEEP)}
        <label>Alimentação</label>${chips('food', FOOD)}
        <label for="dn">Anotação</label><textarea id="dn" rows="2" maxlength="300" placeholder="Algo importante?"></textarea>
        <p></p><button class="btn" id="saveLog">Salvar registro</button></div></div>
      <button class="btn ghost" id="toReport">📄 Ver resumo da semana</button>
      <h2>Últimos registros</h2>
      <div class="card">${logs().slice(-8).reverse().map((l) => `<div class="item"><span>${new Date(l.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}<br>
        <span class="muted">${[l.mood, l.crisis && 'Crise: ' + l.crisis, l.triggers?.length && l.triggers.join(', '), l.sleep && 'Sono: ' + l.sleep, l.food, l.note].filter(Boolean).map(esc).join(' · ')}</span></span>
        <button class="x" data-del-log="${l.id}" aria-label="Remover registro">🗑️</button></div>`).join('') || '<span class="muted">Nenhum registro ainda.</span>'}</div>`;
  },

  report() {
    const since = Date.now() - 7 * 864e5, L = logs().filter((l) => l.at >= since);
    const count = (k, v) => L.filter((l) => l[k] === v).length;
    const moods = L.filter((l) => l.mood);
    const avg = moods.length ? (moods.reduce((a, l) => a + MOODS.findIndex((m) => m[0] === l.mood) + 1, 0) / moods.length).toFixed(1) : '—';
    const trig = {}; L.forEach((l) => (l.triggers || []).forEach((t) => (trig[t] = (trig[t] || 0) + 1)));
    const trigTxt = Object.entries(trig).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${esc(t)} (${n})`).join(', ') || '—';
    const next = events().filter((e) => e.date >= dayKey()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
    const row = (a, b) => `<div class="stat"><span>${a}</span><b>${b}</b></div>`;
    return `
      <div class="no-print row"><button class="btn small" id="print">🖨️ Salvar PDF / Imprimir</button><button class="btn ghost small" data-go="diary">Voltar</button></div>
      <h2>Resumo dos últimos 7 dias${settings().child ? ' — ' + esc(settings().child) : ''}</h2>
      <p class="muted">Gerado em ${new Date().toLocaleDateString('pt-BR')} · ${L.length} registro(s)</p>
      <div class="card">
        ${row('Humor médio (1 a 5)', avg)}
        ${row('Crises leves', count('crisis', 'Leve'))}${row('Crises fortes', count('crisis', 'Forte'))}
        ${row('Gatilhos citados', trigTxt)}
        ${row('Noites de sono ruim', count('sleep', 'Mal'))}${row('Noites de sono regular', count('sleep', 'Regular'))}
        ${row('Refeições recusadas', count('food', 'Recusou'))}${row('Comeu pouco', count('food', 'Comeu pouco'))}</div>
      ${L.filter((l) => l.note).length ? `<h2>Anotações</h2><div class="card">${L.filter((l) => l.note).map((l) => `<div class="item"><span>${fmtDate(l.at)} — ${esc(l.note)}</span></div>`).join('')}</div>` : ''}
      ${next.length ? `<h2>Próximos compromissos</h2><div class="card">${next.map((e) => `<div class="item"><span>${fmtDate(e.date + 'T12:00')} ${esc(e.time || '')} · ${esc(e.title)}</span></div>`).join('')}</div>` : ''}
      <div class="note">Registro feito pela família para apoiar a conversa com a equipe de saúde. Não é laudo nem diagnóstico.</div>`;
  },

  rights() {
    const D = [
      ['Lei Berenice Piana (12.764/2012)', `<p>Reconhece a pessoa com autismo como <b>pessoa com deficiência</b> para todos os efeitos legais. É a base dos demais direitos.</p>`],
      ['CIPTEA — carteira de identificação', `<p>Documento que facilita o acesso a atendimento prioritário (Lei 13.977/2020, "Lei Romeo Mion").</p><ol><li>Reúna laudo médico (com CID), documento da criança e do responsável, comprovante de residência e foto.</li><li>Procure o órgão estadual ou municipal que emite a carteira (varia por local; costuma ser a secretaria de saúde ou de assistência social).</li><li>Guarde o protocolo.</li></ol>`],
      ['BPC — benefício assistencial', `<p>Um salário mínimo por mês para pessoa com deficiência em família de baixa renda (em geral, renda por pessoa de até 1/4 do salário mínimo).</p><ol><li>Faça ou atualize o CadÚnico no CRAS.</li><li>Peça o benefício pelo app/site <b>Meu INSS</b> ou pelo telefone <b>135</b>.</li><li>Leve laudos e relatórios atualizados para a perícia.</li><li>Se negarem, é possível recorrer: procure a Defensoria Pública.</li></ol>`],
      ['Plano de saúde', `<p>Os planos devem cobrir terapias prescritas para TEA (fono, terapia ocupacional, psicologia, entre outras). A ANS retirou o limite de sessões para esses casos.</p><ol><li>Peça a negativa <b>por escrito</b>, com protocolo.</li><li>Reclame na ANS (<b>0800 701 9656</b>).</li><li>Se continuar negando, busque a Defensoria Pública ou um advogado.</li></ol>`],
      ['Escola e inclusão', `<p>A escola não pode recusar matrícula por causa do autismo. Se houver necessidade comprovada, a criança tem direito a <b>acompanhante especializado</b>.</p><ol><li>Entregue o laudo à coordenação e peça por escrito um plano de ensino individualizado (PEI).</li><li>Pergunte sobre o atendimento educacional especializado (AEE).</li><li>Em caso de recusa, procure a secretaria de educação, o Conselho Tutelar ou o Ministério Público.</li></ol>`],
    ];
    return `<div class="note">Guia informativo em linguagem simples. Regras e valores mudam: <b>confirme nos canais oficiais</b> ou com a Defensoria Pública da sua cidade. Não substitui orientação jurídica.</div>
      ${D.map(([t, b]) => `<details class="card"><summary>${t}</summary>${b}</details>`).join('')}`;
  },
};

/* ---------- Roteamento ---------- */
const TITLES = { home: 'Hoje', agenda: 'Agenda', diary: 'Diário', rights: 'Direitos', report: 'Resumo semanal' };
let current = 'home';

function go(tab) {
  current = tab;
  $('#view').innerHTML = views[tab]();
  $('#title').textContent = 'Caminho Azul';
  $('#sub').textContent = TITLES[tab] + (settings().child && tab === 'home' ? ` · ${settings().child}` : '');
  document.querySelectorAll('.tabs button').forEach((b) => { if (b.dataset.tab === (tab === 'report' ? 'diary' : tab)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
  if (tab === 'diary') initDiary();
}

let dState = {};
function initDiary() {
  dState = {};
  const f = $('#dForm'); bindChips(f, dState, ['triggers']);
  f.addEventListener('click', () => { $('#trig').hidden = !(dState.crisis && dState.crisis !== 'Nenhuma'); });
  $('#saveLog').onclick = () => {
    const note = $('#dn').value.trim();
    const has = dState.mood || dState.crisis || dState.sleep || dState.food || note;
    if (!has) return toast('Escolha ao menos uma opção.');
    const entry = { id: uid(), at: Date.now(), mood: dState.mood, crisis: dState.crisis, sleep: dState.sleep, food: dState.food, note };
    if (dState.crisis && dState.crisis !== 'Nenhuma') entry.triggers = dState.triggers || [];
    store.set('logs', [...logs(), entry]); toast('Registro salvo 💙'); go('diary');
  };
  $('#toReport').onclick = () => go('report');
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.tab) return go(t.dataset.tab);
  if (t.dataset.go) return go(t.dataset.go);
  if (t.dataset.delEv && confirm('Remover este compromisso?')) { store.set('events', events().filter((x) => x.id !== t.dataset.delEv)); return go('agenda'); }
  if (t.dataset.delLog && confirm('Remover este registro?')) { store.set('logs', logs().filter((x) => x.id !== t.dataset.delLog)); return go('diary'); }
  if (t.id === 'saveChild') { const v = $('#child').value.trim(); if (v) { store.set('settings', { ...settings(), child: v }); go('home'); } }
  if (t.id === 'print') window.print();
  if (t.id === 'exp') {
    const blob = new Blob([JSON.stringify({ settings: settings(), events: events(), logs: logs() }, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `caminho-azul-${dayKey()}.json` }); a.click(); URL.revokeObjectURL(a.href);
  }
  if (t.id === 'clr' && confirm('Apagar TODOS os dados deste aparelho? Isso não pode ser desfeito.')) {
    ['settings', 'events', 'logs'].forEach((k) => localStorage.removeItem('ca_' + k)); go('home');
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'evForm') return;
  e.preventDefault();
  store.set('events', [...events(), { id: uid(), title: $('#t').value.trim(), type: $('#ty').value, date: $('#d').value, time: $('#h').value, note: $('#n').value.trim() }]);
  toast('Adicionado à agenda'); go('agenda');
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
go('home');
