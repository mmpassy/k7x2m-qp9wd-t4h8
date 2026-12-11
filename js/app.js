(function () {
'use strict';
const APP_VERSION = 10;
const KEY = 'wish.v1';
const MONTHS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const DEFAULT_CATS = [
  { id: 'mode', n: 'Mode', e: '👗', s: ['Chaussures','Hauts','Pulls & gilets','Pantalons & jeans','Robes & jupes','Manteaux','Sacs','Accessoires','Bijoux','Lingerie','Sport'] },
  { id: 'beaute', n: 'Beauté', e: '💄', s: ['Maquillage','Soins visage','Soins corps','Cheveux','Parfums','Ongles'] },
  { id: 'maison', n: 'Maison', e: '🏡', s: ['Salle de bain','Chambre','Salon','Cuisine','Déco','Rangement','Linge de maison'] },
  { id: 'voiture', n: 'Voiture', e: '🚗', s: ['Intérieur','Extérieur','Confort','Entretien','Électronique'] },
  { id: 'presta', n: 'Prestations & bien-être', e: '💆‍♀️', s: ['Massage','Spa','Hammam','Coiffeur','Onglerie','Soins esthétiques','Autre'] },
  { id: 'lifestyle', n: 'Lifestyle', e: '🌿', s: ['Sorties','Voyages','Restaurants','Livres','Papeterie','Café & thé'] },
  { id: 'tech', n: 'Tech', e: '📱', s: ['Téléphone','Ordinateur','Audio','Accessoires'] },
  { id: 'sport', n: 'Sport', e: '🏃‍♀️', s: ['Vêtements','Matériel','Abonnements'] },
  { id: 'cadeaux', n: 'Cadeaux', e: '🎁', s: ['Pour moi','Pour mes proches'] },
  { id: 'autre', n: 'Autre', e: '✨', s: [] }
];
const PRIOS = { 3: "J'en rêve", 2: "J'en ai envie", 1: 'Un jour peut-être' };
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.items) return s; } catch (e) {}
  return { items: [], customCats: [], customSubs: {}, catImgs: {}, subImgs: {}, catOrder: [], subOrder: {} };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch (e) { toast("Mémoire du téléphone pleine : essaie des photos plus petites 🙂"); return false; }
}
const rank = (arr, k) => { const i = (arr || []).indexOf(k); return i < 0 ? 1e6 : i; };
function cats() {
  const base = DEFAULT_CATS.map(c => ({ ...c, s: [...c.s, ...((S.customSubs || {})[c.id] || [])] })).concat((S.customCats || []).map(c => ({ ...c })));
  base.forEach(c => { const o = (S.subOrder || {})[c.id]; c.s = c.s.slice().sort((a, b) => rank(o, a) - rank(o, b)); });
  return base.sort((a, b) => rank(S.catOrder, a.id) - rank(S.catOrder, b.id));
}
function addSub(cid, name) {
  if (DEFAULT_CATS.find(x => x.id === cid)) (S.customSubs[cid] = S.customSubs[cid] || []).push(name);
  else { const c = S.customCats.find(x => x.id === cid); if (c) c.s.push(name); }
  save();
}
function moveIn(list, id, dir) {
  const i = list.indexOf(id); if (i < 0) return list; list.splice(i, 1);
  const j = dir === 'top' ? 0 : dir === 'bottom' ? list.length : dir === 'up' ? Math.max(0, i - 1) : Math.min(list.length, i + 1);
  list.splice(j, 0, id); return list;
}
function reorderList(items, kind, cid) {
  return `<div>${items.map(([id, label]) => `<div class="mv"><span>${esc(label)}</span><span class="mvb">${[['top', 'Haut'], ['up', '↑'], ['down', '↓'], ['bottom', 'Bas']].map(d => `<button data-act="move" data-kind="${kind}" data-cat="${esc(cid || '')}" data-id="${esc(id)}" data-dir="${d[0]}">${d[1]}</button>`).join('')}</span></div>`).join('')}</div>
  <button class="btn g" data-act="reorderToggle">Terminé</button>`;
}
const catOf = id => cats().find(c => c.id === id) || DEFAULT_CATS[DEFAULT_CATS.length - 1];

const ui = { status: null, prio: null, reorder: false, catPage: null, tab: 'feed', cat: null, sub: null, sort: 'recent', got: false, month: null };
let draft = null, pickCat = null;

