'use strict';
/* Minhas Finanças: controle financeiro pessoal que roda no navegador.
   Todos os dados ficam guardados no próprio aparelho (localStorage). */

const APP_VERSION = '1.4.0';
const STORE_KEY = 'financas.v1';

// ---------- Categorias padrão ----------
const DEFAULT_CATEGORIES = {
  expense: [
    { id: 'mercado', name: 'Mercado', emoji: '🛒', color: '#ef4444' },
    { id: 'alimentacao', name: 'Restaurante', emoji: '🍔', color: '#f97316' },
    { id: 'moradia', name: 'Moradia', emoji: '🏠', color: '#eab308' },
    { id: 'contas', name: 'Contas', emoji: '💡', color: '#84cc16' },
    { id: 'transporte', name: 'Transporte', emoji: '🚗', color: '#06b6d4' },
    { id: 'saude', name: 'Saúde', emoji: '💊', color: '#3b82f6' },
    { id: 'educacao', name: 'Educação', emoji: '📚', color: '#6366f1' },
    { id: 'lazer', name: 'Lazer', emoji: '🎉', color: '#a855f7' },
    { id: 'compras', name: 'Compras', emoji: '🛍️', color: '#ec4899' },
    { id: 'assinaturas', name: 'Assinaturas', emoji: '📺', color: '#14b8a6' },
    { id: 'pets', name: 'Pets', emoji: '🐶', color: '#a16207' },
    { id: 'outros-g', name: 'Outros', emoji: '📦', color: '#64748b' }
  ],
  income: [
    { id: 'salario', name: 'Salário', emoji: '💼', color: '#16a34a' },
    { id: 'freela', name: 'Freela/Extra', emoji: '🧑‍💻', color: '#0d9488' },
    { id: 'rendimentos', name: 'Dividendos/Rendimentos', emoji: '📈', color: '#2563eb' },
    { id: 'vendas', name: 'Vendas', emoji: '🏷️', color: '#7c3aed' },
    { id: 'presente', name: 'Presente', emoji: '🎁', color: '#db2777' },
    { id: 'outros-r', name: 'Outros', emoji: '💰', color: '#64748b' }
  ]
};

const PAYMENT_METHODS = ['Pix', 'Débito', 'Crédito', 'Dinheiro', 'Boleto', 'Outro'];
const INVESTMENT_TYPES = ['Poupança', 'CDB', 'Tesouro Direto', 'LCI/LCA', 'Fundos', 'Ações', 'FIIs', 'Cripto', 'Previdência', 'Reserva de emergência', 'Outro'];
const EXTRA_COLORS = ['#f43f5e', '#0ea5e9', '#22c55e', '#f59e0b', '#8b5cf6', '#10b981', '#e11d48', '#0891b2'];

// ---------- Estado ----------
let state = loadState();
const ui = {
  tab: 'home',
  month: monthKey(new Date()),
  txFilter: 'all',
  txCategory: null
};

function emptyState() {
  return {
    version: 1,
    transactions: [],
    investments: [],
    categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
    goal: defaultGoal()
  };
}

function defaultGoal() {
  return { enabled: true, min: 30, max: 35, categories: ['salario', 'rendimentos'] };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return emptyState();
    return normalizeState(JSON.parse(raw));
  } catch (e) {
    console.error('Falha ao ler dados', e);
    return emptyState();
  }
}

function normalizeState(s) {
  const base = emptyState();
  if (!s || typeof s !== 'object') return base;
  return {
    version: 1,
    updatedAt: s.updatedAt || null,
    transactions: Array.isArray(s.transactions) ? s.transactions : [],
    investments: Array.isArray(s.investments) ? s.investments : [],
    goal: s.goal && typeof s.goal === 'object' ? { ...defaultGoal(), ...s.goal } : defaultGoal(),
    categories: {
      expense: (s.categories && Array.isArray(s.categories.expense) && s.categories.expense.length) ? s.categories.expense : base.categories.expense,
      income: (s.categories && Array.isArray(s.categories.income) && s.categories.income.length) ? s.categories.income : base.categories.income
    }
  };
}

// Renomeia "Rendimentos" para deixar claro que inclui dividendos
for (const c of state.categories.income) if (c.id === 'rendimentos' && c.name === 'Rendimentos') c.name = 'Dividendos/Rendimentos';

function save() {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
  schedulePush();
}

// ---------- Utilidades ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmt = (n) => brl.format(n || 0);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function pad(n) { return String(n).padStart(2, '0'); }
function monthKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
function todayISO() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function parseISODate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }

function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
}

function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
  return s.replace('.', '').replace(' de ', ' ');
}

function dayLabel(iso) {
  const d = parseISODate(iso);
  const t = parseISODate(todayISO());
  const diff = Math.round((t - d) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'short' });
}

