"use strict";

/* =====================================================================
   SOT – Kern-Spiellogik
   ---------------------------------------------------------------------
   State, Wirtschaft, Expeditionen, Raumkämpfe, Achievements,
   Offline-Fortschritt und Spielstand-Verwaltung.
   Abhängig von: data.js, save.js, combat.js
   ===================================================================== */

const Game = (function () {

  /* ------------------------------------------------------------------
     Zustand
     ------------------------------------------------------------------ */

  let state = null;
  let version = 0;          // ändert sich bei jeder relevanten Änderung → UI rendert neu
  let lastBattle = null;    // letzter Schlachtbericht (für das Modal)
  let devMode = false;
  let loopTimer = null;
  let lastTick = 0;
  let lastAutosave = 0;

  function bump() { version++; }
  function nowMs() { return Date.now(); }
  function isPlainObject(o) { return o && typeof o === "object" && !Array.isArray(o); }
  function uidGen() { return "e" + nowMs().toString(36) + Math.floor(Math.random() * 46656).toString(36); }

  function createState() {
    return {
      version: DATA.version,
      credits: DATA.start.credits,
      research: DATA.start.research,
      buildings: {},
      ships: {},
      techs: {},
      sectors: DATA.sectors.map(function (s, i) {
        return { unlocked: i === 0, explored: 0, bossSpawned: false, cleared: false };
      }),
      expeditions: [],
      encounters: [],
      stats: {
        totalCredits: 0, totalResearch: 0, expeditions: 0,
        battlesWon: 0, battlesLost: 0, shipsLost: 0, playtime: 0,
      },
      achievements: {},
      codex: {},
      bonus: { credits: 0, research: 0 },
      settings: { lastSave: nowMs(), buyAmount: 1, tab: "overview" },
      log: [],
    };
  }

  /* Defensiver Merge: gespeicherte Daten werden typgeprüft in einen
     frischen State übernommen – fehlende/späte Felder schaden nichts. */
  function mergeState(fresh, saved) {
    if (!isPlainObject(saved)) return fresh;
    function num(v, d) { return (typeof v === "number" && isFinite(v)) ? v : d; }

    fresh.credits = Math.max(0, num(saved.credits, fresh.credits));
    fresh.research = Math.max(0, num(saved.research, fresh.research));

    for (const def of DATA.buildings) {
      const v = saved.buildings && saved.buildings[def.id];
      if (typeof v === "number" && isFinite(v) && v >= 0) fresh.buildings[def.id] = Math.floor(v);
    }
    for (const def of DATA.ships) {
      const v = saved.ships && saved.ships[def.id];
      if (typeof v === "number" && isFinite(v) && v >= 0) fresh.ships[def.id] = Math.floor(v);
    }
    for (const def of DATA.techs) {
      if (saved.techs && saved.techs[def.id] === true) fresh.techs[def.id] = true;
    }

    if (Array.isArray(saved.sectors)) {
      saved.sectors.forEach(function (s, i) {
        if (i >= fresh.sectors.length || !isPlainObject(s)) return;
        fresh.sectors[i].unlocked = !!s.unlocked || i === 0;
        fresh.sectors[i].explored = Math.min(100, Math.max(0, num(s.explored, 0)));
        fresh.sectors[i].bossSpawned = !!s.bossSpawned;
        fresh.sectors[i].cleared = !!s.cleared;
      });
    }

    if (Array.isArray(saved.expeditions)) {
      fresh.expeditions = saved.expeditions
        .filter(function (e) {
          return isPlainObject(e) && Number.isInteger(e.sector) &&
            e.sector >= 0 && e.sector < DATA.sectors.length &&
            isFinite(e.end) && isFinite(e.dur);
        })
        .map(function (e) { return { sector: e.sector, end: e.end, dur: e.dur }; });
    }

    if (Array.isArray(saved.encounters)) {
      fresh.encounters = saved.encounters
        .filter(function (e) {
          return isPlainObject(e) && e.uid && Number.isInteger(e.sector) &&
            e.sector >= 0 && e.sector < DATA.sectors.length;
        })
        .map(function (e) {
          return {
            uid: String(e.uid), sector: e.sector,
            kind: e.kind === "boss" ? "boss" : "normal",
            name: String(e.name || "Unbekannt"),
            atk: Math.max(0, num(e.atk, 1)), hp: Math.max(1, num(e.hp, 1)),
            credits: Math.max(0, num(e.credits, 0)), research: Math.max(0, num(e.research, 0)),
            spawnedAt: num(e.spawnedAt, nowMs()),
          };
        });
    }

    if (isPlainObject(saved.stats)) {
      for (const k of Object.keys(fresh.stats)) fresh.stats[k] = Math.max(0, num(saved.stats[k], 0));
    }

    if (isPlainObject(saved.achievements)) {
      for (const k of Object.keys(saved.achievements)) {
        if (saved.achievements[k]) fresh.achievements[k] = num(saved.achievements[k], nowMs());
      }
    }
    if (isPlainObject(saved.codex)) {
      for (const k of Object.keys(saved.codex)) if (saved.codex[k]) fresh.codex[k] = true;
    }

    if (isPlainObject(saved.settings)) {
      fresh.settings.lastSave = num(saved.settings.lastSave, nowMs());
      const ba = saved.settings.buyAmount;
      fresh.settings.buyAmount = (ba === 1 || ba === 10 || ba === 100 || ba === "max") ? ba : 1;
      const tabs = ["overview", "base", "research", "explore", "fleet", "codex"];
      if (tabs.indexOf(saved.settings.tab) >= 0) fresh.settings.tab = saved.settings.tab;
    }

    if (Array.isArray(saved.log)) {
      fresh.log = saved.log
        .filter(function (l) { return isPlainObject(l) && typeof l.text === "string"; })
        .slice(0, 40)
        .map(function (l) {
          return { t: num(l.t, nowMs()), text: l.text, type: ["", "warn", "good"].indexOf(l.type) >= 0 ? l.type : "" };
        });
    }

    return fresh;
  }

  /* ------------------------------------------------------------------
     Multiplikatoren & Produktion
     ------------------------------------------------------------------ */

  function techCount(ids) {
    let n = 0;
    for (const id of ids) if (state.techs[id]) n++;
    return n;
  }

  function mults() {
    const t = state.techs;
    const m = {
      credits: 1, research: 1, expSpeed: 1,
      exploreBonus: 0, rewardBonus: 0,
      atk: 1, hp: 1, losses: 1, battleReward: 1,
      slots: 1,
    };
    if (t.fusion1) m.credits *= 2;
    if (t.fusion2) m.credits *= 2;
    if (t.fusion3) m.credits *= 2;
    if (t.qecon) m.credits *= 1.5;
    if (t.darkres1) m.research *= 2;
    if (t.darkres2) m.research *= 2;
    m.expSpeed = Math.pow(0.8, techCount(["engine1", "engine2", "engine3"]));
    if (t.sensor1) { m.exploreBonus += 0.30; m.rewardBonus += 0.15; }
    if (t.sensor2) { m.exploreBonus += 0.30; m.rewardBonus += 0.15; }
    if (t.slot1) m.slots += 1;
    if (t.slot2) m.slots += 1;
    if (t.wep1) m.atk *= 1.25;
    if (t.wep2) m.atk *= 1.25;
    if (t.wep3) m.atk *= 1.25;
    if (t.antimatter) m.atk *= 2;
    if (t.shield1) m.hp *= 1.3;
    if (t.shield2) m.hp *= 1.3;
    if (t.nanorep) m.losses *= 0.6;
    if (t.aifight) m.battleReward *= 1.1;
    const b = state.bonus || { credits: 0, research: 0 };
    m.credits *= 1 + (b.credits || 0);
    m.research *= 1 + (b.research || 0);
    return m;
  }

  function cps() {
    const m = mults();
    let c = 0;
    for (const def of DATA.buildings) {
      if (def.cat === "credits") c += (state.buildings[def.id] || 0) * def.rate;
    }
    return c * m.credits;
  }

  function rps() {
    const m = mults();
    let r = 0;
    for (const def of DATA.buildings) {
      if (def.cat === "research") r += (state.buildings[def.id] || 0) * def.rate;
    }
    return r * m.research;
  }

  function fleetAtk() {
    const m = mults();
    let a = 0;
    for (const def of DATA.ships) a += (state.ships[def.id] || 0) * def.atk;
    return a * m.atk;
  }

  function fleetHp() {
    const m = mults();
    let h = 0;
    for (const def of DATA.ships) h += (state.ships[def.id] || 0) * def.hp;
    return h * m.hp;
  }

  function totalShips() {
    let n = 0;
    for (const def of DATA.ships) n += (state.ships[def.id] || 0);
    return n;
  }

  function clickPower() { return 2 + cps() * 0.05; }

  /* ------------------------------------------------------------------
     Kosten & Käufe
     ------------------------------------------------------------------ */

  function bulkCost(def, owned, n) {
    const g = def.growth;
    return def.cost * Math.pow(g, owned) * (Math.pow(g, n) - 1) / (g - 1);
  }

  function maxAffordable(def, owned, money) {
    const g = def.growth;
    const base = def.cost * Math.pow(g, owned);
    if (money < base) return 0;
    return Math.floor(Math.log((money * (g - 1)) / base + 1) / Math.log(g));
  }

  function purchaseInfo(kind, id) {
    const list = kind === "building" ? DATA.buildings : DATA.ships;
    const def = list.find(function (d) { return d.id === id; });
    if (!def) return null;
    const owned = kind === "building" ? (state.buildings[id] || 0) : (state.ships[id] || 0);
    let n;
    if (state.settings.buyAmount === "max") {
      n = maxAffordable(def, owned, state.credits);
    } else {
      n = state.settings.buyAmount;
    }
    const cost = n > 0 ? bulkCost(def, owned, n) : def.cost * Math.pow(def.growth, owned);
    return { def: def, owned: owned, n: n, cost: cost, afford: n > 0 && state.credits >= cost, kind: kind };
  }

  function buyBuilding(id) {
    const info = purchaseInfo("building", id);
    if (!info || info.n <= 0 || !info.afford) { toastMsg("Nicht genug Credits.", "warn"); return false; }
    state.credits -= info.cost;
    state.buildings[id] = info.owned + info.n;
    addLog(info.def.icon + " " + info.n + "× " + info.def.name + " gebaut.", "");
    checkAchievements(); bump();
    return true;
  }

  function buyShip(id) {
    const info = purchaseInfo("ship", id);
    if (!info || info.n <= 0 || !info.afford) { toastMsg("Nicht genug Credits.", "warn"); return false; }
    state.credits -= info.cost;
    state.ships[id] = info.owned + info.n;
    addLog(info.def.icon + " " + info.n + "× " + info.def.name + " in die Flotte aufgenommen.", "");
    checkAchievements(); bump();
    return true;
  }

  function techName(id) {
    const d = DATA.techs.find(function (t) { return t.id === id; });
    return d ? d.name : id;
  }

  function buyTech(id) {
    const def = DATA.techs.find(function (t) { return t.id === id; });
    if (!def || state.techs[id]) return false;
    for (const r of def.req) {
      if (!state.techs[r]) { toastMsg("Benötigt zuerst: " + techName(r), "warn"); return false; }
    }
    if (state.research < def.cost) { toastMsg("Nicht genug Forschungspunkte.", "warn"); return false; }
    state.research -= def.cost;
    state.techs[id] = true;
    addLog(def.icon + " Technologie erforscht: " + def.name + ".", "good");
    toastMsg("Erforscht: " + def.name, "success");
    checkAchievements(); bump();
    return true;
  }

  /* ------------------------------------------------------------------
     Sektoren & Expeditionen
     ------------------------------------------------------------------ */

  function canUnlockSector(i) {
    if (i < 0 || i >= DATA.sectors.length) return false;
    if (state.sectors[i].unlocked) return false;
    if (i > 0 && !state.sectors[i - 1].cleared) return false;
    return true;
  }

  function unlockSector(i) {
    const def = DATA.sectors[i];
    if (!def || !canUnlockSector(i)) return false;
    if (state.credits < def.unlockCost) { toastMsg("Nicht genug Credits.", "warn"); return false; }
    state.credits -= def.unlockCost;
    state.sectors[i].unlocked = true;
    addLog("🧭 Neuer Sektor freigeschaltet: " + def.name + ".", "good");
    toastMsg("Sektor freigeschaltet: " + def.name, "success");
    checkAchievements(); bump();
    return true;
  }

  function expDuration(sectorDef) {
    const m = mults();
    return Math.max(4, 18 * sectorDef.distance * m.expSpeed); // Sekunden
  }

  function startExpedition(i) {
    if (!state.sectors[i] || !state.sectors[i].unlocked) return false;
    const m = mults();
    if (state.expeditions.length >= m.slots) {
      toastMsg("Alle Expeditions-Slots belegt (" + m.slots + ").", "warn");
      return false;
    }
    const dur = expDuration(DATA.sectors[i]);
    state.expeditions.push({ sector: i, end: nowMs() + dur * 1000, dur: dur * 1000 });
    addLog("🚀 Expedition gestartet: " + DATA.sectors[i].name + " (" + fmtTime(dur) + ")", "");
    bump();
    return true;
  }

  function abortExpedition(idx) {
    const e = state.expeditions[idx];
    if (!e) return false;
    state.expeditions.splice(idx, 1);
    addLog("Expedition abgebrochen: " + DATA.sectors[e.sector].name + ".", "warn");
    bump();
    return true;
  }

  function weightedRoll(table) {
    let total = 0;
    for (const r of table) total += r.w;
    let x = Math.random() * total;
    for (const r of table) { x -= r.w; if (x <= 0) return r.type; }
    return table[table.length - 1].type;
  }

  function spawnEncounter(sectorIdx, kind) {
    const sec = DATA.sectors[sectorIdx];
    let enc;
    if (kind === "boss") {
      enc = {
        uid: uidGen(), sector: sectorIdx, kind: "boss", name: sec.boss.name,
        atk: Math.round(sec.power * DATA.enemy.boss.atk),
        hp: Math.round(sec.power * DATA.enemy.boss.hp),
        credits: Math.round(sec.power * DATA.enemy.boss.credits),
        research: Math.round(sec.power * DATA.enemy.boss.research),
        spawnedAt: nowMs(),
      };
      state.sectors[sectorIdx].bossSpawned = true;
      addLog("⚠️ BOSS gesichtet: " + enc.name + " (" + sec.name + ")!", "warn");
      toastMsg("Boss gesichtet: " + enc.name, "warn");
    } else {
      const names = sec.enemyNames;
      enc = {
        uid: uidGen(), sector: sectorIdx, kind: "normal",
        name: names[Math.floor(Math.random() * names.length)],
        atk: Math.round(sec.power * DATA.enemy.normal.atk * (0.9 + Math.random() * 0.2)),
        hp: Math.round(sec.power * DATA.enemy.normal.hp * (0.9 + Math.random() * 0.2)),
        credits: Math.round(sec.power * DATA.enemy.normal.credits),
        research: Math.round(sec.power * DATA.enemy.normal.research),
        spawnedAt: nowMs(),
      };
      addLog("👁️ Feindliche Formation gesichtet: " + enc.name + ".", "warn");
    }
    state.encounters.push(enc);
    return enc;
  }

  function resolveExpedition(exp) {
    const i = exp.sector;
    const sec = DATA.sectors[i];
    const st = state.sectors[i];
    const m = mults();

    // Erforschungs-Fortschritt
    if (!st.cleared) {
      st.explored = Math.min(100, st.explored + 6 * (1 + m.exploreBonus));
    }
    state.stats.expeditions++;

    const table = st.cleared ? DATA.clearedRolls : DATA.expeditionRolls;
    let type = weightedRoll(table);
    if (type === "encounter" && state.encounters.length >= 8) type = "cache"; // Limit
    const rm = 1 + m.rewardBonus;
    let msg = "";

    switch (type) {
      case "cache": {
        const c = Math.max(10, Math.round(sec.power * 15 * (0.75 + Math.random() * 0.5) * rm));
        state.credits += c; state.stats.totalCredits += c;
        msg = "Rohstoff-Cache geborgen: +" + fmtNum(c) + " ₡";
        break;
      }
      case "signal": {
        const r = Math.max(2, Math.round(sec.power * 4 * (0.75 + Math.random() * 0.5) * rm));
        state.research += r; state.stats.totalResearch += r;
        msg = "Signal dekodiert: +" + fmtNum(r) + " ◆";
        break;
      }
      case "derelict": {
        const c = Math.max(8, Math.round(sec.power * 8 * (0.75 + Math.random() * 0.5) * rm));
        const r = Math.max(1, Math.round(sec.power * 2 * (0.75 + Math.random() * 0.5) * rm));
        state.credits += c; state.research += r;
        state.stats.totalCredits += c; state.stats.totalResearch += r;
        msg = "Wrack geborgen: +" + fmtNum(c) + " ₡, +" + fmtNum(r) + " ◆";
        break;
      }
      case "anomaly": {
        const r = Math.max(3, Math.round(sec.power * 6 * (0.75 + Math.random() * 0.5) * rm));
        state.research += r; state.stats.totalResearch += r;
        msg = "Anomalie gemessen: +" + fmtNum(r) + " ◆";
        break;
      }
      case "dust": {
        const c = Math.max(4, Math.round(sec.power * 2 * rm));
        state.credits += c; state.stats.totalCredits += c;
        msg = "Nur Staub und Stille – Sensordaten verkauft: +" + fmtNum(c) + " ₡";
        break;
      }
      case "encounter": {
        spawnEncounter(i, "normal");
        msg = "❗ Feindliche Formation im Anflug!";
        break;
      }
      case "lore": {
        const locked = DATA.lore.filter(function (l) { return !state.codex["lore_" + l.id]; });
        if (locked.length > 0) {
          const l = locked[Math.floor(Math.random() * locked.length)];
          state.codex["lore_" + l.id] = true;
          msg = "📖 Einzigartige Entdeckung: „" + l.title + "“ – im Kodex verzeichnet!";
          toastMsg("Neuer Kodex-Eintrag: " + l.title, "success");
        } else {
          const r = Math.max(5, Math.round(sec.power * 5 * rm));
          state.research += r; state.stats.totalResearch += r;
          msg = "Alle Geheimnisse gelüftet – Notizen ausgewertet: +" + fmtNum(r) + " ◆";
        }
        break;
      }
    }

    // Bei 100 % Erforschung erscheint der Boss
    if (st.explored >= 100 && !st.bossSpawned && !st.cleared) {
      spawnEncounter(i, "boss");
    }

    addLog("🧭 " + sec.name + ": " + msg,
      type === "encounter" ? "warn" : (type === "lore" ? "good" : ""));
    checkAchievements();
    bump();
  }

  /* ------------------------------------------------------------------
     Raumkampf
     ------------------------------------------------------------------ */

  function computeLossFrac(report, m) {
    const dmgRatio = report.hpMax > 0 ? report.damageTaken / report.hpMax : 1;
    let frac;
    if (report.result === "win") frac = Math.min(0.35, dmgRatio * 0.6);
    else if (report.result === "draw") frac = 0.25 + dmgRatio * 0.3;
    else frac = 0.5 + Math.random() * 0.25; // Niederlage: 50–75 % Verlust
    return Math.min(1, frac * m.losses);
  }

  function applyShipLosses(frac) {
    const lost = {};
    let total = 0;
    for (const def of DATA.ships) {
      const count = state.ships[def.id] || 0;
      if (count <= 0) continue;
      const l = Math.floor(count * frac);
      if (l > 0) { lost[def.id] = l; total += l; }
    }
    if (total === 0 && frac > 0 && totalShips() > 0) {
      // mindestens ein Schiff verlieren: der häufigste Typ nimmt einen Treffer
      let bestId = null, bestCount = -1;
      for (const def of DATA.ships) {
        const c = state.ships[def.id] || 0;
        if (c > bestCount) { bestCount = c; bestId = def.id; }
      }
      if (bestId && bestCount > 0) { lost[bestId] = 1; total = 1; }
    }
    for (const id in lost) {
      state.ships[id] = Math.max(0, (state.ships[id] || 0) - lost[id]);
    }
    return { perType: lost, total: total };
  }

  function attack(encUid, tacticId) {
    const idx = state.encounters.findIndex(function (e) { return e.uid === encUid; });
    if (idx < 0) return null;
    const enc = state.encounters[idx];
    if (totalShips() <= 0) {
      toastMsg("Deine Flotte ist zerstört – baue neue Schiffe!", "warn");
      return null;
    }
    const m = mults();
    const report = Combat.simulate(fleetAtk(), fleetHp(), enc.atk, enc.hp, tacticId || "balanced", enc.name);
    const frac = computeLossFrac(report, m);
    const losses = applyShipLosses(frac);

    let rewards = null;
    if (report.result === "win") {
      const c = Math.round(enc.credits * (1 + m.rewardBonus) * m.battleReward);
      const r = Math.round(enc.research * (1 + m.rewardBonus) * m.battleReward);
      state.credits += c; state.research += r;
      state.stats.totalCredits += c; state.stats.totalResearch += r;
      state.stats.battlesWon++;
      state.encounters.splice(idx, 1);
      rewards = { credits: c, research: r };
      if (enc.kind === "boss") {
        const st = state.sectors[enc.sector];
        st.cleared = true;
        st.explored = 100;
        state.codex["boss_" + enc.sector] = true;
        addLog("🏆 Boss besiegt: " + enc.name + "! Sektor „" + DATA.sectors[enc.sector].name + "“ gesichert.", "good");
        toastMsg("Sektor gesichert: " + DATA.sectors[enc.sector].name, "success");
      } else {
        addLog("⚔️ Sieg über " + enc.name + " (+" + fmtNum(c) + " ₡, +" + fmtNum(r) + " ◆).", "good");
      }
    } else if (report.result === "loss") {
      state.stats.battlesLost++;
      addLog("💥 Niederlage gegen " + enc.name + "! " +
        (losses.total > 0 ? losses.total + " Schiffe verloren." : "Die Crew konnte sich knapp zurückziehen."), "warn");
    } else {
      addLog("🤝 Unentschieden gegen " + enc.name + ".", "");
    }
    if (losses.total > 0) state.stats.shipsLost += losses.total;

    lastBattle = { enc: enc, report: report, rewards: rewards, losses: losses };
    checkAchievements(); bump();
    return lastBattle;
  }

  function flee(encUid) {
    const idx = state.encounters.findIndex(function (e) { return e.uid === encUid; });
    if (idx < 0) return false;
    const enc = state.encounters[idx];
    if (enc.kind === "boss") { toastMsg("Vor dem Boss gibt es keine Flucht!", "warn"); return false; }
    state.encounters.splice(idx, 1);
    addLog("🏳️ Vor " + enc.name + " ausgewichen.", "");
    bump();
    return true;
  }

  /* ------------------------------------------------------------------
     Klick, Log, Achievements
     ------------------------------------------------------------------ */

  function manualClick() {
    const p = clickPower();
    state.credits += p;
    state.stats.totalCredits += p;
    bump();
    return p;
  }

  function addLog(text, type) {
    state.log.unshift({ t: nowMs(), text: text, type: type || "" });
    if (state.log.length > 40) state.log.length = 40;
  }

  function recalcBonus() {
    let n = 0;
    for (const a of DATA.achievements) if (state.achievements[a.id]) n++;
    state.bonus.credits = n * 0.02;
    state.bonus.research = n * 0.02;
  }

  function checkAchievements() {
    for (const a of DATA.achievements) {
      if (state.achievements[a.id]) continue;
      let ok = false;
      try { ok = !!a.check(state); } catch (e) { ok = false; }
      if (ok) {
        state.achievements[a.id] = nowMs();
        addLog("🏆 Erfolg: " + a.name + " (+2 % Credit- & Forschungseinkommen)", "good");
        toastMsg("🏆 Erfolg: " + a.name, "success");
        recalcBonus();
      }
    }
  }

  /* ------------------------------------------------------------------
     Spiel-Schleife & Speichern
     ------------------------------------------------------------------ */

  function tick() {
    if (!state) return;
    const t = nowMs();
    let dt = (t - lastTick) / 1000;
    lastTick = t;
    if (dt <= 0) return;
    if (dt > 60) dt = 60; // Sicherheitsdeckel (z. B. nach langem Ruhezustand)

    state.stats.playtime += dt;
    const cGain = cps() * dt;
    const rGain = rps() * dt;
    if (cGain > 0) { state.credits += cGain; state.stats.totalCredits += cGain; }
    if (rGain > 0) { state.research += rGain; state.stats.totalResearch += rGain; }

    // abgeschlossene Expeditionen abarbeiten
    for (let i = state.expeditions.length - 1; i >= 0; i--) {
      if (state.expeditions[i].end <= t) {
        const exp = state.expeditions.splice(i, 1)[0];
        resolveExpedition(exp);
      }
    }

    // Auto-Speichern alle 10 Sekunden
    if (t - lastAutosave > 10000) {
      lastAutosave = t;
      SaveSys.save(state);
    }
  }

  function init() {
    devMode = typeof location !== "undefined" && location.hash.toLowerCase().indexOf("dev") >= 0;
    const saved = SaveSys.load();
    let fresh = false;
    let offlineInfo = null;

    if (saved) {
      state = mergeState(createState(), saved);
    } else {
      state = createState();
      fresh = true;
      if (devMode) {
        state.credits += 5e6;
        state.research += 25000;
        addLog("🛠️ DEV-Modus aktiv: Testguthaben gutgeschrieben.", "warn");
      }
    }
    recalcBonus();

    // Offline-Fortschritt: 60 % Effizienz, max. 12 Stunden
    if (!fresh) {
      const elapsedSec = Math.min(
        Math.max(0, (nowMs() - (state.settings.lastSave || nowMs())) / 1000),
        12 * 3600
      );
      if (elapsedSec > 60) {
        const cGain = cps() * elapsedSec * 0.6;
        const rGain = rps() * elapsedSec * 0.6;
        state.credits += cGain; state.research += rGain;
        state.stats.totalCredits += cGain; state.stats.totalResearch += rGain;
        offlineInfo = { seconds: elapsedSec, credits: cGain, research: rGain };
      }
    }

    // Im DEV-Modus sofort einen Gegner zum Testen einspawnen
    if (devMode && state.encounters.length === 0) {
      spawnEncounter(0, "normal");
    }

    lastTick = nowMs();
    lastAutosave = nowMs();
    bump();
    return { fresh: fresh, offlineInfo: offlineInfo };
  }

  function start() {
    if (loopTimer) return;
    lastTick = nowMs();
    loopTimer = setInterval(tick, 250);
    window.addEventListener("pagehide", function () { SaveSys.save(state); });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") SaveSys.save(state);
    });
  }

  function saveNow() { SaveSys.save(state); }

  function setBuyAmount(v) { state.settings.buyAmount = v; bump(); }

  function setTab(t) { state.settings.tab = t; bump(); }

  function resetSave() {
    SaveSys.wipe();
    state = createState();
    recalcBonus();
    addLog("🗑️ Spielstand gelöscht. Ein neues Kommando beginnt!", "warn");
    bump();
  }

  function importSave(obj) {
    if (!isPlainObject(obj)) return false;
    state = mergeState(createState(), obj);
    recalcBonus();
    addLog("📥 Spielstand importiert.", "good");
    SaveSys.save(state);
    bump();
    return true;
  }

  /* ------------------------------------------------------------------
     Öffentliche API
     ------------------------------------------------------------------ */

  return {
    init: init,
    start: start,
    tick: tick,
    get version() { return version; },
    get state() { return state; },
    get lastBattle() { return lastBattle; },
    get devMode() { return devMode; },
    mults: mults,
    cps: cps,
    rps: rps,
    fleetAtk: fleetAtk,
    fleetHp: fleetHp,
    totalShips: totalShips,
    clickPower: clickPower,
    purchaseInfo: purchaseInfo,
    buyBuilding: buyBuilding,
    buyShip: buyShip,
    buyTech: buyTech,
    canUnlockSector: canUnlockSector,
    unlockSector: unlockSector,
    expDuration: expDuration,
    startExpedition: startExpedition,
    abortExpedition: abortExpedition,
    attack: attack,
    flee: flee,
    manualClick: manualClick,
    saveNow: saveNow,
    setBuyAmount: setBuyAmount,
    setTab: setTab,
    resetSave: resetSave,
    importSave: importSave,
    addLog: addLog,
    checkAchievements: checkAchievements,
  };
})();