const fmt = n => n == null || isNaN(n) ? '' : new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
const parsePrice = v => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.').replace(/[^0-9.]/g, '')); return isNaN(n) ? null : n; };
const monthKey = iso => iso.slice(0, 7);
const monthLabel = k => { const [y, m] = k.split('-'); return MONTHS[+m - 1] + ' ' + y; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const isWish = i => !i.got && !i.ordered;
const drop = it => (it.prev && it.price != null && it.price < it.prev) ? Math.round((1 - it.price / it.prev) * 100) : 0;

function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 4000); }

/* ---------- Pièces visuelles ---------- */
const ini = id => esc(catOf(id).n.charAt(0));
function ph(it) { return `<div class="ph">${ini(it.cat)}</div>`; }
function imgOf(it) {
  return it.img ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(it.img)}" alt="" data-e="${ini(it.cat)}">` : ph(it);
}
function card(it) {
  const d = drop(it);
  return `<div class="card">${imgOf(it)}<button class="open" data-act="open" data-id="${it.id}" aria-label="${esc(it.title)}"></button>
    <button class="tick ${it.got ? 'on' : it.ordered ? 'mid' : ''}" data-act="status" data-id="${it.id}" aria-label="Où en est cette envie ?">${it.got ? '✓' : it.ordered ? '◷' : ''}</button>
    ${it.prio === 3 && !it.got ? '<span class="heart">♥</span>' : ''}
    <div class="cb"><div class="ct">${esc(it.title)}</div><div class="cm">${it.price != null ? `<b class="num">${fmt(it.price)}</b>` : ''}${d ? `<span class="tag good">−${d}%</span>` : ''}${it.ordered && !it.got ? '<span class="tag">En route 📦</span>' : ''}${it.got ? '<span class="tag good">Acheté ✓</span>' : ''}</div></div></div>`;
}
document.addEventListener('error', e => {
  const t = e.target;
  if (t && t.tagName === 'IMG' && t.dataset.e) { const d = document.createElement('div'); d.className = 'ph'; d.textContent = t.dataset.e; t.replaceWith(d); }
}, true);

/* ---------- Vues ---------- */
function render() {
  const nav = [['feed', '✦', 'Envies'], ['cats', '▦', 'Catégories'], ['months', '◷', 'Mois'], ['bought', '✓', 'Mes achats'], ['more', '⋯', 'Plus']];
  $('#nav').innerHTML = nav.map(n => `<button class="${ui.tab === n[0] ? 'on' : ''}" data-act="tab" data-tab="${n[0]}"><span class="i">${n[1]}</span>${n[2]}</button>`).join('');
  $('#fab').classList.toggle('hidden', ui.tab === 'more' || ui.tab === 'bought' || ui.reorder);
  const v = { feed: vFeed, cats: vCats, months: vMonths, bought: vBought, more: vMore }[ui.tab];
  $('#main').innerHTML = v();
}

function sorted(list) {
  const l = [...list];
  const pr = a => a.price == null ? Infinity : a.price;
  if (ui.sort === 'asc') l.sort((a, b) => pr(a) - pr(b));
  else if (ui.sort === 'desc') l.sort((a, b) => (b.price == null ? -1 : b.price) - (a.price == null ? -1 : a.price));
  else if (ui.sort === 'prio') l.sort((a, b) => (b.prio || 0) - (a.prio || 0) || b.added.localeCompare(a.added));
  else l.sort((a, b) => b.added.localeCompare(a.added));
  return l;
}