function shortDate(iso) {
  return parseISODate(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

// Aceita "1.234,56", "1234.56", "12,5", "R$ 30"
function parseMoney(str) {
  if (typeof str === 'number') return str;
  let s = String(str || '').replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  // sem vírgula: "1.200" e "1.200.000" são milhares; "12.5" é decimal
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

function moneyInputValue(n) {
  if (n === undefined || n === null || n === '' || isNaN(n)) return '';
  return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function findCategory(type, id) {
  const list = state.categories[type] || [];
  return list.find((c) => c.id === id) || { id, name: 'Sem categoria', emoji: '❔', color: '#94a3b8' };
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 2200);
}

// ---------- Cálculos ----------
function txOfMonth(key) {
  return state.transactions.filter((t) => t.date.slice(0, 7) === key);
}

function monthTotals(key) {
  let income = 0, expense = 0;
  for (const t of txOfMonth(key)) {
    if (t.type === 'income') income += t.amount; else expense += t.amount;
  }
  return { income, expense, balance: income - expense };
}

function expenseByCategory(key) {
  const map = new Map();
  for (const t of txOfMonth(key)) {
    if (t.type !== 'expense') continue;
    map.set(t.category, (map.get(t.category) || 0) + t.amount);
  }
  return Array.from(map, ([id, total]) => ({ cat: findCategory('expense', id), total }))
    .sort((a, b) => b.total - a.total);
}

function contributionsIn(prefix) {
  let total = 0;
  for (const i of state.investments) for (const c of (i.contributions || [])) if (c.date.startsWith(prefix)) total += c.amount;
  return Math.round(total * 100) / 100;
}

function goalBaseIn(prefix) {
  const cats = state.goal.categories || [];
  return state.transactions
    .filter((t) => t.type === 'income' && t.date.startsWith(prefix) && cats.includes(t.category))
    .reduce((s, t) => s + t.amount, 0);
}

const pctBR = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function renderGoalCard() {
  const g = state.goal;
  if (!g || !g.enabled) return '';
  const base = goalBaseIn(ui.month);
  const done = contributionsIn(ui.month);
  const minV = base * g.min / 100, maxV = base * g.max / 100;
  const pct = base > 0 ? done / base * 100 : 0;
  const catNames = (g.categories || []).map((id) => findCategory('income', id).name).join(' + ') || 'nenhuma receita';
  let status;
  if (base <= 0) status = `Lance seu <b>${esc(catNames)}</b> do mês como <b>Receita</b> para calcular a meta.`;
  else if (done >= maxV) status = `🎉 Meta máxima batida! Você investiu <b>${pctBR(pct)}%</b>.`;
  else if (done >= minV) status = `✅ Meta atingida: <b>${pctBR(pct)}%</b>. Faltam ${fmt(maxV - done)} para os ${g.max}%.`;
  else status = `Faltam <b>${fmt(minV - done)}</b> para chegar aos ${g.min}%.`;
  const fill = maxV > 0 ? Math.min(done / maxV * 100, 100) : 0;
  const mark = g.max > 0 ? g.min / g.max * 100 : 0;
  const color = done >= minV && base > 0 ? 'var(--income)' : 'var(--invest)';
  // acumulado do ano
  const year = ui.month.slice(0, 4);
  const yBase = goalBaseIn(year), yDone = contributionsIn(year);
  return `
    <section class="card">
      <h2>🎯 Meta de investimento (${g.min}–${g.max}%)</h2>
      <div class="stat-row"><span class="v inv">${fmt(done)}</span><span class="muted">investido no mês</span></div>
      <div class="hint">Meta do mês: <b>${fmt(minV)}</b> a <b>${fmt(maxV)}</b></div>
      <div class="bar" style="position:relative;height:12px;margin:10px 0 6px;overflow:visible">
        <span style="width:${fill.toFixed(1)}%;background:${color}"></span>
        <i style="position:absolute;left:${mark.toFixed(1)}%;top:-3px;bottom:-3px;width:2px;background:var(--text);opacity:.5"></i>
      </div>
      <div class="hint">${status}</div>
      <div class="hint" style="margin-top:4px">Base do mês: ${fmt(base)} (${esc(catNames)}).${yBase > 0 ? ` No ano: <b>${pctBR(yDone / yBase * 100)}%</b> investido (${fmt(yDone)}).` : ''}</div>
      <button class="btn secondary" type="button" data-action="add-contrib" style="margin-top:10px;padding:10px">➕ Registrar aporte</button>
    </section>`;
}

// Dividendos/rendimentos recebidos de um investimento (lançados como receita ligada a ele)
function dividendsOf(invId, prefix = '') {
  return state.transactions
    .filter((t) => t.type === 'income' && t.investmentId === invId && t.date.startsWith(prefix))
    .reduce((s, t) => s + t.amount, 0);
}

function investmentTotals() {
  let balance = 0, invested = 0, dividends = 0;
  for (const i of state.investments) {
    balance += i.balance || 0;
    invested += i.invested || 0;
    dividends += dividendsOf(i.id);
  }
  const appreciation = balance - invested;
  return { balance, invested, appreciation, dividends, gain: appreciation + dividends };
}

// ---------- Navegação ----------
const TITLES = { home: 'Visão geral', transactions: 'Lançamentos', investments: 'Investimentos', settings: 'Ajustes' };

function setTab(tab) {
  ui.tab = tab;
  $$('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  render();
  window.scrollTo(0, 0);
}

function render() {
  $('#page-title').textContent = TITLES[ui.tab];
  $('#month-nav').hidden = !(ui.tab === 'home' || ui.tab === 'transactions');
  $('#month-label').textContent = monthLabel(ui.month);
  $('#fab').hidden = ui.tab === 'settings';
  $('#fab').setAttribute('aria-label', ui.tab === 'investments' ? 'Novo investimento' : 'Novo lançamento');
  const view = $('#view');
  if (ui.tab === 'home') view.innerHTML = renderHome();
  else if (ui.tab === 'transactions') view.innerHTML = renderTransactions();
  else if (ui.tab === 'investments') view.innerHTML = renderInvestments();
  else view.innerHTML = renderSettings();
}

// ---------- Tela: Início ----------
function renderHome() {
  const tot = monthTotals(ui.month);
  const prev = monthTotals(shiftMonth(ui.month, -1));
  const inv = investmentTotals();
  const cats = expenseByCategory(ui.month);
  const recent = txOfMonth(ui.month)
    .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt))
    .slice(0, 5);

  let expenseCompare = '';
  if (prev.expense > 0) {
    const diff = ((tot.expense - prev.expense) / prev.expense) * 100;
    const cls = diff > 0 ? 'neg' : 'pos';
    expenseCompare = `<div class="hint" style="margin-top:6px">Gastos <span class="${cls}"><b class="${cls}">${diff > 0 ? '+' : ''}${diff.toFixed(0)}%</b></span> em relação ao mês anterior (${fmt(prev.expense)}).</div>`;
  }

  // Média diária de gastos (no mês atual, conta só até hoje)
  const [y, m] = ui.month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const isCurrent = ui.month === monthKey(new Date());
  const daysElapsed = isCurrent ? new Date().getDate() : daysInMonth;
  const daily = tot.expense / Math.max(daysElapsed, 1);

  return `
    <section class="card balance-card">
      <div class="label">Saldo do mês</div>
      <div class="big">${fmt(tot.balance)}</div>
      <div class="row">
        <div><small>Receitas</small><strong>${fmt(tot.income)}</strong></div>
        <div><small>Gastos</small><strong>${fmt(tot.expense)}</strong></div>
      </div>
    </section>

    ${renderGoalCard()}

    ${(() => {
      const end = shiftMonth(ui.month, 1) + '-01';
      const future = state.transactions.filter((t) => t.groupId && t.date >= end);
      if (!future.length) return '';
      const next = future.filter((t) => t.date.slice(0, 7) === shiftMonth(ui.month, 1)).reduce((s, t) => s + t.amount, 0);
      const total = future.reduce((s, t) => s + t.amount, 0);
      return `<section class="card"><h2>💳 Parcelas a vencer</h2>
        <div class="stat-row"><span class="v neg">${fmt(total)}</span><span class="muted">${future.length} parcela(s)</span></div>
        <div class="hint">Próximo mês: <b>${fmt(next)}</b> já comprometidos no cartão.</div></section>`;
    })()}

    <section class="card">
      <h2>Patrimônio investido</h2>
      <div class="stat-row">
        <span class="v inv">${fmt(inv.balance)}</span>
        ${state.investments.length ? `<span class="${inv.gain >= 0 ? 'pos' : 'neg'}">${inv.gain >= 0 ? '+' : ''}${fmt(inv.gain)}</span>` : ''}
      </div>
      <div class="hint">${state.investments.length
        ? `${state.investments.length} investimento(s). Rendimento total sobre ${fmt(inv.invested)} aplicados${inv.dividends ? `, sendo ${fmt(inv.dividends)} em dividendos` : ''}.`
        : 'Cadastre seus investimentos na aba <b>Investimentos</b>.'}</div>
    </section>

    <section class="card">
      <h2>Para onde foi o dinheiro</h2>
      ${cats.length ? renderDonut(cats, tot.expense) : `<div class="empty"><span class="big-emoji">🧾</span>Nenhum gasto neste mês ainda.<br>Toque no <b>+</b> para registrar.</div>`}
      ${tot.expense > 0 ? `<div class="hint" style="margin-top:10px">Média de <b>${fmt(daily)}</b> por dia.</div>` : ''}
      ${expenseCompare}
    </section>

    ${cats.length ? `
    <section class="card">
      <h2>Gastos por categoria</h2>
      <ul class="bar-list">
        ${cats.map((c) => `
          <li class="clickable" data-cat-filter="${esc(c.cat.id)}">
            <div class="top"><span>${c.cat.emoji} ${esc(c.cat.name)}</span><b>${fmt(c.total)}</b></div>
            <div class="bar"><span style="width:${(c.total / cats[0].total * 100).toFixed(1)}%;background:${c.cat.color}"></span></div>
          </li>`).join('')}
      </ul>
    </section>` : ''}

    <section class="card">
      <h2>Últimos lançamentos</h2>
      ${recent.length ? `<ul class="list">${recent.map(renderTxItem).join('')}</ul>` : `<div class="empty">Nada por aqui ainda.</div>`}
    </section>
  `;
}

function renderDonut(cats, total) {
  const r = 52, c = 2 * Math.PI * r;
  let offset = 0;
  const top = cats.slice(0, 6);
  const rest = cats.slice(6).reduce((s, x) => s + x.total, 0);
  const slices = rest > 0 ? [...top, { cat: { name: 'Demais', color: '#94a3b8', emoji: '' }, total: rest }] : top;
  const arcs = slices.map((s) => {
    const len = (s.total / total) * c;
    const el = `<circle r="${r}" cx="65" cy="65" fill="none" stroke="${s.cat.color}" stroke-width="22"
      stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 65 65)"/>`;
    offset += len;
    return el;
  }).join('');
  return `
    <div class="donut-wrap">
      <svg class="donut" viewBox="0 0 130 130" role="img" aria-label="Gráfico de gastos por categoria">${arcs}</svg>
      <ul class="legend">
        ${slices.map((s) => `
          <li><span class="dot" style="background:${s.cat.color}"></span>
          <span class="name">${esc(s.cat.name)}</span>
          <span class="pct">${(s.total / total * 100).toFixed(0)}%</span></li>`).join('')}
      </ul>
    </div>`;
}

function renderTxItem(t) {
  const cat = findCategory(t.type, t.category);
  const sign = t.type === 'income' ? '+' : '−';
  const cls = t.type === 'income' ? 'pos' : 'neg';
  const sub = [cat.name, t.payment, shortDate(t.date)].filter(Boolean).join(' · ');
  return `
    <li class="item clickable" data-tx="${esc(t.id)}">
      <div class="avatar" style="background:${cat.color}22">${cat.emoji}</div>
      <div class="main">
        <div class="title">${esc(t.description || cat.name)}</div>
        <div class="sub">${esc(sub)}</div>
      </div>
      <div class="amt ${cls}">${sign} ${fmt(t.amount)}</div>
    </li>`;
}

// ---------- Tela: Lançamentos ----------
function renderTransactions() {
  let list = txOfMonth(ui.month);
  if (ui.txFilter !== 'all') list = list.filter((t) => t.type === ui.txFilter);
  if (ui.txCategory) list = list.filter((t) => t.category === ui.txCategory);
  list.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));

  const total = list.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);

  const chips = [
    ['all', 'Todos'], ['expense', 'Gastos'], ['income', 'Receitas']
  ].map(([k, l]) => `<button class="chip ${ui.txFilter === k && !ui.txCategory ? 'active' : ''}" data-filter="${k}">${l}</button>`).join('');

  const catChip = ui.txCategory
    ? (() => { const c = findCategory('expense', ui.txCategory); return `<button class="chip active" data-filter="clear-cat">${c.emoji} ${esc(c.name)} ✕</button>`; })()
    : '';

  let body = '';
  if (!list.length) {
    body = `<div class="card empty"><span class="big-emoji">📭</span>Nenhum lançamento em ${monthLabel(ui.month)}.</div>`;
  } else {
    const groups = new Map();
    for (const t of list) {
      if (!groups.has(t.date)) groups.set(t.date, []);
      groups.get(t.date).push(t);
    }
    for (const [date, items] of groups) {
      body += `<div class="day-header">${dayLabel(date)}</div><section class="card" style="padding:4px 16px"><ul class="list">${items.map(renderTxItem).join('')}</ul></section>`;
    }
  }

  return `
    <div class="chips">${catChip}${chips}</div>
    <div class="hint" style="margin:0 4px 4px">${list.length} lançamento(s) · total <b class="${total >= 0 ? 'pos' : 'neg'}">${fmt(total)}</b></div>
    ${body}`;
}

