"use strict";
/* "My deck stats": the games played with each deck of mine (Won / Lost saved by New game in the hand calculator) and the cards the
   opponent showed in each one. A game is a fragment with a result, or a game record when it could not be a fragment. */
const ST = { open: new Set() };

/** The games with a result, newest first; each is the stored object (of state.fragments or state.games). */
function resultGames() {
  const have = new Set(state.fragments.map(f => f.game).filter(Boolean));
  return [...state.fragments, ...state.games.filter(g => !have.has(g.game))]
    .filter(r => r.result === "win" || r.result === "loss")
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.updated || 0) - (a.updated || 0));
}
/** The deck a game was played with: by id (so a rename keeps the stats), by name for games that came without one. */
const gameDeck = r => state.decks.find(d => d.id === r.my_id) || (r.my_deck ? state.decks.find(d => d.mine && d.name === r.my_deck) : null) || null;

/** One group per deck of mine (also those not played yet), then deleted decks by name and the games saved without a deck. */
function deckStats() {
  const groups = new Map();
  for (const d of state.decks) if (d.mine && d.saved !== false) groups.set(d.id, { key: d.id, name: d.name || "Untitled", faction: d.faction, games: [] });
  for (const r of resultGames()) {
    const d = gameDeck(r), key = d ? d.id : r.my_deck ? "name:" + r.my_deck : "none";
    if (!groups.has(key)) groups.set(key, { key, name: d ? d.name || "Untitled" : r.my_deck || "No deck chosen", faction: d ? d.faction : "", games: [] });
    groups.get(key).games.push(r);
  }
  return [...groups.values()].sort((a, b) => b.games.length - a.games.length);
}
const winLoss = games => { const w = games.filter(r => r.result === "win").length; return { w, l: games.length - w }; };
const winText = games => { if (!games.length) return "no game yet"; const { w, l } = winLoss(games); return `${w} won · ${l} lost · ${Math.round(100 * w / games.length)}%`; };
/** The record of one deck, short: "3W 1L", or "" when it has no game. */
function deckRecord(id) {
  const g = deckStats().find(x => x.key === id);
  if (!g || !g.games.length) return "";
  const { w, l } = winLoss(g.games);
  return `${w}W ${l}L`;
}

function renderStats(openKey) {
  if (openKey) ST.open = new Set([openKey]);
  const groups = deckStats(), flat = groups.flatMap(g => g.games);
  const gameRow = r => {
    const cards = (r.cards || []).filter(i => BYID[i]).map(i => BYID[i]).sort((a, b) => a.mana - b.mana || a.name.localeCompare(b.name));
    const i = flat.indexOf(r), win = r.result === "win";
    return `<div class="stgame"><div class="sthead"><span class="rbadge ${r.result}">${win ? "W" : "L"}</span><b>vs ${FACTIONS[r.faction] || "unknown faction"}</b><span class="dim">${esc(r.date || "")}</span>
        <button data-flip="${i}">Change to ${win ? "Lost" : "Won"}</button><button class="danger" data-rm="${i}" aria-label="remove this result">✕</button></div>
      <div class="stcards">${cards.map(c => `<span class="pick f-${c.faction}"><span class="m">${c.mana}</span>${esc(c.name)}</span>`).join("") || `<span class="dim">no card seen</span>`}</div></div>`;
  };
  const byFaction = games => Object.entries(FACTIONS).map(([k, n]) => [n, games.filter(r => r.faction === k)]).concat([["unknown faction", games.filter(r => !FACTIONS[r.faction])]])
    .filter(([, list]) => list.length).map(([n, list]) => `<div class="strow"><span>vs ${n}</span><b>${winText(list)}</b></div>`).join("");
  $("#app").innerHTML = `<div class="bar"><button class="ghost" id="back">‹ Decks</button><h1>My deck stats</h1></div>
    <div class="scroll"><p class="hint left">${flat.length ? `All games: <b>${winText(flat)}</b>.` : "No result saved yet. Choose your deck under <b>I play with</b> in Battle tools, add the cards the opponent plays, then press <b>New game</b> and tap Won or Lost."}</p>
    ${groups.map(g => `<details class="stdeck f-${g.faction}" data-st="${esc(g.key)}" ${ST.open.has(g.key) ? "open" : ""}><summary><span class="dot"></span>${esc(g.name)}<span class="cnt">${winText(g.games)}</span></summary>
      ${g.games.length ? byFaction(g.games) + `<h3>Games</h3>` + g.games.map(gameRow).join("") : `<p class="hint left">No game played with this deck yet.</p>`}</details>`).join("") || `<div class="hint">No deck of yours yet: add one with <b>+ My deck</b> on the first page.</div>`}</div>`;
  $("#back").onclick = () => { location.hash = "#/"; };
  $("#app").querySelectorAll("[data-st]").forEach(el => el.addEventListener("toggle", () => { el.open ? ST.open.add(el.dataset.st) : ST.open.delete(el.dataset.st); }));
  $("#app").onclick = e => {
    const flip = e.target.closest("[data-flip]"), rm = e.target.closest("[data-rm]");
    if (!flip && !rm) return;
    const r = flat[+(flip ? flip.dataset.flip : rm.dataset.rm)], top = $(".scroll").scrollTop;
    if (flip) { r.result = r.result === "win" ? "loss" : "win"; r.updated = Date.now(); }
    else {
      if (!confirm("Remove this result from the stats? The cards seen stay saved.")) return;
      if (state.games.includes(r)) state.games = state.games.filter(g => g !== r);
      else { delete r.result; delete r.my_deck; delete r.my_cards; delete r.my_id; r.updated = Date.now(); }
    }
    save(); renderStats(); $(".scroll").scrollTop = top;
  };
}