function vFeed() {
  const all = S.items;
  const todo = all.filter(isWish);
  const total = todo.reduce((s, i) => s + (i.price || 0), 0);
  const stOf = i => i.got ? 'got' : i.ordered ? 'ordered' : 'wish';
  let list = all.filter(i => !ui.status || stOf(i) === ui.status);
  if (ui.cat) list = list.filter(i => i.cat === ui.cat);
  if (ui.sub) list = list.filter(i => i.sub === ui.sub);
  if (ui.prio) list = list.filter(i => i.prio === ui.prio);
  if (ui.month) list = list.filter(i => monthKey(i.added) === ui.month);
  const cs = cats().filter(c => all.some(i => i.cat === c.id));
  let h = `<h1>Wishlist</h1><p class="sub num">${todo.length} à acheter${total ? ' · ' + fmt(total) : ''}${all.some(i => i.ordered && !i.got) ? ' · ' + all.filter(i => i.ordered && !i.got).length + ' en route' : ''}${all.some(i => i.got) ? ' · ' + all.filter(i => i.got).length + ' acheté' + (all.filter(i => i.got).length > 1 ? 's' : '') : ''}</p>`;
  h += `<div class="chips"><button class="chip ${!ui.cat && !ui.got ? 'on' : ''}" data-act="cat" data-id="">Tout</button>${cs.map(c => `<button class="chip ${ui.cat === c.id ? 'on' : ''}" data-act="cat" data-id="${c.id}">${esc(c.n)}</button>`).join('')}</div>`;
  if (ui.cat) {
    const subs = catOf(ui.cat).s;
    if (subs.length) h += `<div class="chips"><button class="chip s ${!ui.sub ? 'on' : ''}" data-act="sub" data-id="">Toutes</button>${subs.map(s => `<button class="chip s ${ui.sub === s ? 'on' : ''}" data-act="sub" data-id="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
  }
  h += `<div class="chips">${[[null, 'Tout'], ['wish', 'À acheter'], ['ordered', 'En route'], ['got', 'Acheté ✓']].map(x => `<button class="chip s ${ui.status === x[0] ? 'on' : ''}" data-act="status-f" data-id="${x[0] || ''}">${x[1]}</button>`).join('')}</div>`;
  h += `<div class="chips"><button class="chip s ${!ui.prio ? 'on' : ''}" data-act="prio" data-id="">Toutes mes envies</button>${[3, 2, 1].map(p => `<button class="chip s ${ui.prio === p ? 'on' : ''}" data-act="prio" data-id="${p}">${PRIOS[p]}</button>`).join('')}</div>`;
  h += `<div class="tools"><select id="sort" aria-label="Trier"><option value="recent">Plus récentes</option><option value="asc">Prix : du moins cher au plus cher</option><option value="desc">Prix : du plus cher au moins cher</option><option value="prio">Mes coups de cœur d'abord</option></select></div>`;
  if (ui.month) h += `<div class="chips"><button class="chip on" data-act="month" data-id="">${cap(monthLabel(ui.month))} ✕</button></div>`;
  if (!list.length) {
    h += all.length ? `<div class="empty"><div class="e">🌸</div><p>Rien ici pour l'instant.</p></div>`
      : `<div class="empty"><div class="e">🛍️</div><p class="quote">Une envie, une photo.<br>Le reste viendra.</p><p>Appuie sur le + pour ajouter ta première envie.</p></div>`;
  } else h += `<div class="grid">${sorted(list).map(card).join('')}</div>`;
  setTimeout(() => { const s = $('#sort'); if (s) s.value = ui.sort; }, 0);
  return h;
}

function tile(label, count, cover, act, id, extra) {
  return `<div class="cat ${cover ? '' : 'noimg'}">${cover ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(cover)}" alt="" data-e="${esc(label.charAt(0))}">` : ''}
      <button class="open" data-act="${act}" data-id="${esc(id)}" ${extra || ''} aria-label="${esc(label)}"></button>
      <span class="l"><div class="n">${esc(label)}</div><div class="c">${count} envie${count > 1 ? 's' : ''}</div></span>
      <button class="pic" data-act="catimg" data-id="${esc(id)}" ${extra || ''}>Photo</button></div>`;
}
function vSubs() {
  const c = catOf(ui.catPage);
  if (ui.reorder) return `<h1>Ordre : ${esc(c.n)}</h1><p class="sub">Déplace les sous-catégories avec les boutons.</p>` + reorderList(c.s.map(x => [x, x]), 'sub', c.id);
  const h = [`<button class="chip" data-act="catback">‹ Catégories</button><h1 style="margin-top:12px">${esc(c.n)}</h1><p class="sub">Touche « Photo » pour choisir l'image d'une sous-catégorie.</p><div class="cats">`];
  h.push(tile('Tout ' + c.n.toLowerCase(), S.items.filter(i => i.cat === c.id).length, (S.catImgs || {})[c.id] || (S.items.find(i => i.cat === c.id && i.img) || {}).img, 'cat', c.id, 'data-go="1" data-all="1"'));
  c.s.forEach(sub => {
    const its = S.items.filter(i => i.cat === c.id && i.sub === sub);
    h.push(tile(sub, its.length, (S.subImgs || {})[c.id + '|' + sub] || (its.find(i => i.img) || {}).img, 'sub', sub, `data-cat="${c.id}" data-go="1"`));
  });
  h.push(`</div><button class="btn o" data-act="newsub">+ Ma propre sous-catégorie</button><button class="btn o" data-act="reorderToggle">Changer l'ordre</button><input type="file" id="cat-file" accept="image/*" class="hidden">`);
  return h.join('');
}
function vCats() {
  if (ui.catPage) return vSubs();
  if (ui.reorder) return `<h1>Ordre des catégories</h1><p class="sub">Place chaque catégorie où tu veux, tout en haut ou tout en bas.</p>` + reorderList(cats().map(c => [c.id, c.n]), 'cat');
  const h = [`<h1>Catégories</h1><p class="sub">Touche « Photo » sur une catégorie pour choisir son image.</p><div class="cats">`];
  cats().forEach(c => {
    const its = S.items.filter(i => i.cat === c.id);
    h.push(tile(c.n, its.length, (S.catImgs || {})[c.id] || (its.find(i => i.img) || {}).img, 'catopen', c.id));
  });
  h.push(`</div><button class="btn o" data-act="newcat">+ Ma propre catégorie</button><button class="btn o" data-act="reorderToggle">Changer l'ordre</button><input type="file" id="cat-file" accept="image/*" class="hidden">`);
  return h.join('');
}