// ---------- Tela: Investimentos ----------
function renderInvestments() {
  const inv = investmentTotals();
  const list = [...state.investments].sort((a, b) => (b.balance || 0) - (a.balance || 0));

  // Distribuição por tipo
  const byType = new Map();
  for (const i of list) byType.set(i.kind || 'Outro', (byType.get(i.kind || 'Outro') || 0) + (i.balance || 0));
  const typeColors = ['#2563eb', '#0d9488', '#7c3aed', '#f59e0b', '#ec4899', '#16a34a', '#ef4444', '#0891b2', '#a16207', '#64748b', '#475569'];
  const typeSlices = Array.from(byType, ([name, total], idx) => ({ cat: { name, color: typeColors[idx % typeColors.length] }, total }))
    .sort((a, b) => b.total - a.total);

  return `
    <section class="card balance-card" style="background:var(--invest)">
      <div class="label">Total investido hoje</div>
      <div class="big">${fmt(inv.balance)}</div>
      <div class="row">
        <div><small>Valor aplicado</small><strong>${fmt(inv.invested)}</strong></div>
        <div><small>Rendimento</small><strong>${inv.gain >= 0 ? '+' : ''}${fmt(inv.gain)}</strong></div>
      </div>
      ${inv.dividends ? `<div class="label" style="margin-top:10px;font-size:13px">Valorização ${inv.appreciation >= 0 ? '+' : ''}${fmt(inv.appreciation)} · Dividendos recebidos +${fmt(inv.dividends)}</div>` : ''}
    </section>

    ${typeSlices.length && inv.balance > 0 ? `<section class="card"><h2>Distribuição</h2>${renderDonut(typeSlices, inv.balance)}</section>` : ''}

    <button class="btn" type="button" data-action="add-contrib" style="margin:0 0 12px">➕ Registrar aporte</button>

    <section class="card">
      <h2>Meus investimentos</h2>
      ${list.length ? `<ul class="list">${list.map((i) => {
        const divs = dividendsOf(i.id);
        const gain = (i.balance || 0) - (i.invested || 0) + divs;
        const pct = i.invested ? (gain / i.invested * 100) : 0;
        const last = divs ? `${fmt(divs)} em dividendos` : (i.updatedAt ? `atualizado ${shortDate(i.updatedAt)}` : '');
        return `
          <li class="item clickable" data-inv="${esc(i.id)}">
            <div class="avatar">📈</div>
            <div class="main">
              <div class="title">${esc(i.name)}</div>
              <div class="sub">${esc([i.kind, last].filter(Boolean).join(' · '))}</div>
            </div>
            <div class="amt">${fmt(i.balance)}
              ${i.invested ? `<small class="${gain >= 0 ? 'pos' : 'neg'}">${gain >= 0 ? '+' : ''}${pct.toFixed(1)}%</small>` : ''}
            </div>
          </li>`;
      }).join('')}</ul>`
        : `<div class="empty"><span class="big-emoji">🌱</span>Nenhum investimento cadastrado.<br>Toque no <b>+</b> para adicionar.</div>`}
    </section>
    <p class="hint" style="padding:0 4px">Dica: uma vez por mês, abra cada investimento e atualize o <b>saldo atual</b> com o valor que aparece no app do seu banco ou corretora. O app guarda o histórico.</p>
  `;
}

