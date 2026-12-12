"use strict";

/* =====================================================================
   SOT – Speichersystem: LocalStorage, Export/Import, Indikatoren
   ===================================================================== */

const SaveSys = (function () {
  const KEY = DATA.saveKey;

  function save(state) {
    try {
      state.settings.lastSave = Date.now();
      localStorage.setItem(KEY, JSON.stringify(state));
      pulseIndicator();
      updateFooter();
      return true;
    } catch (err) {
      console.error("SOT: Speichern fehlgeschlagen.", err);
      return false;
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== "object") return null;
      return obj;
    } catch (err) {
      console.error("SOT: Laden fehlgeschlagen.", err);
      return null;
    }
  }

  function hasSave() {
    try { return localStorage.getItem(KEY) !== null; } catch (e) { return false; }
  }

  function wipe() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignorieren */ }
  }

  /* Spielstand als Base64-String (Unicode-sicher) exportieren */
  function exportStr(state) {
    try {
      return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    } catch (e) { return ""; }
  }

  /* Base64-String wieder in einen Spielstand-String übersetzen */
  function importStr(str) {
    try {
      const json = decodeURIComponent(escape(atob(String(str).trim())));
      const obj = JSON.parse(json);
      if (!obj || typeof obj !== "object" || typeof obj.credits !== "number") throw new Error("ungültig");
      return obj;
    } catch (e) { return null; }
  }

  function pulseIndicator() {
    const el = document.getElementById("save-indicator");
    if (!el) return;
    el.classList.add("pulse");
    clearTimeout(pulseIndicator._t);
    pulseIndicator._t = setTimeout(function () { el.classList.remove("pulse"); }, 900);
  }

  function updateFooter() {
    const el = document.getElementById("footer-status");
    if (!el) return;
    el.textContent = "Auto-Speichern aktiv · zuletzt " + new Date().toLocaleTimeString("de-DE");
  }

  return { save, load, hasSave, wipe, exportStr, importStr, pulseIndicator, updateFooter };
})();