function vMonths() {
  const by = {};
  S.items.forEach(i => (by[monthKey(i.added)] = by[monthKey(i.added)] || []).push(i));
  const keys = Object.keys(by).sort().reverse();
  let h = `<h1>Mois par mois</h1><p class="sub">Ce que j'ai eu envie, au fil du temps.</p>`;
  if (!keys.length) return h + `<div class="empty"><div class="e">🗓️</div><p>Tes envies apparaîtront ici, rangées par mois d'ajout.</p></div>`;
  keys.forEach(k => {
    const l = by[k].sort((a, b) => b.added.localeCompare(a.added));
    h += `<div class="month"><button class="h" data-act="month" data-id="${k}"><b>${cap(monthLabel(k))}</b><span class="muted small">${l.length} envie${l.length > 1 ? 's' : ''} ›</span></button>
      <div class="thumbs">${l.map(i => `<button data-act="open" data-id="${i.id}">${imgOf(i)}</button>`).join('')}</div></div>`;
  });
  return h;
}

function vBought() {
  const ord = S.items.filter(i => i.ordered && !i.got).sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || ''));
  const l = S.items.filter(i => i.got).sort((a, b) => (b.gotDate || b.added).localeCompare(a.gotDate || a.added));
  const total = l.reduce((t, i) => t + (i.price || 0), 0);
  let h = `<h1>Mes achats</h1><p class="sub num">${l.length} article${l.length > 1 ? 's' : ''} à moi${ord.length ? ' · ' + ord.length + ' en route' : ''}${total ? ' · ' + fmt(total) + ' au total' : ''}</p>`;
  if (ord.length) h += `<h2>En attente de livraison<span class="muted small num" style="font-family:var(--sans);font-size:13px"> · ${ord.length} colis</span></h2><div class="grid">${ord.map(card).join('')}</div>`;
  if (!l.length && ord.length) return h;
  if (!l.length) return h + `<div class="empty"><p class="quote">Chaque envie réalisée<br>se retrouvera ici.</p><p>Sur une envie, touche le rond en haut à gauche pour dire si tu l'as commandée ou reçue.</p></div>`;
  const by = {};
  l.forEach(i => (by[monthKey(i.gotDate || i.added)] = by[monthKey(i.gotDate || i.added)] || []).push(i));
  Object.keys(by).sort().reverse().forEach(k => {
    const sum = by[k].reduce((t, i) => t + (i.price || 0), 0);
    h += `<h2>${cap(monthLabel(k))}<span class="muted small num" style="font-family:var(--sans);font-size:13px"> · ${by[k].length} article${by[k].length > 1 ? 's' : ''}${sum ? ' · ' + fmt(sum) : ''}</span></h2><div class="grid">${by[k].map(card).join('')}</div>`;
  });
  return h;
}

function vMore() {
  return `<h1>Plus</h1><p class="sub">Réglages et sauvegarde.</p>
  <h2>Ajout depuis Claude</h2>
  <p class="muted small">Envoie un lien à Claude dans le fil : il te renvoie un code à coller ici, avec la photo, le prix et les sites.</p>
  <textarea id="code" rows="3" placeholder="Colle le code ici"></textarea>
  <button class="btn g" data-act="importCode">Ajouter à mes envies</button>
  <h2>Sauvegarde</h2>
  <p class="muted small">Copie tes envies pour les garder en lieu sûr, ou colle une sauvegarde pour les retrouver.</p>
  <button class="btn o" data-act="exportAll">Copier ma sauvegarde</button>
  <textarea id="restore" rows="3" placeholder="Colle ta sauvegarde ici" style="margin-top:10px"></textarea>
  <button class="btn o" data-act="restore">Restaurer</button>
  <p class="muted small" style="margin-top:20px">💡 Ne supprime jamais l'icône de l'écran d'accueil : sur iPhone, ça efface les données.</p>`;
}