// ---------- Tela: Ajustes ----------
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function renderSettings() {
  const nTx = state.transactions.length;
  const nInv = state.investments.length;
  return `
    ${isStandalone() ? '' : `
    <section class="card">
      <h2>📲 Instalar no iPhone</h2>
      <p class="hint">1. Abra este endereço no <b>Safari</b>.<br>
      2. Toque no botão <b>Compartilhar</b> (quadrado com seta para cima).<br>
      3. Escolha <b>Adicionar à Tela de Início</b> e confirme.<br>
      O app passa a abrir em tela cheia, como um aplicativo, e funciona sem internet.</p>
    </section>`}

    <section class="card">
      <h2>☁️ Backup automático na nuvem</h2>
      <div class="hint" id="sync-status">${syncStatusHtml()}</div>
      <button class="settings-item" data-action="sync-setup"><span>${syncEnabled() ? '⚙️ Configurar backup no GitHub' : '🔗 Ligar backup no GitHub'}</span><span class="chev">›</span></button>
      ${syncEnabled() ? `<button class="settings-item" data-action="sync-now"><span>🔄 Sincronizar agora</span><span class="chev">›</span></button>` : ''}
    </section>

    <section class="card">
      <h2>Backup manual em arquivo</h2>
      <p class="hint" style="margin-top:0">Gera um arquivo que você pode salvar no iCloud Drive como cópia extra.</p>
      <button class="settings-item" data-action="export-json"><span>💾 Fazer backup (arquivo .json)</span><span class="chev">›</span></button>
      <button class="settings-item" data-action="import-merge"><span>➕ Importar lançamentos (soma aos atuais)</span><span class="chev">›</span></button>
      <button class="settings-item" data-action="import-json"><span>📥 Restaurar backup (substitui tudo)</span><span class="chev">›</span></button>
      <button class="settings-item" data-action="export-csv"><span>📊 Exportar lançamentos para planilha (.csv)</span><span class="chev">›</span></button>
      <input type="file" id="import-file" accept="application/json,.json" hidden>
      <input type="file" id="merge-file" accept="application/json,.json" hidden>
    </section>

    <section class="card">
      <h2>🎯 Meta de investimento</h2>
      <div class="hint">${state.goal.enabled ? `Investir de <b>${state.goal.min}% a ${state.goal.max}%</b> de ${esc((state.goal.categories || []).map((id) => findCategory('income', id).name).join(' + ') || '—')}.` : 'Desligada.'}</div>
      <button class="settings-item" data-action="goal-setup"><span>⚙️ Ajustar meta</span><span class="chev">›</span></button>
    </section>

    <section class="card">
      <h2>Categorias</h2>
      <button class="settings-item" data-action="add-category"><span>➕ Nova categoria</span><span class="chev">›</span></button>
      <div class="hint" style="margin-top:6px">Gastos: ${state.categories.expense.map((c) => c.emoji + ' ' + esc(c.name)).join(', ')}</div>
      <div class="hint" style="margin-top:6px">Receitas: ${state.categories.income.map((c) => c.emoji + ' ' + esc(c.name)).join(', ')}</div>
    </section>

    <section class="card">
      <h2>Sobre</h2>
      <div class="hint">${nTx} lançamento(s) e ${nInv} investimento(s) guardados neste aparelho.<br>Versão ${APP_VERSION}</div>
      <button class="settings-item danger" data-action="reset"><span>🗑️ Apagar todos os dados</span><span class="chev">›</span></button>
    </section>
  `;
}

// ---------- Folha (modal) ----------
function openSheet(html) {
  const sheet = $('#sheet');
  sheet.innerHTML = `<div class="grabber"></div>${html}`;
  sheet.hidden = false;
  $('#sheet-backdrop').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeSheet() {
  $('#sheet').hidden = true;
  $('#sheet-backdrop').hidden = true;
  $('#sheet').innerHTML = '';
  document.body.style.overflow = '';
}

// Formulário de lançamento (novo ou edição)
function openTxForm(existing, presetType) {
  const t = existing || { type: presetType || 'expense', amount: '', description: '', category: null, date: todayISO(), payment: 'Pix' };
  let type = t.type;
  let category = t.category;

  const draw = () => {
    const cats = state.categories[type];
    if (!cats.some((c) => c.id === category)) category = null;
    openSheet(`
      <h3>${existing ? 'Editar lançamento' : 'Novo lançamento'}</h3>
      <div class="seg">
        <button type="button" class="expense ${type === 'expense' ? 'active' : ''}" data-type="expense">Gasto</button>
        <button type="button" class="income ${type === 'income' ? 'active' : ''}" data-type="income">Receita</button>
      </div>
      <form id="tx-form" autocomplete="off">
        <div class="field">
          <label for="f-amount">Valor (R$)</label>
          <input id="f-amount" class="amount" inputmode="decimal" placeholder="0,00" value="${esc(moneyInputValue(t.amount))}" required>
        </div>
        <div class="field">
          <label for="f-desc">${type === 'expense' ? 'Onde / com o quê' : 'Descrição'}</label>
          <input id="f-desc" placeholder="${type === 'expense' ? 'Ex.: Padaria, Uber, Netflix' : 'Ex.: Salário empresa X'}" value="${esc(t.description)}" maxlength="80">
        </div>
        <div class="field">
          <label>Categoria</label>
          <div class="cat-grid">
            ${cats.map((c) => `<button type="button" class="cat-btn ${c.id === category ? 'active' : ''}" data-cat="${esc(c.id)}"><span class="e">${c.emoji}</span>${esc(c.name)}</button>`).join('')}
          </div>
        </div>
        ${type === 'income' ? `
        <div class="field" id="div-field" ${category === 'rendimentos' ? '' : 'hidden'}>
          <label for="f-inv">De qual investimento?</label>
          ${state.investments.length ? `
          <select id="f-inv">
            <option value="">Nenhum / não sei</option>
            ${[...state.investments].sort((a, b) => a.name.localeCompare(b.name)).map((i) => `<option value="${esc(i.id)}" ${i.id === t.investmentId ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}
          </select>
          <div class="hint" style="margin-top:6px">Soma no <b>rendimento</b> desse investimento. O valor aplicado só muda se você registrar um aporte.</div>`
          : `<div class="hint">Cadastre seus investimentos na aba <b>Investimentos</b> para ligar o dividendo a eles.</div>`}
        </div>` : ''}
        <div class="field-row">
          <div class="field">
            <label for="f-date">Data</label>
            <input id="f-date" type="date" value="${esc(t.date)}" required>
          </div>
          ${type === 'expense' ? `
          <div class="field">
            <label for="f-pay">Pagamento</label>
            <select id="f-pay">${PAYMENT_METHODS.map((p) => `<option ${p === t.payment ? 'selected' : ''}>${p}</option>`).join('')}</select>
          </div>` : ''}
        </div>
        ${type === 'expense' && !existing ? `
        <div class="field" id="inst-field" ${t.payment === 'Crédito' ? '' : 'hidden'}>
          <label for="f-inst">Parcelas</label>
          <select id="f-inst">${Array.from({ length: 24 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === (t.installments || 1) ? 'selected' : ''}>${n === 1 ? 'À vista (1x)' : n + 'x'}</option>`).join('')}</select>
          <div class="hint" id="inst-hint" style="margin-top:6px"></div>
        </div>` : ''}
        ${existing && existing.installmentOf ? `<p class="hint">Parcela ${existing.installment} de ${existing.installmentOf} de uma compra parcelada.</p>` : ''}
        <button class="btn" type="submit">Salvar</button>
        ${existing ? `<button class="btn danger" type="button" id="tx-delete">Excluir lançamento</button>` : ''}
        <button class="btn secondary" type="button" data-close>Cancelar</button>
      </form>
    `);

    // Guarda o que já foi digitado antes de redesenhar
    const keep = () => {
      t.amount = $('#f-amount').value;
      t.description = $('#f-desc').value;
      t.date = $('#f-date').value;
      if ($('#f-pay')) t.payment = $('#f-pay').value;
      t.investmentId = $('#f-inv') && category === 'rendimentos' ? $('#f-inv').value : '';
      t.installments = $('#f-inst') && t.payment === 'Crédito' ? parseInt($('#f-inst').value, 10) : 1;
    };

    // Mostra o campo de parcelas só para pagamento no crédito
    const updateInst = () => {
      const f = $('#inst-field');
      if (!f) return;
      f.hidden = $('#f-pay').value !== 'Crédito';
      const n = parseInt($('#f-inst').value, 10);
      const total = parseMoney($('#f-amount').value);
      $('#inst-hint').innerHTML = n > 1
        ? (total > 0 ? `Informe o <b>valor total</b> da compra. Ficam <b>${n}x de ${fmt(Math.floor(total / n * 100) / 100)}</b>, uma em cada mês a partir da data escolhida.` : 'Informe o <b>valor total</b> da compra. O app divide e lança uma parcela por mês.')
        : '';
    };
    if ($('#inst-field')) {
      $('#f-pay').addEventListener('change', updateInst);
      $('#f-inst').addEventListener('change', updateInst);
      $('#f-amount').addEventListener('input', updateInst);
      updateInst();
    }

    $$('#sheet .seg button').forEach((b) => b.addEventListener('click', () => {
      keep();
      type = b.dataset.type;
      draw();
    }));
    $$('#sheet .cat-btn').forEach((b) => b.addEventListener('click', () => {
      category = b.dataset.cat;
      $$('#sheet .cat-btn').forEach((x) => x.classList.toggle('active', x === b));
      if ($('#div-field')) $('#div-field').hidden = category !== 'rendimentos';
    }));
    $('#tx-form').addEventListener('submit', (e) => {
      e.preventDefault();
      keep();
      const amount = parseMoney(t.amount);
      if (!(amount > 0)) { toast('Informe um valor maior que zero'); $('#f-amount').focus(); return; }
      if (!category) { toast('Escolha uma categoria'); return; }
      if (!t.date) { toast('Informe a data'); return; }
      const n = !existing && type === 'expense' ? (t.installments || 1) : 1;
      if (n > 1) {
        const cents = Math.round(amount * 100);
        const base = Math.floor(cents / n);
        const groupId = uid();
        const desc = (t.description || '').trim() || findCategory('expense', category).name;
        const [y, m, d] = t.date.split('-').map(Number);
        for (let i = 0; i < n; i++) {
          const last = new Date(y, m - 1 + i + 1, 0).getDate();
          const dt = new Date(y, m - 1 + i, Math.min(d, last));
          state.transactions.push({
            id: uid() + i, type, category, payment: t.payment,
            amount: (i === n - 1 ? cents - base * (n - 1) : base) / 100,
            description: `${desc} (${i + 1}/${n})`,
            date: dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()),
            groupId, installment: i + 1, installmentOf: n, totalAmount: amount,
            createdAt: new Date().toISOString()
          });
        }
        save(); closeSheet(); ui.month = t.date.slice(0, 7); render();
        toast(`Compra lançada em ${n} parcelas`);
        return;
      }
      const linkedInv = type === 'income' && t.investmentId ? state.investments.find((i) => i.id === t.investmentId) : null;
      const record = {
        ...(existing || {}),
        id: existing ? existing.id : uid(),
        type,
        amount,
        investmentId: linkedInv ? linkedInv.id : undefined,
        description: (t.description || '').trim() || (linkedInv ? `Dividendos ${linkedInv.name}` : ''),
        category,
        date: t.date,
        payment: type === 'expense' ? t.payment : undefined,
        createdAt: existing ? existing.createdAt : new Date().toISOString()
      };
      if (existing) {
        state.transactions = state.transactions.map((x) => x.id === existing.id ? record : x);
      } else {
        state.transactions.push(record);
      }
      save();
      closeSheet();
      ui.month = record.date.slice(0, 7);
      render();
      toast(existing ? 'Lançamento atualizado' : (type === 'expense' ? 'Gasto registrado' : 'Receita registrada'));
    });
    if (existing) {
      $('#tx-delete').addEventListener('click', () => {
        if (existing.groupId) {
          const others = state.transactions.filter((x) => x.groupId === existing.groupId).length;
          if (others > 1 && confirm(`Esta é uma compra parcelada. Excluir TODAS as ${others} parcelas?\n\nOK = todas as parcelas\nCancelar = escolher só esta`)) {
            state.transactions = state.transactions.filter((x) => x.groupId !== existing.groupId);
            save(); closeSheet(); render(); toast('Parcelas excluídas');
            return;
          }
        }
        if (!confirm('Excluir este lançamento?')) return;
        state.transactions = state.transactions.filter((x) => x.id !== existing.id);
        save(); closeSheet(); render(); toast('Lançamento excluído');
      });
    }
    if (!existing) setTimeout(() => $('#f-amount') && $('#f-amount').focus(), 50);
  };
  draw();
}

