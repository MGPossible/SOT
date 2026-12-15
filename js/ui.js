"use strict";

/* =====================================================================
   SOT – Benutzeroberfläche
   ---------------------------------------------------------------------
   Rendert alle Tabs, Modal-Dialoge, Toasts und die Interaktion
   (Event-Delegation über data-Attribute).
   Abhängig von: data.js, save.js, combat.js, game.js
   ===================================================================== */

/* Globaler Toast (wird auch von game.js/combat-Aufrufen genutzt) */
function toastMsg(msg, type) {
  const root = document.getElementById("toasts");
  if (!root) return;
  const el = document.createElement("div");
  el.className = "toast" + (type ? " " + type : "");
  el.textContent = msg;
  root.appendChild(el);
  while (root.children.length > 5) root.firstChild.remove();
  setTimeout(function () {
    el.classList.add("out");
    setTimeout(function () { el.remove(); }, 350);
  }, 3800);
}

const UI = (function () {

  let lastVersion = -1;
  let modalKind = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function setText(id, v) {
    const el = document.getElementById(id);
    if (el && el.textContent !== v) el.textContent = v;
  }

  /* ------------------------------------------------------------------
     HUD & leichte Laufzeit-Updates (ohne komplettes Re-Render)
     ------------------------------------------------------------------ */

  function updateHud() {
    const s = Game.state;
    if (!s) return;
    setText("v-credits", fmtNum(Math.floor(s.credits)));
    setText("v-cps", "+" + fmtNum(Game.cps()) + "/s");
    setText("v-research", fmtNum(Math.floor(s.research)));
    setText("v-rps", "+" + fmtNum(Game.rps()) + "/s");
    updateExpBars();
  }

  function updateExpBars() {
    const now = Date.now();
    document.querySelectorAll("[data-exp-bar]").forEach(function (el) {
      const end = parseFloat(el.dataset.expEnd);
      const dur = parseFloat(el.dataset.expDur);
      if (!isFinite(end) || !isFinite(dur) || dur <= 0) return;
      const leftMs = Math.max(0, end - now);
      const pct = Math.min(100, ((dur * 1000 - leftMs) / (dur * 1000)) * 100);
      el.style.width = pct.toFixed(1) + "%";
      const row = el.closest(".exp-row");
      if (row) {
        const leftEl = row.querySelector("[data-exp-left]");
        if (leftEl) leftEl.textContent = fmtTime(leftMs / 1000);
      }
    });
  }

  /* ------------------------------------------------------------------
     Live-Nachziehen der Kauf-Buttons
     Passives Einkommen ändert Game.version nicht – ohne dieses
     Nachziehen blieben Buttons disabled, bis zum nächsten Re-Render
     (z. B. durch einen Tabwechsel). Darum disabled-Status hier im
     250-ms-Takt nachjustieren; im "Max"-Modus wird stattdessen ein
     komplettes Re-Render ausgelöst, damit die n×-Angabe stimmt.
     ------------------------------------------------------------------ */
  function refreshAfford() {
    const s = Game.state;
    if (!s) return;
    const isMax = s.settings.buyAmount === "max";
    let needsRender = false;
    document.querySelectorAll("#tab-content button[data-cost]").forEach(function (b) {
      if (b.dataset.lock) return; // z. B. Tech ohne Voraussetzungen bleibt gesperrt
      const cost = parseFloat(b.dataset.cost);
      if (!isFinite(cost)) return;
      let have;
      if (b.dataset.cur === "research") have = s.research;
      else if (b.dataset.cur === "epoch") have = Game.epochInfo().stock;
      else have = s.credits;
      const afford = have >= cost;
      if (b.disabled === !afford) return; // Zustand bereits korrekt
      const isBulkBuy = b.dataset.action === "buy-building" || b.dataset.action === "buy-ship";
      if (isMax && isBulkBuy) { needsRender = true; return; }
      b.disabled = !afford;
      b.classList.toggle("primary", afford);
    });
    if (needsRender) render();
  }

  /* ------------------------------------------------------------------
     Haupt-Render
     ------------------------------------------------------------------ */

  function render() {
    const s = Game.state;
    if (!s) return;
    const tab = s.settings.tab;
    document.querySelectorAll("#tabs button").forEach(function (b) {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    const root = document.getElementById("tab-content");
    switch (tab) {
      case "base":     root.innerHTML = viewBase(s); break;
      case "research": root.innerHTML = viewResearch(s); break;
      case "explore":  root.innerHTML = viewExplore(s); break;
      case "epoch":    root.innerHTML = viewEpoch(s); break;
      case "fleet":    root.innerHTML = viewFleet(s); break;
      case "codex":    root.innerHTML = viewCodex(s); break;
      default:         root.innerHTML = viewOverview(s);
    }
    updateHud();
  }

  /* ------------------------------------------------------------------
     Tab: Übersicht
     ------------------------------------------------------------------ */

  function objectiveText(s) {
    let sumB = 0;
    for (const k in s.buildings) sumB += s.buildings[k];
    if (sumB === 0) return "Baue in der <b>Basis</b> dein erstes Gebäude, um Credits zu erzeugen.";
    for (let i = 0; i < s.sectors.length; i++) {
      const st = s.sectors[i];
      const def = DATA.sectors[i];
      if (!st.unlocked) {
        return "Schalte den Sektor <b>" + esc(def.name) + "</b> frei (" + fmtNum(def.unlockCost) + " ₡) – oder baue zuerst weiter an deiner Basis.";
      }
      if (!st.cleared && st.explored < 100) {
        return "Erforsche <b>" + esc(def.name) + "</b> weiter (" + Math.floor(st.explored) +" %). Bei 100 % erscheint der Boss.";
      }
      if (!st.cleared) {
        return "Der Boss <b>" + esc(def.boss.name) + "</b> wartet in " + esc(def.name) + ". Besiege ihn unter <b>Erforschung</b>!";
      }
    }
    return "🌌 Alle Sektoren gesichert – das Universum steht dir offen. Sammle weiter Kodex-Einträge und Erfolge!";
  }

  function viewOverview(s) {
    const achCount = Object.keys(s.achievements).length;
    const loreCount = Object.keys(s.codex).filter(function (k) { return k.indexOf("lore_") === 0; }).length;
    const logHtml = s.log.length === 0
      ? '<p class="hint">Noch keine Einträge. Starte eine Expedition oder baue etwas!</p>'
      : s.log.map(function (l) {
          const time = new Date(l.t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
          return '<div class="log-line ' + l.type + '"><span class="log-time">' + time + "</span>" + esc(l.text) + "</div>";
        }).join("");

    return '' +
      '<div class="grid-2">' +
        '<div class="card">' +
          "<h2>Kommandozentrale</h2>" +
          '<button class="big-btn" data-action="manual-click">🖱️ Manuell schürfen <small>+' + fmtNum(Game.clickPower()) + " ₡ pro Klick</small></button>" +
          '<p class="hint">Das Signal von Proxima Centauri wartet auf eine Antwort. Baue deine Basis aus, schicke Expeditionen ins Unbekannte und stile deine Flotte für die Raumkämpfe.</p>' +
          '<div class="objective">🎯 ' + objectiveText(s) + "</div>" +
        "</div>" +
        '<div class="card">' +
          "<h2>Statistik</h2>" +
          '<table class="stats-table">' +
            "<tr><td>Insgesamt verdient</td><td>" + fmtNum(Math.floor(s.stats.totalCredits)) + ' ₡ · ' + fmtNum(Math.floor(s.stats.totalResearch)) + " ◆</td></tr>" +
            "<tr><td>Expeditionen</td><td>" + s.stats.expeditions + "</td></tr>" +
            "<tr><td>Schlachten gewonnen</td><td>" + s.stats.battlesWon + "</td></tr>" +
            "<tr><td>Schlachten verloren</td><td>" + s.stats.battlesLost + "</td></tr>" +
            "<tr><td>Schiffe verloren</td><td>" + s.stats.shipsLost + "</td></tr>" +
            "<tr><td>Erfolge</td><td>" + achCount + " / " + DATA.achievements.length + "</td></tr>" +
            "<tr><td>Kodex-Einträge</td><td>" + loreCount + " / " + DATA.lore.length + "</td></tr>" +
            "<tr><td>Spielzeit</td><td>" + fmtTime(s.stats.playtime) + "</td></tr>" +
          "</table>" +
        "</div>" +
      "</div>" +
      '<div class="card">' +
        "<h2>Logbuch</h2>" + logHtml +
      "</div>";
  }

  /* ------------------------------------------------------------------
     Tab: Basis (Gebäude)
     ------------------------------------------------------------------ */

  function buyRow(def, kind) {
    const info = Game.purchaseInfo(kind, def.id);
    let rate;
    if (kind === "building") {
      rate = def.cat === "credits"
        ? "+" + fmtNum(def.rate) + " ₡/s"
        : "+" + fmtNum(def.rate) + " ◆/s";
    } else {
      rate = "⚔ " + fmtNum(def.atk) + " · ❤ " + fmtNum(def.hp);
    }
    const label = info.n > 1 ? info.n + "×" : "1×";
    const desc = def.desc ? '<p class="desc">' + esc(def.desc) + "</p>" : "";
    return '' +
      '<div class="buy-row">' +
        '<div class="buy-icon">' + def.icon + "</div>" +
        '<div class="buy-info">' +
          "<b>" + esc(def.name) + '</b> <span class="owned">' + info.owned + "</span>" +
          '<span class="rate">' + rate + "</span>" +
          desc +
        "</div>" +
        '<button class="btn ' + (info.afford ? "primary" : "") + '" data-action="buy-' + kind + '" data-id="' + def.id + '" data-cost="' + Math.ceil(info.cost) + '"' + (info.afford ? "" : " disabled") + ">" +
          label + " · ₡ " + fmtNum(Math.ceil(info.cost)) +
        "</button>" +
      "</div>";
  }

  function viewBase(s) {
    const ba = s.settings.buyAmount;
    const chips = [1, 10, 100, "max"].map(function (v) {
      return '<button class="chip ' + (ba === v ? "active" : "") + '" data-action="buy-amount" data-amount="' + v + '">' +
        (v === "max" ? "Max" : "×" + v) + "</button>";
    }).join("");
    const creditsB = DATA.buildings.filter(function (b) { return b.cat === "credits"; })
      .map(function (d) { return buyRow(d, "building"); }).join("");
    const researchB = DATA.buildings.filter(function (b) { return b.cat === "research"; })
      .map(function (d) { return buyRow(d, "building"); }).join("");

    return '' +
      '<div class="card">' +
        "<h2>Basis</h2>" +
        '<div class="buy-amount">' + chips + "</div>" +
        '<p class="hint">Gebäude arbeiten kontinuierlich – auch wenn du offline bist (60 % Effizienz, bis zu 12 Stunden).</p>' +
        '<h3 class="section-title">₡ Credit-Industrie</h3>' + creditsB +
        '<h3 class="section-title">◆ Forschung</h3>' + researchB +
      "</div>";
  }

  /* ------------------------------------------------------------------
     Tab: Forschung (Technologien)
     ------------------------------------------------------------------ */

  function viewResearch(s) {
    const cards = DATA.techs.map(function (t) {
      const owned = !!s.techs[t.id];
      const reqsOk = t.req.every(function (r) { return s.techs[r]; });
      const afford = s.research >= t.cost;
      const cls = owned ? "tech-card owned" : (reqsOk ? "tech-card" : "tech-card locked-tech");
      let badge;
      if (owned) badge = '<span class="badge ok">✓ erforscht</span>';
      else if (!reqsOk) badge = '<span class="badge dim">gesperrt</span>';
      else if (afford) badge = '<span class="badge">bereit</span>';
      else badge = '<span class="badge warn">◆ fehlt</span>';
      const reqNames = t.req.map(function (r) {
        const d = DATA.techs.find(function (x) { return x.id === r; });
        return d ? d.name : r;
      });
      return '' +
        '<div class="' + cls + '">' +
          '<div class="tech-head"><span>' + t.icon + "</span><b>" + esc(t.name) + "</b>" + badge + "</div>" +
          '<p class="desc">' + esc(t.desc) + "</p>" +
          (owned ? "" :
            '<button class="btn ' + (reqsOk && afford ? "primary" : "") + '" data-action="buy-tech" data-id="' + t.id + '" data-cost="' + t.cost + '"' + (reqsOk ? "" : ' data-lock="1"') + (reqsOk && afford ? "" : " disabled") + ">" +
              "Erforschen · ◆ " + fmtNum(t.cost) +
            "</button>") +
          (!reqsOk ? '<p class="req-hint">Benötigt: ' + reqNames.map(esc).join(", ") + "</p>" : "") +
        "</div>";
    }).join("");

    return '' +
      '<div class="card">' +
        "<h2>Forschung</h2>" +
        '<p class="hint">Forschungspunkte ◆ entstehen aus Forschungsgebäuden, dekodierten Signalen und Expeditionen.</p>' +
        '<div class="grid-cards">' + cards + "</div>" +
      "</div>";
  }

  /* ------------------------------------------------------------------
     Tab: Erforschung (Sektoren, Expeditionen, Gegner)
     ------------------------------------------------------------------ */

  function threatInfo(pAtk, pHp, eAtk, eHp) {
    const ratio = (pAtk + pHp * 0.2) / Math.max(1, eAtk + eHp * 0.2);
    if (ratio < 0.4) return { label: "Tödlich", cls: "threat-deadly" };
    if (ratio < 0.8) return { label: "Stark", cls: "threat-strong" };
    if (ratio < 1.5) return { label: "Moderat", cls: "threat-mid" };
    if (ratio < 3) return { label: "Schwach", cls: "threat-weak" };
    return { label: "Leicht", cls: "threat-easy" };
  }

  function encounterCard(enc, s) {
    const pAtk = Game.fleetAtk(), pHp = Game.fleetHp();
    const th = threatInfo(pAtk, pHp, enc.atk, enc.hp);
    const ai = !!s.techs.aifight;
    const isBoss = enc.kind === "boss";
    return '' +
      '<div class="encounter-card' + (isBoss ? " boss" : "") + '">' +
        '<div class="enc-head">' +
          "<span>" + (isBoss ? "👑" : "👾") + "</span><b>" + esc(enc.name) + "</b>" +
          '<span class="badge ' + (isBoss ? "warn" : "dim") + '">' + (isBoss ? "BOSS" : "Gegner") + "</span>" +
        "</div>" +
        '<div class="enc-stats">' +
          "<span>⚔️ <b>" + fmtNum(enc.atk) + "</b></span>" +
          "<span>❤️ <b>" + fmtNum(enc.hp) + "</b></span>" +
          "<span>Beute: <b>" + fmtNum(enc.credits) + " ₡ · " + fmtNum(enc.research) + " ◆</b></span>" +
        "</div>" +
        '<div class="threat-line">Deine Flotte vs. Gegner: <span class="' + th.cls + '">' + th.label + "</span></div>" +
        (ai
          ? '<p class="hint">🤖 Die Gefechts-KI übernimmt (Taktik: Ausgewogen, +10 % Beute).</p>'
          : '<div class="tactic-row">Taktik:' +
              '<label><input type="radio" name="tactic-' + enc.uid + '" value="cautious"> Vorsichtig</label>' +
              '<label><input type="radio" name="tactic-' + enc.uid + '" value="balanced" checked> Ausgewogen</label>' +
              '<label><input type="radio" name="tactic-' + enc.uid + '" value="aggressive"> Aggressiv</label>' +
            "</div>") +
        '<div class="btn-row">' +
          '<button class="btn primary" data-action="attack" data-uid="' + enc.uid + '">⚔️ Angreifen</button>' +
          (isBoss ? "" : '<button class="btn" data-action="flee" data-uid="' + enc.uid + '">🏳️ Ausweichen</button>') +
        "</div>" +
      "</div>";
  }

  function viewExplore(s) {
    const m = Game.mults();
    const cards = DATA.sectors.map(function (def, i) {
      const st = s.sectors[i];

      if (!st.unlocked) {
        const prevCleared = i === 0 || s.sectors[i - 1].cleared;
        const canBuy = prevCleared && Game.canUnlockSector(i);
        return '' +
          '<div class="sector-card locked-sector">' +
            '<div class="sector-head">' +
              "<span>" + def.icon + "</span><h3>" + esc(def.name) + "</h3>" +
              '<span class="badge dim">🔒 gesperrt</span>' +
            "</div>" +
            '<p class="desc">' + esc(def.desc) + "</p>" +
            (prevCleared
              ? '<div class="sector-actions"><button class="btn ' + (s.credits >= def.unlockCost ? "primary" : "") + '" data-action="unlock-sector" data-i="' + i + '" data-cost="' + def.unlockCost + '"' + (canBuy ? "" : ' data-lock="1"') + (canBuy && s.credits >= def.unlockCost ? "" : " disabled") + ">" +
                  "Freischalten · ₡ " + fmtNum(def.unlockCost) + "</button></div>"
              : '<p class="req-hint">Schließe zuerst den vorherigen Sektor ab.</p>') +
          "</div>";
      }

      // expedition rows for this sector
      const expRows = s.expeditions.map(function (e, idx) {
        if (e.sector !== i) return "";
        const now = Date.now();
        const pct = e.dur > 0 ? Math.min(100, ((e.dur - (e.end - now)) / e.dur) * 100) : 100;
        return '' +
          '<div class="exp-row">' +
            "<span>🚀 " + esc(def.name) + "</span>" +
            '<div class="prog"><div class="prog-fill" data-exp-bar data-exp-end="' + e.end + '" data-exp-dur="' + e.dur + '" style="width:' + pct.toFixed(1) + '%"></div></div>' +
            '<span data-exp-left>' + fmtTime((e.end - now) / 1000) + "</span>" +
            '<button class="btn small" data-action="abort-exp" data-idx="' + idx + '">✕</button>' +
          "</div>";
      }).join("");

      const encs = s.encounters.filter(function (e) { return e.sector === i; })
        .map(function (e) { return encounterCard(e, s); }).join("");

      const slotsFree = freeSlots();
      const dur = Game.expDuration(def);
      const progressCls = "prog-fill";

      return '' +
        '<div class="sector-card' + (st.cleared ? " cleared" : "") + '">' +
          '<div class="sector-head">' +
            "<span>" + def.icon + "</span><h3>" + esc(def.name) + "</h3>" +
            (st.cleared
              ? '<span class="badge ok">✓ gesichert</span>'
              : '<span class="badge ' + (st.explored >= 100 ? "warn" : "dim") + '">' + (st.explored >= 100 ? "⚠ Boss aktiv" : Math.floor(st.explored) + " % erforscht") + "</span>") +
          "</div>" +
          '<p class="desc">' + esc(def.desc) + "</p>" +
          '<p class="threat-line">Bedrohung: <b>' + esc(def.threat) + "</b> · Boss: " + esc(def.boss.name) + "</p>" +
          '<div class="prog"><div class="' + progressCls + '" style="width:' + st.explored.toFixed(1) + '%"></div></div>' +
          '<p class="prog-label">Erforschung: ' + st.explored.toFixed(1) + " % " + (st.cleared ? "(abgeschlossen – hier gibt es weiterhin Beute)" : "(+" + (6 * (1 + m.exploreBonus)).toFixed(1) + " % pro Expedition)") + "</p>" +
          (expRows ? expRows : "") +
          '<div class="sector-actions btn-row">' +
            '<button class="btn primary" data-action="start-exp" data-i="' + i + '"' + (slotsFree > 0 ? "" : " disabled") + ">" +
              "🚀 Expedition starten (ca. " + fmtTime(dur) + ")" +
            "</button>" +
            (slotsFree <= 0 ? '<span class="hint">Alle ' + m.slots + " Slots belegt</span>" : "") +
          "</div>" +
          encs +
        "</div>";
    }).join("");

    return '' +
      '<div class="card">' +
        "<h2>Erforschung</h2>" +
        '<p class="hint">Expeditionsslots: <b>' + s.expeditions.length + " / " + m.slots + "</b> · Erforschungs-Bonus: +" + Math.round(m.exploreBonus * 100) + " % · Bei 100 % Erschließung erscheint der Boss des Sektors.</p>" +
      "</div>" + cards;
  }

  function freeSlots() {
    const s = Game.state;
    return Game.mults().slots - s.expeditions.length;
  }

  /* ------------------------------------------------------------------
     Tab: Epochen der Menschheit
     ------------------------------------------------------------------ */

  function viewEpoch(s) {
    const inf = Game.epochInfo();

    if (inf.finished) {
      return '' +
        '<div class="card">' +
          "<h2>📜 Epochen der Menschheit</h2>" +
          '<p class="desc">Alle 32 Epochen der Chronik sind gespielt – von den ersten Menschenaffen bis zum ' +
          'Zeitalter der Universen. Euer Vermächtnis: +' + Math.round(inf.idx * 2) +
          ' % Credits und Forschung. Das All wartet weiterhin auf Proxima Centauri…</p>' +
        "</div>";
    }

    const e = inf.def;
    const cont = !!DATA.epochContRes[e.res.id];
    const need = inf.need;
    const stageLeft = inf.stage >= inf.stages;
    const canStage = !inf.running && !stageLeft && inf.stock >= need;

    const stageBtn = (inf.running || stageLeft)
      ? ""
      : '<button class="btn primary" data-action="start-stage" data-cost="' + need + '" data-cur="epoch"' + (canStage ? "" : " disabled") + ">" +
          "⏳ Stufe " + (inf.stage + 1) + "/" + inf.stages + " vorantreiben (" + fmtTime(e.stageSec) + ")" +
        "</button>";

    const stageBar = inf.running
      ? '<div class="exp-row">' +
          "<span>⏳ Stufe " + (inf.stage + 1) + "</span>" +
          '<div class="prog"><div class="prog-fill" data-exp-bar data-exp-end="' + (Date.now() + inf.remainMs) +
            '" data-exp-dur="' + (e.stageSec * 1000) + '" style="width:' +
            (100 - (inf.remainMs / (e.stageSec * 1000)) * 100).toFixed(1) + '%"></div></div>' +
          '<span data-exp-left>' + fmtTime(inf.remainMs / 1000) + "</span>" +
        "</div>"
      : "";

    const bizRate = 0.6 * Math.pow(2.2, inf.idx);
    const bizRow = '' +
      '<div class="buy-row">' +
        '<div class="buy-icon">' + e.icon + "</div>" +
        '<div class="buy-info">' +
          "<b>" + esc(e.biz) + '</b> <span class="owned">' + inf.bizOwned + "</span>" +
          '<span class="rate">+' + fmtNum(bizRate) + " " + e.res.icon + "/s</span>" +
          '<p class="desc">Erzeugt ' + esc(e.res.name) + " für die Stufen dieser Epoche.</p>" +
        "</div>" +
        '<button class="btn ' + (s.credits >= inf.bizCost ? "primary" : "") + '" data-action="buy-epb" data-cost="' + inf.bizCost + '"' + (s.credits >= inf.bizCost ? "" : " disabled") + ">" +
          "Ausbau · ₡ " + fmtNum(inf.bizCost) +
        "</button>" +
      "</div>";

    const achChips = e.ach.map(function (a) { return '<span class="badge dim">' + esc(a) + "</span>"; }).join(" ");

    const encs = s.encounters.filter(function (enc) { return enc.ep === inf.idx; })
      .map(function (enc) { return encounterCard(enc, s); }).join("");

    const past = [];
    for (let i = 0; i < inf.idx; i++) {
      const pe = DATA.epochs[i];
      const stock = s.epoch.res[pe.res.id] || 0;
      let status;
      if (DATA.epochContRes[pe.res.id]) {
        status = "fortbesteht" + (stock > 0 ? " · Lager " + fmtNum(Math.floor(stock)) : "");
      } else {
        const mult = Game.epochResMult(i);
        status = "verblasst ×" + (mult <= 0.05 ? "0,05" : mult.toFixed(2).replace(".", ","));
      }
      past.push('<p class="story-line dim">' + pe.icon + " <b>" + esc(pe.name) + "</b> (" + esc(pe.years) + ") · " +
        pe.res.icon + " " + esc(pe.res.name) + ": " + status + "</p>");
    }

    return '' +
      '<div class="card">' +
        "<h2>📜 Epochen der Menschheit</h2>" +
        '<p class="hint">Epoche ' + (inf.idx + 1) + " / " + inf.total +
        " · Epochen-Vererbung: +" + Math.round(inf.idx * 2) + " % Credits &amp; Forschung</p>" +
      "</div>" +
      '<div class="card">' +
        '<div class="sector-head">' +
          "<span>" + e.icon + "</span><h3>" + esc(e.name) + "</h3>" +
          '<span class="badge">' + esc(e.years) + "</span>" +
        "</div>" +
        '<p class="threat-line">Ressource: ' + e.res.icon + " <b>" + esc(e.res.name) + "</b> · Lager: <b>" +
          fmtNum(Math.floor(inf.stock)) + "</b> · Produktion: <b>+" + fmtNum(inf.rate) + "/s</b>" +
          (cont ? ' · <span class="badge ok">fortbestehend</span>' : "") + "</p>" +
        (stageLeft
          ? '<p class="threat-line">👑 Alle Stufen gespielt – der Epochen-Wächter muss besiegt werden!</p>'
          : '<p class="prog-label">Stufe ' + inf.stage + " / " + inf.stages + " abgeschlossen · nächste Stufe kostet " +
            fmtNum(need) + " " + e.res.icon + "</p>") +
        stageBar +
        '<div class="sector-actions btn-row">' + stageBtn + "</div>" +
        bizRow +
        '<p class="req-hint">Errungenschaften: ' + achChips + "</p>" +
        '<p class="req-hint">Feinde: ' + esc(e.foes.join(", ")) + "</p>" +
        encs +
      "</div>" +
      (past.length ? '<div class="card"><h2>Vergangene Epochen</h2>' + past.join("") + "</div>" : "");
  }

  /* ------------------------------------------------------------------
     Tab: Flotte
     ------------------------------------------------------------------ */

  function viewFleet(s) {
    const rows = DATA.ships.map(function (d) { return buyRow(d, "ship"); }).join("");
    return '' +
      '<div class="card">' +
        "<h2>Flotte</h2>" +
        '<div class="fleet-summary">' +
          "<span>🚢 Schiffe: <b>" + Game.totalShips() + "</b></span>" +
          "<span>⚔️ Angriff: <b>" + fmtNum(Math.floor(Game.fleetAtk())) + "</b></span>" +
          "<span>❤️ Panzerung: <b>" + fmtNum(Math.floor(Game.fleetHp())) + "</b></span>" +
        "</div>" +
        '<p class="hint">Schiffe kämpfen automatisch in rundenbasierten Schlachten. Bei einer Niederlage verliert deine Flotte 50–75 % ihrer Schiffe – Nano-Reparatur reduziert Verluste.</p>' +
        '<div class="buy-amount">' +
          [1, 10, 100, "max"].map(function (v) {
            return '<button class="chip ' + (s.settings.buyAmount === v ? "active" : "") + '" data-action="buy-amount" data-amount="' + v + '">' + (v === "max" ? "Max" : "×" + v) + "</button>";
          }).join("") +
        "</div>" +
        rows +
      "</div>";
  }

  /* ------------------------------------------------------------------
     Tab: Kodex (Erfolge, Entdeckungen, Bossgeschichten)
     ------------------------------------------------------------------ */

  function viewCodex(s) {
    const achCount = Object.keys(s.achievements).length;
    const achs = DATA.achievements.map(function (a) {
      const got = !!s.achievements[a.id];
      return '' +
        '<div class="ach-card ' + (got ? "" : "locked") + '">' +
          '<span class="ach-icon">' + a.icon + "</span>" +
          "<b>" + esc(a.name) + "</b>" +
          '<span class="ach-desc">' + esc(a.desc) + "</span>" +
        "</div>";
    }).join("");

    const lores = DATA.lore.map(function (l) {
      const got = !!s.codex["lore_" + l.id];
      return '' +
        '<div class="lore-card ' + (got ? "" : "locked") + '">' +
          "<b>" + (got ? "📖 " + esc(l.title) : "🔒 Unbekanntes Signal") + "</b>" +
          "<p>" + (got ? esc(l.text) : "Schicke Expeditionen weiter, um diese Entdeckung zu machen.") + "</p>" +
        "</div>";
    }).join("");

    const bosses = DATA.sectors.map(function (sec, i) {
      const got = !!s.codex["boss_" + i];
      return '' +
        '<div class="lore-card boss-entry ' + (got ? "" : "locked") + '">' +
          "<b>" + (got ? "👑 " + esc(sec.boss.name) : "🔒 Unbesiegter Wächter") + "</b>" +
          "<p>" + (got ? esc(sec.bossLore) : "Besiege den Boss dieses Sektors, um seine Geschichte freizulegen.") + "</p>" +
        "</div>";
    }).join("");

    const loreCount = DATA.lore.filter(function (l) { return s.codex["lore_" + l.id]; }).length;

    return '' +
      '<div class="card">' +
        "<h2>Erfolge (" + achCount + " / " + DATA.achievements.length + ")</h2>" +
        '<p class="hint">Jeder Erfolg bringt +2 % auf Credit- und Forschungseinkommen.</p>' +
        '<div class="grid-cards">' + achs + "</div>" +
      "</div>" +
      '<div class="card">' +
        "<h2>Kodex der Entdeckungen (" + loreCount + " / " + DATA.lore.length + ")</h2>" +
        '<div class="grid-2">' + lores + "</div>" +
      "</div>" +
      '<div class="card">' +
        "<h2>Bossgeschichten</h2>" +
        '<div class="grid-2">' + bosses + "</div>" +
      "</div>";
  }

  /* ------------------------------------------------------------------
     Modal-Dialoge
     ------------------------------------------------------------------ */

  function openModal(html, kind) {
    const root = document.getElementById("modal-root");
    root.innerHTML = '<div class="modal-backdrop"><div class="modal">' + html + "</div></div>";
    modalKind = kind || "";
  }

  function closeModal() {
    document.getElementById("modal-root").innerHTML = "";
    modalKind = null;
  }

  function showIntro() {
    openModal(
      '<div class="modal-head"><h2>🚀 Willkommen, Kommandant!</h2></div>' +
      '<div class="modal-body">' +
        '<p class="story-line">Jahr 2087. Deine Tiefantenne fängt aus dem interstellaren Raum ein wiederkehrendes Signal aus <b>Proxima Centauri</b>. Die entschlüsselte Botschaft ist kurz und klar: <b>„IHR SEID NICHT ALLE.“</b></p>' +
        '<p class="story-line">Du übernimmst das Kommando über eine kleine Station am Rand des Sonnensystems. Deine Mission: <b>entdecken, aufrüsten, kämpfen</b> – und schließlich die Antwort finden.</p>' +
        "<h3>So funktioniert's</h3>" +
        '<p class="story-line dim">🏭 <b>Basis:</b> Gebäude erzeugen Credits ₡ und Forschung ◆ – auch während du offline bist.</p>' +
        '<p class="story-line dim">🧭 <b>Erforschung:</b> Schicke Expeditionen in 8 Sektoren. Bei 100 % Erschließung erscheint der Boss.</p>' +
        '<p class="story-line dim">⚔️ <b>Kampf:</b> Baue Schiffe, wähle eine Taktik und besiege Feinde – bis hin zu „Somebody Out There“.</p>' +
        '<p class="story-line dim">💾 Dein Fortschritt wird automatisch in deinem Browser gespeichert.</p>' +
      "</div>" +
      '<div class="modal-foot"><button class="btn primary" data-action="close-modal">Kommando übernehmen</button></div>',
      "intro"
    );
  }

  function showOffline(info) {
    openModal(
      '<div class="modal-head"><h2>🌙 Willkommen zurück!</h2></div>' +
      '<div class="modal-body">' +
        "<p class=\"story-line\">Während du <b>" + fmtTime(info.seconds) + "</b> offline warst, arbeitete deine Basis weiter (60 % Effizienz):</p>" +
        '<p class="story-line">+' + fmtNum(Math.floor(info.credits)) + " ₡ · +" + fmtNum(Math.floor(info.research)) + " ◆</p>" +
      "</div>" +
      '<div class="modal-foot"><button class="btn primary" data-action="close-modal">Weiter!</button></div>',
      "offline"
    );
  }

  function showSettings() {
    const exp = SaveSys.exportStr(Game.state);
    openModal(
      '<div class="modal-head"><h2>⚙️ Einstellungen</h2><button class="icon-btn" data-action="close-modal">✕</button></div>' +
      '<div class="modal-body">' +
        "<h3>Spielstand exportieren</h3>" +
        '<textarea id="export-area" rows="3" readonly>' + esc(exp) + "</textarea>" +
        '<div class="btn-row"><button class="btn small" data-action="copy-export">📋 Kopieren</button></div>' +
        "<h3>Spielstand importieren</h3>" +
        '<textarea id="import-area" rows="3" placeholder="Hier einen exportierten Code einfügen…"></textarea>' +
        '<div class="btn-row"><button class="btn small" data-action="do-import">📥 Importieren</button></div>' +
        "<h3>Gefahrenzone</h3>" +
        '<p class="hint">Löscht deinen Spielstand unwiderruflich aus dem Browser.</p>' +
        '<div class="btn-row"><button class="btn danger small" data-action="reset-save">🗑️ Spielstand löschen</button></div>' +
      "</div>" +
      '<div class="modal-foot"><button class="btn" data-action="close-modal">Schließen</button></div>',
      "settings"
    );
  }

  function showBattle(b) {
    const r = b.report;
    const banner = r.result === "win" ? "🏆 SIEG!" : (r.result === "loss" ? "💥 NIEDERLAGE" : "🤝 UNENTSCHIEDEN");
    const startIdx = Math.max(0, r.lines.length - 8);
    const linesHtml = r.lines.slice(startIdx).map(function (l, i) {
      return '<div class="battle-line ' + (startIdx + i >= r.lines.length - 4 ? "hl" : "") + '">' + esc(l) + "</div>";
    }).join("") + (startIdx > 0 ? '<div class="battle-line">… ' + startIdx + " weitere Runden …</div>" : "");

    let extra = "";
    if (r.result === "win" && b.rewards) {
      extra += '<p class="battle-result-line">Beute: <b>+' + fmtNum(b.rewards.credits) + " ₡ · +" + fmtNum(b.rewards.research) + " ◆</b></p>";
    }
    if (b.losses && b.losses.total > 0) {
      extra += '<p class="battle-result-line">Verluste: <b>' + b.losses.total + (b.losses.total === 1 ? " Schiff" : " Schiffe") + "</b></p>";
    }
    if (r.result === "win" && b.enc.kind === "boss") {
      if (Number.isInteger(b.enc.ep)) {
        extra += '<p class="battle-result-line">👑 Der Epochen-Wächter ist besiegt! Eine ganze Epoche geht jetzt in die Geschichte ein.</p>';
      } else {
        extra += '<p class="battle-result-line">👑 Der Sektor ist gesichert! Eine neue Bossgeschichte liegt im Kodex.</p>';
      }
    }

    openModal(
      '<div class="modal-head"><h2>⚔️ Schlacht: ' + esc(b.enc.name) + '</h2><button class="icon-btn" data-action="close-modal">✕</button></div>' +
      '<div class="modal-body">' +
        '<div class="battle-report ' + r.result + '">' +
          '<div class="battle-banner">' + banner + " · " + (r.rounds === 1 ? "1 Runde" : r.rounds + " Runden") + "</div>" +
          '<div class="battle-log">' + linesHtml + "</div>" +
          extra +
        "</div>" +
      "</div>" +
      '<div class="modal-foot"><button class="btn primary" data-action="close-modal">Schließen</button></div>',
      "battle"
    );
  }

  /* ------------------------------------------------------------------
     Kleine Flugtext-Animation für Manuell-Klicks
     ------------------------------------------------------------------ */

  function floatText(x, y, txt) {
    const el = document.createElement("div");
    el.textContent = txt;
    el.style.cssText = "position:fixed;left:" + x + "px;top:" + y + "px;color:var(--accent2);font-weight:700;pointer-events:none;z-index:99;font-size:14px;transition:all 0.8s ease-out;";
    document.body.appendChild(el);
    requestAnimationFrame(function () {
      el.style.transform = "translateY(-42px)";
      el.style.opacity = "0";
    });
    setTimeout(function () { el.remove(); }, 850);
  }

  /* ------------------------------------------------------------------
     Sternenhimmel-Hintergrund
     ------------------------------------------------------------------ */

  function initStarfield() {
    const canvas = document.getElementById("starfield");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");
    let stars = [];
    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      stars = [];
      const n = Math.min(160, Math.floor(canvas.width * canvas.height / 9000));
      for (let i = 0; i < n; i++) {
        stars.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          r: Math.random() * 1.4 + 0.3,
          s: Math.random() * 0.15 + 0.03,
          a: Math.random(),
        });
      }
    }
    resize();
    window.addEventListener("resize", resize);
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const st of stars) {
        if (!reduced) {
          st.y += st.s;
          if (st.y > canvas.height) { st.y = 0; st.x = Math.random() * canvas.width; }
        }
        ctx.globalAlpha = 0.25 + st.a * 0.5;
        ctx.fillStyle = "#cfe9ff";
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!reduced) requestAnimationFrame(frame);
    }
    frame();
  }

  /* ------------------------------------------------------------------
     Event-Delegation
     ------------------------------------------------------------------ */

  function bindEvents() {
    document.addEventListener("click", function (e) {
      // Klick auf den Hintergrund schließt den Dialog
      if (e.target.classList && e.target.classList.contains("modal-backdrop")) {
        closeModal();
        return;
      }
      const el = e.target.closest("[data-action]");
      if (!el) return;
      const a = el.dataset.action;

      switch (a) {
        case "tab":
          Game.setTab(el.dataset.tab);
          break;
        case "buy-amount":
          Game.setBuyAmount(el.dataset.amount === "max" ? "max" : parseInt(el.dataset.amount, 10));
          break;
        case "buy-building":
          Game.buyBuilding(el.dataset.id);
          break;
        case "buy-ship":
          Game.buyShip(el.dataset.id);
          break;
        case "buy-tech":
          Game.buyTech(el.dataset.id);
          break;
        case "unlock-sector":
          Game.unlockSector(parseInt(el.dataset.i, 10));
          break;
        case "start-exp":
          Game.startExpedition(parseInt(el.dataset.i, 10));
          break;
        case "abort-exp":
          Game.abortExpedition(parseInt(el.dataset.idx, 10));
          break;
        case "attack": {
          const uid = el.dataset.uid;
          const checked = document.querySelector('input[name="tactic-' + uid + '"]:checked');
          const tactic = checked ? checked.value : "balanced";
          const b = Game.attack(uid, tactic);
          if (b) showBattle(b);
          break;
        }
        case "flee":
          Game.flee(el.dataset.uid);
          break;
        case "buy-epb":
          Game.buyEpochBuilding();
          break;
        case "start-stage":
          Game.startStage();
          break;
        case "manual-click": {
          const p = Game.manualClick();
          floatText(e.clientX, e.clientY, "+" + fmtNum(p) + " ₡");
          break;
        }
        case "save-now":
          Game.saveNow();
          toastMsg("💾 Gespeichert.", "success");
          break;
        case "open-settings":
          showSettings();
          break;
        case "close-modal":
          closeModal();
          break;
        case "copy-export": {
          const ta = document.getElementById("export-area");
          if (ta) {
            ta.select();
            try { document.execCommand("copy"); toastMsg("In die Zwischenablage kopiert.", "success"); }
            catch (err) { toastMsg("Kopieren nicht möglich – Text bitte manuell markieren.", "warn"); }
          }
          break;
        }
        case "do-import": {
          const ta = document.getElementById("import-area");
          const obj = ta ? SaveSys.importStr(ta.value) : null;
          if (obj && Game.importSave(obj)) {
            toastMsg("Spielstand importiert.", "success");
            closeModal();
          } else {
            toastMsg("Ungültiger Spielstand-Code.", "warn");
          }
          break;
        }
        case "reset-save":
          if (el.dataset.confirm === "1") {
            Game.resetSave();
            closeModal();
            toastMsg("Spielstand gelöscht.", "warn");
          } else {
            el.dataset.confirm = "1";
            el.textContent = "Wirklich löschen? Nochmal klicken!";
          }
          break;
      }
    });
  }

  /* ------------------------------------------------------------------
     Start
     ------------------------------------------------------------------ */

  function init() {
    bindEvents();
    initStarfield();
    render();
    setInterval(function () {
      if (Game.version !== lastVersion) {
        lastVersion = Game.version;
        render();
      }
      updateHud();
      refreshAfford();
    }, 250);
  }

  function boot() {
    const res = Game.init();
    init();
    Game.start();
    SaveSys.updateFooter();
    if (res.fresh) showIntro();
    if (res.offlineInfo) showOffline(res.offlineInfo);
  }

  return {
    init: init,
    boot: boot,
    showIntro: showIntro,
    showOffline: showOffline,
    showSettings: showSettings,
    showBattle: showBattle,
    closeModal: closeModal,
    esc: esc,
  };
})();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", function () { UI.boot(); });
} else {
  UI.boot();
}