/* ---------- Fiches ---------- */
function openSheet(html) { $('#sheet').innerHTML = `<button class="x" data-act="close" aria-label="Fermer">✕</button>` + html; $('#sheetWrap').classList.remove('hidden'); $('#sheet').scrollTop = 0; document.body.style.overflow = 'hidden'; }
function closeSheet() { $('#sheetWrap').classList.add('hidden'); document.body.style.overflow = ''; draft = null; }

function detail(id) {
  const it = S.items.find(i => i.id === id); if (!it) return;
  const c = catOf(it.cat), d = drop(it);
  const sites = (it.sites || []).filter(s => s.url);
  openSheet(`${it.img ? `<img class="big" referrerpolicy="no-referrer" src="${esc(it.img)}" alt="" data-e="${ini(it.cat)}">` : `<div class="ph" style="border-radius:18px">${ini(it.cat)}</div>`}
    <h1 style="margin-top:14px">${esc(it.title)}</h1>
    <div style="margin:6px 0"><span class="price num">${it.price != null ? fmt(it.price) : '—'}</span>${d ? `<span class="old num">${fmt(it.prev)}</span> <span class="tag good">−${d}% 🎉</span>` : ''}</div>
    <p class="muted small">${esc(c.n)}${it.sub ? ' › ' + esc(it.sub) : ''} · ajouté en ${monthLabel(monthKey(it.added))}${it.ordered ? '<span class="tag">En route</span>' : ''}${it.got && it.gotDate ? ' · à moi depuis ' + monthLabel(monthKey(it.gotDate)) : ''}${it.prio ? ' · ' + PRIOS[it.prio] : ''}</p>
    ${it.note ? `<p>${esc(it.note)}</p>` : ''}
    ${it.link ? `<a class="btn g" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">Voir l'article</a>` : ''}
    ${sites.length ? `<h2>Où le trouver</h2>${sites.map(s => `<a class="site" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(s.name || host(s.url))}</span><b class="num">${s.price != null ? fmt(s.price) : ''}</b></a>`).join('')}` : ''}
    <button class="btn g" data-act="status" data-id="${id}">${it.got ? 'Acheté et reçu ✓' : it.ordered ? 'Commandé, en attente de livraison' : 'Où en est cette envie ?'}</button>
    <div class="row"><button class="btn o" data-act="edit" data-id="${id}">Modifier</button><button class="btn o" data-act="del" data-id="${id}">Supprimer</button></div>`);
}

function statusSheet(id) {
  const it = S.items.find(i => i.id === id); if (!it) return;
  const cur = it.got ? 'got' : it.ordered ? 'ordered' : 'wish';
  const o = (k, t, sub) => `<button class="stat ${cur === k ? 'on' : ''}" data-act="setstatus" data-id="${id}" data-s="${k}"><b>${t}</b><span class="small muted">${sub}</span></button>`;
  openSheet(`<h1>${esc(it.title)}</h1><p class="sub">Où en est cette envie ?</p>
    ${o('wish', 'Dans mes envies', "Pas encore commandée")}
    ${o('ordered', 'Commandé, en attente de livraison', "C'est parti, j'attends le colis")}
    ${o('got', 'Acheté et reçu ✨', "Je l'ai, elle va dans Mes achats")}`);
}

function form(it) {
  draft = it ? { ...it, sites: [...(it.sites || [])] } : { id: null, title: '', link: '', img: '', price: null, cat: ui.cat || 'mode', sub: '', note: '', prio: 2, sites: [] };
  const s = draft.sites;
  const opts = cats().map(c => `<option value="${c.id}" ${draft.cat === c.id ? 'selected' : ''}>${esc(c.n)}</option>`).join('');
  openSheet(`<h1>${it ? 'Modifier' : 'Une nouvelle envie'}</h1>
    <label>Lien de l'article</label><input id="f-link" type="url" inputmode="url" placeholder="https://…" value="${esc(draft.link)}">
    <button class="btn o" data-act="fetch" style="margin-top:8px">✨ Chercher la photo et le nom</button>
    <label>Photo</label><input id="f-file" type="file" accept="image/*"><input id="f-img" type="url" placeholder="ou lien d'une image" value="${esc(draft.img && draft.img.startsWith('data:') ? '' : draft.img)}" style="margin-top:8px">
    <img id="f-prev" class="prev ${draft.img ? '' : 'hidden'}" referrerpolicy="no-referrer" src="${esc(draft.img)}" alt="">
    <label>Nom</label><input id="f-title" value="${esc(draft.title)}" placeholder="Ex. Écharpe en cachemire">
    <label>Prix (€)</label><input id="f-price" inputmode="decimal" value="${draft.price != null ? String(draft.price).replace('.', ',') : ''}" placeholder="49,90">
    <label>Catégorie</label><select id="f-cat">${opts}</select>
    <label>Sous-catégorie</label><select id="f-sub"></select>
    <label>Où le trouver (jusqu'à 2 sites)</label>
    <input id="f-s1n" placeholder="Site 1 (ex. Zalando)" value="${esc(s[0] ? s[0].name : '')}"><input id="f-s1u" type="url" placeholder="Lien du site 1" value="${esc(s[0] ? s[0].url : '')}" style="margin-top:6px"><input id="f-s1p" inputmode="decimal" placeholder="Prix sur ce site" value="${s[0] && s[0].price != null ? String(s[0].price).replace('.', ',') : ''}" style="margin-top:6px">
    <input id="f-s2n" placeholder="Site 2" value="${esc(s[1] ? s[1].name : '')}" style="margin-top:14px"><input id="f-s2u" type="url" placeholder="Lien du site 2" value="${esc(s[1] ? s[1].url : '')}" style="margin-top:6px"><input id="f-s2p" inputmode="decimal" placeholder="Prix sur ce site" value="${s[1] && s[1].price != null ? String(s[1].price).replace('.', ',') : ''}" style="margin-top:6px">
    <label>À quel point j'en ai envie ?</label><select id="f-prio">${[3, 2, 1].map(p => `<option value="${p}" ${draft.prio === p ? 'selected' : ''}>${PRIOS[p]}</option>`).join('')}</select>
    <label>Note</label><textarea id="f-note" rows="2" placeholder="Taille, couleur, pourquoi…">${esc(draft.note)}</textarea>
    <button class="btn g" data-act="saveItem">Enregistrer</button>`);
  fillSubs();
}
function fillSubs() {
  const c = catOf($('#f-cat').value);
  $('#f-sub').innerHTML = `<option value="">—</option>` + c.s.map(x => `<option ${draft.sub === x ? 'selected' : ''}>${esc(x)}</option>`).join('') + `<option value="__new">+ Ajouter une sous-catégorie…</option>`;
}
function setPrev(src) {
  const p = $('#f-prev'); if (!p) return;
  if (src) { p.src = src; p.classList.remove('hidden'); } else p.classList.add('hidden');
}

function resizeImage(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => {
      const m = 640, k = Math.min(1, m / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.72));
    }; im.onerror = rej; im.src = r.result; };
    r.onerror = rej; r.readAsDataURL(file);
  });
}

async function fetchMeta() {
  const link = $('#f-link').value.trim();
  if (!/^https?:\/\//i.test(link)) { toast("Colle d'abord le lien de l'article."); return; }
  toast('Je cherche… ✨');
  try {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 9000);
    const r = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(link), { signal: ctl.signal });
    const j = await r.json(); const d = j && j.data;
    if (!d || (!d.image && !d.title)) throw 0;
    if (d.image && d.image.url) { draft.img = d.image.url; $('#f-img').value = d.image.url; setPrev(d.image.url); }
    if (d.title && !$('#f-title').value) $('#f-title').value = d.title.slice(0, 90);
    if (!$('#f-s1u').value) { $('#f-s1u').value = link; $('#f-s1n').value = host(link); }
    toast(d.image ? 'Trouvé ! Vérifie le prix 🙂' : 'Nom trouvé, ajoute la photo à la main.');
  } catch (e) { toast("Je n'ai pas réussi cette fois. Ajoute la photo à la main, ou envoie le lien à Claude dans le fil 🙂"); }
}

function saveItem() {
  const title = $('#f-title').value.trim();
  if (!title) { toast('Donne un nom à ton envie 🙂'); return; }
  const price = parsePrice($('#f-price').value);
  const sites = [1, 2].map(n => ({ name: $(`#f-s${n}n`).value.trim(), url: $(`#f-s${n}u`).value.trim(), price: parsePrice($(`#f-s${n}p`).value) })).filter(s => s.url || s.name);
  const manual = $('#f-img').value.trim();
  const img = draft.img && draft.img.startsWith('data:') && !manual ? draft.img : (manual || draft.img || '');
  let sub = $('#f-sub').value; if (sub === '__new') sub = '';
  const old = draft.id ? S.items.find(i => i.id === draft.id) : null;
  const it = { ...(old || {}), id: draft.id || uid(), title, link: $('#f-link').value.trim(), img, price, cat: $('#f-cat').value, sub, note: $('#f-note').value.trim(), prio: +$('#f-prio').value, sites, added: old ? old.added : new Date().toISOString().slice(0, 10) };
  if (old && price != null && old.price != null && price < old.price) it.prev = old.price;
  else if (old && old.prev && price != null && price < old.prev) it.prev = old.prev;
  else if (old && price != null && old.price != null && price > old.price) delete it.prev;
  if (old) S.items[S.items.indexOf(old)] = it; else S.items.unshift(it);
  if (save()) { closeSheet(); ui.tab = 'feed'; render(); toast('Ajouté à ta wishlist 🌸'); }
}

/* ---------- Import / export ---------- */
function decodeCode(t) {
  t = t.trim().replace(/^.*#add=/, '').replace(/\s/g, '');
  const b = t.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(b + '==='.slice((b.length + 3) % 4));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
}
function importItems(arr) {
  const today = new Date().toISOString().slice(0, 10); let n = 0;
  (Array.isArray(arr) ? arr : [arr]).forEach(x => {
    if (!x || !x.title) return;
    S.items.unshift({ id: uid(), title: String(x.title), link: x.link || '', img: x.img || '', price: x.price != null ? +x.price : null, cat: x.cat || 'autre', sub: x.sub || '', note: x.note || '', prio: x.prio || 2, sites: x.sites || [], added: x.added || today }); n++;
  });
  save(); return n;
}

/* ---------- Événements ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id;
  if (a === 'tab') { ui.tab = b.dataset.tab; ui.catPage = null; ui.reorder = false; ui.prio = null; ui.status = null; if (ui.tab === 'feed') { ui.cat = ui.sub = ui.month = null; ui.got = false; } render(); window.scrollTo(0, 0); }
  else if (a === 'reorderToggle') { ui.reorder = !ui.reorder; render(); window.scrollTo(0, 0); }
  else if (a === 'move') {
    const y = window.scrollY;
    if (b.dataset.kind === 'cat') S.catOrder = moveIn(cats().map(c => c.id), id, b.dataset.dir);
    else { S.subOrder = S.subOrder || {}; S.subOrder[b.dataset.cat] = moveIn(catOf(b.dataset.cat).s.slice(), id, b.dataset.dir); }
    save(); render(); window.scrollTo(0, y);
  }
  else if (a === 'catopen') { ui.catPage = id; render(); window.scrollTo(0, 0); }
  else if (a === 'catback') { ui.catPage = null; render(); window.scrollTo(0, 0); }
  else if (a === 'newsub') {
    const n = (prompt('Nom de la sous-catégorie ?') || '').trim(); if (!n) return;
    addSub(ui.catPage, n); render();
  }
  else if (a === 'sub' && b.dataset.go) { ui.cat = b.dataset.cat; ui.sub = id; ui.month = null; ui.got = false; ui.tab = 'feed'; ui.catPage = null; render(); window.scrollTo(0, 0); }
  else if (a === 'cat') { ui.cat = id || null; ui.sub = null; ui.month = null; if (!id) ui.got = false; if (b.dataset.go) { ui.tab = 'feed'; ui.catPage = null; } render(); window.scrollTo(0, 0); }
  else if (a === 'sub') { ui.sub = id || null; render(); }
  else if (a === 'status-f') { ui.status = id || null; render(); }
  else if (a === 'prio') { ui.prio = id ? +id : null; render(); }
  else if (a === 'month') { ui.month = id || null; ui.tab = 'feed'; ui.cat = ui.sub = null; ui.got = false; render(); window.scrollTo(0, 0); }
  else if (a === 'open') detail(id);
  else if (a === 'close') closeSheet();
  else if (a === 'add') form(null);
  else if (a === 'edit') form(S.items.find(i => i.id === id));
  else if (a === 'fetch') fetchMeta();
  else if (a === 'saveItem') saveItem();
  else if (a === 'status') statusSheet(id);
  else if (a === 'setstatus') {
    const it = S.items.find(i => i.id === id), st = b.dataset.s, today = new Date().toISOString().slice(0, 10);
    it.got = st === 'got'; it.ordered = st === 'ordered';
    if (it.got) { it.gotDate = it.gotDate || today; } else delete it.gotDate;
    if (it.ordered) it.orderDate = it.orderDate || today; else if (!it.got) delete it.orderDate;
    save(); const y = window.scrollY; closeSheet(); render(); window.scrollTo(0, y);
    toast(st === 'got' ? 'Bravo, une envie de réalisée ! Elle est dans Mes achats ✨' : st === 'ordered' ? 'Commandé ! Elle t\'attend dans Mes achats 📦' : 'Remise dans tes envies');
  }
  else if (a === 'got') { const it = S.items.find(i => i.id === id); it.got = !it.got; if (it.got) it.gotDate = new Date().toISOString().slice(0, 10); else delete it.gotDate; save(); const y = window.scrollY; closeSheet(); render(); window.scrollTo(0, y); toast(it.got ? 'Bravo, une envie de réalisée ! Elle est dans Mes achats ✨' : 'Remise dans tes envies'); }
  else if (a === 'del') {
    if (b.dataset.sure) { S.items = S.items.filter(i => i.id !== id); save(); closeSheet(); render(); }
    else { b.dataset.sure = 1; b.textContent = 'Sûre ? Touche encore'; }
  }
  else if (a === 'catimg') { pickCat = b.dataset.cat ? b.dataset.cat + '|' + id : id; $('#cat-file').click(); }
  else if (a === 'newcat') {
    const n = (prompt('Nom de la catégorie ?') || '').trim(); if (!n) return;
    S.customCats.push({ id: 'c' + uid(), n, e: '', s: [] }); save(); render();
  }
  else if (a === 'importCode') {
    try { const n = importItems(decodeCode($('#code').value)); toast(n + ' envie' + (n > 1 ? 's' : '') + ' ajoutée' + (n > 1 ? 's' : '') + ' 🌸'); ui.tab = 'feed'; render(); }
    catch (err) { toast("Ce code n'a pas l'air complet. Recopie-le en entier 🙂"); }
  }
  else if (a === 'exportAll') { try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Sauvegarde copiée ✓ Colle-la dans une note.'); } catch (err) { toast("Copie impossible ici."); } }
  else if (a === 'restore') {
    try { const s = JSON.parse($('#restore').value); if (!s.items) throw 0; S = s; S.customCats = S.customCats || []; S.customSubs = S.customSubs || {}; S.catImgs = S.catImgs || {}; S.subImgs = S.subImgs || {}; S.catOrder = S.catOrder || []; S.subOrder = S.subOrder || {}; save(); ui.tab = 'feed'; render(); toast('Sauvegarde restaurée ✓'); }
    catch (err) { toast("Cette sauvegarde n'est pas valide."); }
  }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'sort') { ui.sort = t.value; render(); }
  else if (t.id === 'f-cat') { draft.sub = ''; fillSubs(); }
  else if (t.id === 'f-sub' && t.value === '__new') {
    const n = (prompt('Nom de la sous-catégorie ?') || '').trim(); const cid = $('#f-cat').value;
    if (n) { addSub(cid, n); draft.sub = n; }
    fillSubs();
  }
  else if (t.id === 'cat-file' && t.files[0] && pickCat) { try { const store = pickCat.includes('|') ? (S.subImgs = S.subImgs || {}) : (S.catImgs = S.catImgs || {}); store[pickCat] = await resizeImage(t.files[0]); if (save()) render(); } catch (err) { toast("Cette photo ne s'ouvre pas."); } t.value = ''; }
  else if (t.id === 'f-file' && t.files[0]) { try { draft.img = await resizeImage(t.files[0]); $('#f-img').value = ''; setPrev(draft.img); } catch (err) { toast("Cette photo ne s'ouvre pas."); } }
  else if (t.id === 'f-img') { draft.img = t.value.trim(); setPrev(draft.img); }
});

/* ---------- Démarrage ---------- */
function boot() {
  const m = location.hash.match(/#add=(.+)$/);
  if (m) { try { const n = importItems(decodeCode(m[1])); history.replaceState(null, '', location.pathname); toast(n + ' envie' + (n > 1 ? 's' : '') + ' ajoutée' + (n > 1 ? 's' : '') + ' par Claude 🌸'); } catch (e) { history.replaceState(null, '', location.pathname); } }
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  fetch('version.txt', { cache: 'no-store' }).then(r => r.text()).then(t => { const v = parseInt(t, 10); if (v && v !== APP_VERSION && !sessionStorage.getItem('wr' + v)) { sessionStorage.setItem('wr' + v, 1); location.reload(); } }).catch(() => {});
}
boot();
})();