// Formulário de investimento
function openInvForm(existing) {
  const i = existing || { name: '', kind: 'CDB', invested: '', balance: '', history: [] };
  const hist = (i.history || []).slice(-6).reverse();
  openSheet(`
    <h3>${existing ? esc(existing.name) : 'Novo investimento'}</h3>
    <form id="inv-form" autocomplete="off">
      <div class="field">
        <label for="i-name">Nome</label>
        <input id="i-name" placeholder="Ex.: CDB Nubank, Tesouro Selic 2029" value="${esc(i.name)}" maxlength="60" required>
      </div>
      <div class="field">
        <label for="i-kind">Tipo</label>
        <select id="i-kind">${INVESTMENT_TYPES.map((k) => `<option ${k === i.kind ? 'selected' : ''}>${k}</option>`).join('')}</select>
      </div>
      <div class="field-row">
        <div class="field">
          <label for="i-invested">Quanto você aplicou</label>
          <input id="i-invested" inputmode="decimal" placeholder="0,00" value="${esc(moneyInputValue(i.invested))}">
        </div>
        <div class="field">
          <label for="i-balance">Saldo atual</label>
          <input id="i-balance" inputmode="decimal" placeholder="0,00" value="${esc(moneyInputValue(i.balance))}" required>
        </div>
      </div>
      ${existing ? `
      <div class="field">
        <label for="i-add">Fez um novo aporte? (opcional)</label>
        <input id="i-add" inputmode="decimal" placeholder="Valor a somar no aplicado e no saldo">
      </div>` : `
      <label class="hint" style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
        <input type="checkbox" id="i-new-contrib" style="width:20px;height:20px"> O valor aplicado foi investido este mês (conta na meta)
      </label>`}
      <button class="btn" type="submit">Salvar</button>
      ${existing ? `<button class="btn danger" type="button" id="inv-delete">Excluir investimento</button>` : ''}
      <button class="btn secondary" type="button" data-close>Cancelar</button>
    </form>
    ${existing && dividendsOf(existing.id) ? `
      <h3 style="margin-top:18px;font-size:16px">Dividendos recebidos · ${fmt(dividendsOf(existing.id))}</h3>
      <p class="hint" style="margin:0">Este ano: ${fmt(dividendsOf(existing.id, todayISO().slice(0, 4)))}. Entram no rendimento, não no valor aplicado.</p>
      <ul class="list">${state.transactions.filter((t) => t.type === 'income' && t.investmentId === existing.id)
        .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12)
        .map((t) => `<li class="item"><div class="main"><div class="sub">${shortDate(t.date)}/${t.date.slice(2, 4)}</div></div><div class="amt pos">+ ${fmt(t.amount)}</div></li>`).join('')}</ul>` : ''}
    ${(i.contributions || []).length ? `
      <h3 style="margin-top:18px;font-size:16px">Aportes</h3>
      <ul class="list">${[...i.contributions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12).map((c) => `
        <li class="item"><div class="main"><div class="sub">${shortDate(c.date)}/${c.date.slice(2, 4)}</div></div>
        <div class="amt pos">+ ${fmt(c.amount)}</div>
        <button type="button" class="icon-btn" data-del-contrib="${esc(c.id)}" aria-label="Excluir aporte" style="font-size:16px">✕</button></li>`).join('')}</ul>` : ''}
    ${hist.length ? `
      <h3 style="margin-top:18px;font-size:16px">Histórico do saldo</h3>
      <ul class="list">${hist.map((h) => `<li class="item"><div class="main"><div class="sub">${shortDate(h.date)}/${h.date.slice(2, 4)}</div></div><div class="amt">${fmt(h.balance)}</div></li>`).join('')}</ul>` : ''}
  `);

  $('#inv-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#i-name').value.trim();
    let invested = parseMoney($('#i-invested').value || '0');
    let balance = parseMoney($('#i-balance').value);
    const add = existing ? parseMoney($('#i-add').value || '0') : 0;
    if (!name) { toast('Dê um nome ao investimento'); return; }
    if (!(balance >= 0)) { toast('Informe o saldo atual'); return; }
    if (!(invested >= 0)) invested = 0;
    if (add > 0) { invested += add; balance += add; }
    const today = todayISO();
    const history = [...(i.history || [])];
    if (!history.length || history[history.length - 1].balance !== balance) {
      // um registro por dia: substitui se já houver um de hoje
      if (history.length && history[history.length - 1].date === today) history.pop();
      history.push({ date: today, balance });
    }
    const contributions = [...(i.contributions || [])];
    if (add > 0) contributions.push({ id: uid(), date: today, amount: add });
    if (!existing && $('#i-new-contrib').checked && invested > 0) contributions.push({ id: uid(), date: today, amount: Math.round(invested * 100) / 100 });
    const record = {
      ...(existing || {}),
      contributions,
      id: existing ? existing.id : uid(),
      name, kind: $('#i-kind').value,
      invested: Math.round(invested * 100) / 100,
      balance: Math.round(balance * 100) / 100,
      history,
      updatedAt: today,
      createdAt: existing ? existing.createdAt : new Date().toISOString()
    };
    if (existing) state.investments = state.investments.map((x) => x.id === existing.id ? record : x);
    else state.investments.push(record);
    save(); closeSheet(); render();
    toast(existing ? 'Investimento atualizado' : 'Investimento adicionado');
  });
  $$('#sheet [data-del-contrib]').forEach((b) => b.addEventListener('click', () => {
    const inv = state.investments.find((x) => x.id === existing.id);
    const c = (inv.contributions || []).find((x) => x.id === b.dataset.delContrib);
    if (!c || !confirm(`Excluir o aporte de ${fmt(c.amount)}? O valor sai também do aplicado e do saldo.`)) return;
    inv.contributions = inv.contributions.filter((x) => x.id !== c.id);
    inv.invested = Math.max(0, Math.round((inv.invested - c.amount) * 100) / 100);
    inv.balance = Math.max(0, Math.round((inv.balance - c.amount) * 100) / 100);
    save(); render(); openInvForm(inv); toast('Aporte excluído');
  }));
  if (existing) {
    $('#inv-delete').addEventListener('click', () => {
      if (!confirm('Excluir este investimento?')) return;
      state.investments = state.investments.filter((x) => x.id !== existing.id);
      save(); closeSheet(); render(); toast('Investimento excluído');
    });
  }
}

