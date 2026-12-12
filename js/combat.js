"use strict";

/* =====================================================================
   SOT – Kampfsystem: rundenbasierte Automatik-Schlachten
   ---------------------------------------------------------------------
   Combat.simulate(pAtk, pHp, eAtk, eHp, taktik, feindName)
   → { result: "win"|"loss"|"draw", rounds, lines[], damageTaken, ... }
   ===================================================================== */

const Combat = (function () {

  const TACTICS = {
    cautious:   { label: "Vorsichtig", atk: 0.8,  def: 0.5 },
    balanced:   { label: "Ausgewogen", atk: 1.0,  def: 1.0 },
    aggressive: { label: "Aggressiv",  atk: 1.35, def: 1.3 },
  };

  /* Zufallsstreuer: ±15 % um den Basiswert */
  function roll(base) { return base * (0.85 + Math.random() * 0.30); }

  function simulate(pAtk, pHp, eAtk, eHp, tacticId, enemyName) {
    const t = TACTICS[tacticId] || TACTICS.balanced;
    const name = enemyName || "Der Feind";
    const pHpMax = Math.max(1, pHp);
    const eHpMax = Math.max(1, eHp);
    let pHpCur = pHpMax;
    let eHpCur = eHpMax;
    let rounds = 0;
    let damageTaken = 0;
    const lines = [];

    while (rounds < 40 && pHpCur > 0 && eHpCur > 0) {
      rounds++;
      // Spielerangriff
      const pd = roll(pAtk * t.atk);
      eHpCur -= pd;
      lines.push("Runde " + rounds + ": Deine Flotte entlädt sich – " + fmtNum(Math.round(pd)) + " Schaden.");
      if (eHpCur <= 0) break;
      // gegnerischer Konter (Taktik-Defensiv-Faktor)
      const ed = roll(eAtk) * t.def;
      pHpCur -= ed;
      damageTaken += ed;
      lines.push("Runde " + rounds + ": " + name + " erwidert – " + fmtNum(Math.round(ed)) + " Schaden an deiner Flotte.");
    }

    let result;
    if (eHpCur <= 0 && pHpCur > 0) result = "win";
    else if (pHpCur <= 0 && eHpCur > 0) result = "loss";
    else if (pHpCur > 0 && eHpCur > 0) {
      // Zeitlimit (40 Runden) erreicht: wer relativ mehr HP hat, gewinnt
      result = (pHpCur / pHpMax) >= (eHpCur / eHpMax) ? "win" : "loss";
    } else {
      result = "draw";
    }

    return {
      result: result,
      rounds: rounds,
      lines: lines,
      playerHpLeft: Math.max(0, Math.round(pHpCur)),
      enemyHpLeft: Math.max(0, Math.round(eHpCur)),
      hpMax: pHpMax,
      enemyHpMax: eHpMax,
      damageTaken: Math.round(damageTaken),
    };
  }

  return { simulate: simulate, TACTICS: TACTICS };
})();