function openContribForm() {
  if (!state.investments.length) {
    toast('Cadastre primeiro onde você investe');
    openInvForm(null);
    return;
  }
  const g = state.goal;
  const base = goalBaseIn(ui.month), done = contributionsIn(ui.month);
  const missing = Math.max(0, base * g.min / 100 - done);
  const list = [...state.investments].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  openSheet(`
    <h3>Registrar aporte</h3>
    ${g.enabled && missing > 0 ? `<p class="hint" style="margin-top:0">Para bater ${g.min}% este mês faltam <b>${fmt(missing)}</b>.</p>` : ''}
    <form id="contrib-form" autocomplete="off">
      <div class="field">
        <label for="c-amount">Valor investido (R$)</label>
        <input id="c-amount" class="amount" inputmode="decimal" placeholder="0,00" value="${missing > 0 ? esc(moneyInputValue(missing)) : ''}" required>
      </div>
      <div class="field">
        <label for="c-inv">Onde</label>
        <select id="c-inv">${list.map((i) => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
      </div>
      <div class="field">
        <label for="c-date">Data</label>
        <input id="c-date" type="date" value="${todayISO()}" required>
      </div>
      <button class="btn" type="submit">Salvar aporte</button>
      <button class="btn secondary" type="button" data-close>Cancelar</button>
    </form>
  `);
  $('#contrib-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseMoney($('#c-amount').value);
    const date = $('#c-date').value;
    if (!(amount > 0)) { toast('Informe o valor'); return; }
    if (!date) { toast('Informe a data'); return; }
    const inv = state.investments.find((x) => x.id === $('#c-inv').value);
    inv.contributions = [...(inv.contributions || []), { id: uid(), date, amount }];
    inv.invested = Math.round(((inv.invested || 0) + amount) * 100) / 100;
    inv.balance = Math.round(((inv.balance || 0) + amount) * 100) / 100;
    inv.history = [...(inv.history || []), { date: todayISO(), balance: inv.balance }];
    inv.updatedAt = todayISO();
    save(); closeSheet(); ui.month = date.slice(0, 7); render();
    toast('Aporte registrado');
  });
}

function openGoalForm() {
  const g = state.goal;
  openSheet(`
    <h3>Meta de investimento</h3>
    <p class="hint" style="margin-top:0">Quanto das suas receitas você quer investir por mês. A meta é calculada sobre as receitas marcadas abaixo, e os aportes que você registra contam como investido.</p>
    <form id="goal-form">
      <label class="hint" style="display:flex;gap:8px;align-items:center;margin-bottom:12px">
        <input type="checkbox" id="g-enabled" ${g.enabled ? 'checked' : ''} style="width:20px;height:20px"> Mostrar a meta na tela inicial
      </label>
      <div class="field-row">
        <div class="field"><label for="g-min">Mínimo (%)</label><input id="g-min" inputmode="decimal" value="${g.min}"></div>
        <div class="field"><label for="g-max">Ideal (%)</label><input id="g-max" inputmode="decimal" value="${g.max}"></div>
      </div>
      <div class="field">
        <label>Calcular sobre</label>
        ${state.categories.income.map((c) => `
          <label class="hint" style="display:flex;gap:8px;align-items:center;padding:4px 0">
            <input type="checkbox" name="g-cat" value="${esc(c.id)}" ${(g.categories || []).includes(c.id) ? 'checked' : ''} style="width:20px;height:20px"> ${c.emoji} ${esc(c.name)}
          </label>`).join('')}
      </div>
      <button class="btn" type="submit">Salvar meta</button>
      <button class="btn secondary" type="button" data-close>Cancelar</button>
    </form>
  `);
  $('#goal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    let min = parseMoney($('#g-min').value), max = parseMoney($('#g-max').value);
    if (!(min >= 0 && min <= 100) || !(max >= 0 && max <= 100)) { toast('Use porcentagens entre 0 e 100'); return; }
    if (max < min) [min, max] = [max, min];
    state.goal = {
      enabled: $('#g-enabled').checked, min, max,
      categories: $$('#sheet input[name=g-cat]:checked').map((x) => x.value)
    };
    save(); closeSheet(); render(); toast('Meta salva');
  });
}

function openCategoryForm() {
  openSheet(`
    <h3>Nova categoria</h3>
    <form id="cat-form" autocomplete="off">
      <div class="seg">
        <button type="button" class="expense active" data-ctype="expense">Gasto</button>
        <button type="button" class="income" data-ctype="income">Receita</button>
      </div>
      <div class="field-row">
        <div class="field" style="flex:0 0 80px">
          <label for="c-emoji">Ícone</label>
          <input id="c-emoji" value="⭐" maxlength="4" style="text-align:center;font-size:22px">
        </div>
        <div class="field">
          <label for="c-name">Nome</label>
          <input id="c-name" placeholder="Ex.: Academia" maxlength="24" required>
        </div>
      </div>
      <button class="btn" type="submit">Adicionar</button>
      <button class="btn secondary" type="button" data-close>Cancelar</button>
    </form>
  `);
  let ctype = 'expense';
  $$('#sheet [data-ctype]').forEach((b) => b.addEventListener('click', () => {
    ctype = b.dataset.ctype;
    $$('#sheet [data-ctype]').forEach((x) => x.classList.toggle('active', x === b));
  }));
  $('#cat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#c-name').value.trim();
    if (!name) return;
    const list = state.categories[ctype];
    list.push({ id: 'c-' + uid(), name, emoji: $('#c-emoji').value.trim() || '⭐', color: EXTRA_COLORS[list.length % EXTRA_COLORS.length] });
    save(); closeSheet(); render(); toast('Categoria criada');
  });
}

// ---------- Backup ----------
async function shareOrDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const file = new File([blob], filename, { type: mime });
  // No iPhone, o menu de compartilhar permite salvar em Arquivos/iCloud
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportJSON() {
  const data = JSON.stringify({ app: 'minhas-financas', exportedAt: new Date().toISOString(), ...state }, null, 2);
  shareOrDownload(`financas-backup-${todayISO()}.json`, data, 'application/json');
}

function exportCSV() {
  const rows = [['Data', 'Tipo', 'Categoria', 'Descrição', 'Pagamento', 'Valor']];
  const sorted = [...state.transactions].sort((a, b) => a.date.localeCompare(b.date));
  for (const t of sorted) {
    rows.push([
      t.date, t.type === 'income' ? 'Receita' : 'Gasto', findCategory(t.type, t.category).name,
      t.description || '', t.payment || '', (t.type === 'income' ? t.amount : -t.amount).toFixed(2).replace('.', ',')
    ]);
  }
  const csv = '﻿' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
  shareOrDownload(`financas-lancamentos-${todayISO()}.csv`, csv, 'text/csv');
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || !Array.isArray(data.transactions)) throw new Error('formato');
      if (!confirm(`Restaurar backup com ${data.transactions.length} lançamento(s)? Os dados atuais serão substituídos.`)) return;
      state = normalizeState(data);
      save(); render(); toast('Backup restaurado');
    } catch (e) {
      alert('Não consegui ler este arquivo. Ele precisa ser um backup gerado por este app.');
    }
  };
  reader.readAsText(file);
}

// ---------- Backup automático no GitHub (repositório privado) ----------
const SYNC_KEY = 'financas.sync';
let sync = loadSync();
let pushTimer = null;
let syncing = false;

function loadSync() {
  try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) { return {}; }
}
function saveSync() { localStorage.setItem(SYNC_KEY, JSON.stringify(sync)); }
function syncEnabled() { return !!(sync.owner && sync.repo && sync.token); }
function syncPath() { return sync.path || 'dados/financas.json'; }

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function gh(path, opts = {}) {
  const res = await fetch('https://api.github.com' + path, {
    ...opts,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + sync.token,
      ...(opts.body ? { 'Content-Type': 'application/json' } : {})
    },
    cache: 'no-store'
  });
  return res;
}

function contentsUrl() {
  return `/repos/${encodeURIComponent(sync.owner)}/${encodeURIComponent(sync.repo)}/contents/${syncPath().split('/').map(encodeURIComponent).join('/')}`;
}

async function fetchRemote() {
  const res = await gh(contentsUrl());
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('GitHub respondeu ' + res.status);
  const j = await res.json();
  let text;
  if (j.content) text = b64decode(j.content);
  else {
    // arquivos grandes (>1 MB) vêm sem conteúdo: baixa pelo blob
    const r2 = await gh(`/repos/${encodeURIComponent(sync.owner)}/${encodeURIComponent(sync.repo)}/git/blobs/${j.sha}`);
    text = b64decode((await r2.json()).content);
  }
  return { sha: j.sha, data: JSON.parse(text) };
}

async function pushRemote(sha) {
  const body = {
    message: `Backup ${new Date().toLocaleString('pt-BR')}`,
    content: b64encode(JSON.stringify({ app: 'minhas-financas', ...state }, null, 1)),
    ...(sha ? { sha } : {})
  };
  const res = await gh(contentsUrl(), { method: 'PUT', body: JSON.stringify(body) });
  if (!res.ok) { const err = new Error('GitHub respondeu ' + res.status); err.status = res.status; throw err; }
  const j = await res.json();
  return j.content.sha;
}

function setSyncStatus(msg, ok) {
  sync.lastStatus = msg;
  sync.lastOk = !!ok;
  if (ok) sync.lastSyncAt = new Date().toISOString();
  saveSync();
  const el = $('#sync-status');
  if (el) el.innerHTML = syncStatusHtml();
}

function syncStatusHtml() {
  if (!syncEnabled()) return 'Desligado. Seus dados estão só neste aparelho.';
  const when = sync.lastSyncAt ? new Date(sync.lastSyncAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca';
  return `${sync.lastOk === false ? '⚠️ ' + esc(sync.lastStatus || 'Erro') + '<br>' : '✅ '}Último backup: <b>${when}</b><br><span class="muted">${esc(sync.owner)}/${esc(sync.repo)}</span>`;
}

function schedulePush() {
  if (!syncEnabled()) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => syncNow({ quiet: true }), 1500);
}

// Sincroniza: o lado com a alteração mais recente vence.
async function syncNow({ quiet = false } = {}) {
  if (!syncEnabled() || syncing) return;
  if (!navigator.onLine) { setSyncStatus('Sem internet. O backup será feito quando voltar.', false); return; }
  syncing = true;
  try {
    const remote = await fetchRemote();
    const localTime = state.updatedAt || '';
    const remoteTime = remote && remote.data && remote.data.updatedAt || '';
    if (remote && remoteTime > localTime) {
      state = normalizeState(remote.data);
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      render();
      if (!quiet) toast('Dados recuperados da nuvem');
      setSyncStatus('ok', true);
    } else if (!remote || localTime > remoteTime) {
      await pushRemote(remote && remote.sha);
      setSyncStatus('ok', true);
      if (!quiet) toast('Backup feito');
    } else {
      setSyncStatus('ok', true);
      if (!quiet) toast('Tudo em dia');
    }
  } catch (e) {
    console.warn('sync', e);
    const msg = e.status === 401 || /401/.test(e.message) ? 'Chave de acesso inválida ou expirada.'
      : /403|404/.test(e.message) ? 'Sem permissão no repositório. Confira a chave.'
      : 'Falha no backup: ' + e.message;
    setSyncStatus(msg, false);
    if (!quiet) toast(msg);
  } finally {
    syncing = false;
  }
}

function openSyncForm() {
  openSheet(`
    <h3>Backup automático no GitHub</h3>
    <p class="hint" style="margin-top:0">O app guarda uma cópia dos seus dados num <b>repositório privado</b> seu, a cada alteração. Se trocar de celular ou apagar o app, é só conectar de novo que tudo volta.</p>
    <details class="hint" style="margin-bottom:12px">
      <summary><b>Como criar a chave de acesso (uma vez só)</b></summary>
      <ol style="padding-left:18px;margin:8px 0">
        <li>No GitHub, crie um repositório <b>privado</b> vazio, por exemplo <b>financas-dados</b>.</li>
        <li>Abra <b>github.com/settings/personal-access-tokens/new</b> (Fine-grained token).</li>
        <li>Em <i>Repository access</i>, escolha <b>Only select repositories</b> e marque só o repositório de dados.</li>
        <li>Em <i>Permissions</i> → <i>Repository permissions</i>, ponha <b>Contents</b> em <b>Read and write</b>.</li>
        <li>Escolha a validade (até 1 ano), gere a chave e cole abaixo.</li>
      </ol>
      A chave fica guardada só neste aparelho e dá acesso apenas a esse repositório.
    </details>
    <form id="sync-form" autocomplete="off">
      <div class="field-row">
        <div class="field"><label for="s-owner">Seu usuário GitHub</label><input id="s-owner" value="${esc(sync.owner || '')}" autocapitalize="off" autocorrect="off" spellcheck="false" required></div>
        <div class="field"><label for="s-repo">Repositório</label><input id="s-repo" value="${esc(sync.repo || 'financas-dados')}" autocapitalize="off" autocorrect="off" spellcheck="false" required></div>
      </div>
      <div class="field"><label for="s-token">Chave de acesso (token)</label><input id="s-token" type="password" value="${esc(sync.token || '')}" placeholder="github_pat_..." autocapitalize="off" autocorrect="off" spellcheck="false" required></div>
      <div class="hint neg" id="sync-error" hidden style="margin-bottom:8px"></div>
      <button class="btn" type="submit">Conectar e fazer backup</button>
      ${syncEnabled() ? `<button class="btn danger" type="button" id="sync-off">Desligar backup automático</button>` : ''}
      <button class="btn secondary" type="button" data-close>Cancelar</button>
    </form>
  `);
  $('#sync-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Conectando...';
    const prev = { ...sync };
    // o teclado do iPhone às vezes troca letras (ex.: "finanças"): normaliza
    const clean = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '').replace(/^@/, '').replace(/^https?:\/\/github\.com\//i, '');
    sync.owner = clean($('#s-owner').value).split('/')[0].toLowerCase();
    sync.repo = clean($('#s-repo').value).split('/').pop().toLowerCase();
    sync.token = $('#s-token').value.replace(/\s+/g, '');
    const errBox = $('#sync-error');
    errBox.hidden = true;
    try {
      let res;
      try {
        res = await gh(`/repos/${encodeURIComponent(sync.owner)}/${encodeURIComponent(sync.repo)}`);
      } catch (netErr) {
        throw new Error('Não consegui falar com o GitHub. Confira a internet e tente de novo. (' + netErr.message + ')');
      }
      if (res.status === 401) throw new Error('A chave foi recusada pelo GitHub (inválida ou expirada). Gere uma nova e cole de novo. (erro 401)');
      if (res.status === 404 || res.status === 403) throw new Error(`O GitHub não mostrou o repositório "${sync.owner}/${sync.repo}" para esta chave. Confira o nome e se, ao criar a chave, você marcou "Only select repositories" com financas-dados. (erro ${res.status})`);
      if (!res.ok) throw new Error('O GitHub respondeu com erro ' + res.status + '.');
      const repo = await res.json();
      if (!repo.private && !confirm('Atenção: este repositório é PÚBLICO e qualquer pessoa poderia ver seus dados. Continuar mesmo assim?')) {
        throw new Error('Use um repositório privado.');
      }
      // testa escrita antes de confirmar
      const remote = await fetchRemote().catch((e2) => { throw new Error('A chave lê o repositório mas não consegue abrir os dados. (' + e2.message + ')'); });
      if (!remote || (state.updatedAt || '') >= (remote.data.updatedAt || '')) {
        try { await pushRemote(remote && remote.sha); }
        catch (e3) {
          throw new Error(e3.status === 403
            ? 'A chave só tem permissão de leitura. Edite a chave no GitHub e em Permissions coloque Contents como "Read and write". (erro 403)'
            : 'Não consegui salvar no repositório. (' + e3.message + ')');
        }
        if (!state.updatedAt) { state.updatedAt = new Date().toISOString(); localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
      }
      saveSync();
      closeSheet();
      await syncNow();
      render();
      toast('Backup conectado!');
    } catch (err) {
      sync = prev;
      errBox.textContent = err.message;
      errBox.hidden = false;
      btn.disabled = false; btn.textContent = 'Conectar e fazer backup';
    }
  });
  const off = $('#sync-off');
  if (off) off.addEventListener('click', () => {
    if (!confirm('Desligar o backup automático? Os dados continuam neste aparelho e a cópia no GitHub não é apagada.')) return;
    sync = {}; saveSync(); closeSheet(); render(); toast('Backup automático desligado');
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncNow({ quiet: true });
});
window.addEventListener('online', () => syncNow({ quiet: true }));

// Soma lançamentos de um arquivo aos atuais, sem duplicar
function mergeJSON(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const incoming = Array.isArray(data) ? data : data.transactions;
      if (!Array.isArray(incoming)) throw new Error('formato');
      // categorias novas que venham no arquivo
      for (const type of ['expense', 'income']) {
        const extra = data.categories && Array.isArray(data.categories[type]) ? data.categories[type] : [];
        for (const c of extra) if (c && c.id && !state.categories[type].some((x) => x.id === c.id)) state.categories[type].push(c);
      }
      const key = (t) => [t.type, t.date, Number(t.amount).toFixed(2), (t.description || '').toLowerCase()].join('|');
      const ids = new Set(state.transactions.map((t) => t.id));
      const keys = new Set(state.transactions.map(key));
      let added = 0, skipped = 0;
      for (const t of incoming) {
        const amount = parseMoney(t.amount);
        if (!t || !(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(t.date || '') || !['expense', 'income'].includes(t.type)) { skipped++; continue; }
        const rec = {
          id: t.id && !ids.has(t.id) ? String(t.id) : uid(),
          type: t.type, amount, date: t.date,
          description: String(t.description || '').slice(0, 80),
          category: state.categories[t.type].some((c) => c.id === t.category) ? t.category : (t.type === 'expense' ? 'outros-g' : 'outros-r'),
          payment: t.type === 'expense' ? (t.payment || undefined) : undefined,
          createdAt: new Date().toISOString()
        };
        if (keys.has(key(rec))) { skipped++; continue; }
        state.transactions.push(rec); ids.add(rec.id); keys.add(key(rec)); added++;
      }
      if (!confirm(`Adicionar ${added} lançamento(s)?` + (skipped ? ` (${skipped} ignorado(s) por já existirem ou estarem incompletos)` : ''))) { state = loadState(); return; }
      save(); render(); toast(`${added} lançamento(s) importado(s)`);
    } catch (e) {
      state = loadState();
      alert('Não consegui ler este arquivo de lançamentos.');
    }
  };
  reader.readAsText(file);
}

// ---------- Eventos ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('button, [data-tx], [data-inv], [data-cat-filter], #sheet-backdrop');
  if (!el) return;

  if (el.id === 'sheet-backdrop' || el.hasAttribute('data-close')) { closeSheet(); return; }
  if (el.dataset.tab) { setTab(el.dataset.tab); return; }
  if (el.id === 'prev-month') { ui.month = shiftMonth(ui.month, -1); render(); return; }
  if (el.id === 'next-month') { ui.month = shiftMonth(ui.month, 1); render(); return; }
  if (el.id === 'fab') {
    if (ui.tab === 'investments') openInvForm(null);
    else openTxForm(null, ui.tab === 'transactions' && ui.txFilter === 'income' ? 'income' : 'expense');
    return;
  }
  if (el.dataset.tx) { const t = state.transactions.find((x) => x.id === el.dataset.tx); if (t) openTxForm(t); return; }
  if (el.dataset.inv) { const i = state.investments.find((x) => x.id === el.dataset.inv); if (i) openInvForm(i); return; }
  if (el.dataset.catFilter) { ui.txFilter = 'expense'; ui.txCategory = el.dataset.catFilter; setTab('transactions'); return; }
  if (el.dataset.filter) {
    if (el.dataset.filter === 'clear-cat') ui.txCategory = null;
    else { ui.txFilter = el.dataset.filter; ui.txCategory = null; }
    render(); return;
  }
  const action = el.dataset.action;
  if (action === 'export-json') exportJSON();
  else if (action === 'export-csv') exportCSV();
  else if (action === 'import-json') $('#import-file').click();
  else if (action === 'import-merge') $('#merge-file').click();
  else if (action === 'add-category') openCategoryForm();
  else if (action === 'add-contrib') openContribForm();
  else if (action === 'goal-setup') openGoalForm();
  else if (action === 'sync-setup') openSyncForm();
  else if (action === 'sync-now') syncNow();
  else if (action === 'reset') {
    if (confirm('Apagar TODOS os lançamentos e investimentos? Se o backup automático estiver ligado, a cópia na nuvem também fica vazia (o histórico do GitHub ainda guarda versões antigas).')) {
      state = emptyState(); save(); render(); toast('Dados apagados');
    }
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'merge-file' && e.target.files[0]) {
    mergeJSON(e.target.files[0]);
    e.target.value = '';
  }
  if (e.target.id === 'import-file' && e.target.files[0]) {
    importJSON(e.target.files[0]);
    e.target.value = '';
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet();
});

// ---------- Início ----------
render();
syncNow({ quiet: true });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW', err));
}
// Pede ao navegador para não apagar os dados automaticamente
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
