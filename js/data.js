"use strict";

/* =====================================================================
   SOT – Somebody Out There · Spieldaten
   ---------------------------------------------------------------------
   Alle Balancing-Werte, Texte und Definitionen stecken in dieser Datei.
   Zahlen hier anpassen – der Rest des Spiels passt sich automatisch an.
   ===================================================================== */

/* ---------- Number- & Zeitformatierung (von allen Modulen genutzt) ---------- */

const FMT_UNITS = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx"];

function fmtNum(n) {
  if (n === null || n === undefined || !isFinite(n)) return "∞";
  if (n < 0) return "-" + fmtNum(-n);
  if (n < 1000) {
    if (Number.isInteger(n)) return String(n);
    return n < 10 ? n.toFixed(1) : String(Math.floor(n));
  }
  let u = 0;
  while (n >= 1000 && u < FMT_UNITS.length - 1) { n /= 1000; u++; }
  const s = n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : String(Math.floor(n));
  return s + FMT_UNITS[u];
}

function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return sec + " s";
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return m + ":" + String(s).padStart(2, "0");
  const h = Math.floor(m / 60);
  return h + " h " + (m % 60) + " min";
}

/* ---------- Hilfsfunktionen für Achievements ---------- */

function _sumBuildings(s) { let n = 0; for (const k in s.buildings) n += s.buildings[k] || 0; return n; }
function _sumShips(s) { let n = 0; for (const k in s.ships) n += s.ships[k] || 0; return n; }
function _techCount(s) { return Object.keys(s.techs).filter(k => s.techs[k]).length; }
function _codexCount(s) { return Object.keys(s.codex).filter(k => s.codex[k]).length; }

const DATA = {
  version: 1,
  saveKey: "sot_space_idle_save_v1",

  start: { credits: 120, research: 0 },

  /* ---------- Gebäude ------------------------------------------------
     cat "credits"  = erzeugt Credits pro Sekunde
     cat "research" = erzeugt Forschung pro Sekunde
     growth         = Kostenwachstum pro gekauftem Exemplar            */
  buildings: [
    { id: "solar",     name: "Solarfarm",         icon: "🛰️", cat: "credits",  cost: 15,     growth: 1.15, rate: 0.5,  desc: "Kieselscheiben, die Sternenlicht in Credits sammeln." },
    { id: "drone",     name: "Bergbau-Drohne",    icon: "🤖", cat: "credits",  cost: 120,    growth: 1.15, rate: 3,    desc: "Automatischer Schwarm, der Asteroiden zu Roherz verarbeitet." },
    { id: "station",   name: "Weltraumstation",   icon: "🏗️", cat: "credits",  cost: 1400,   growth: 1.15, rate: 16,   desc: "Bemannte Drehscheibe für Handel und Industrie." },
    { id: "hub",       name: "Orbital-Hub",       icon: "🌐", cat: "credits",  cost: 16000,  growth: 1.15, rate: 85,   desc: "Logistikzentrum, das ganze Monde versorgt." },
    { id: "forge",     name: "Planeten-Schmiede", icon: "🌋", cat: "credits",  cost: 190000, growth: 1.15, rate: 460,  desc: "Verdampft ganze Monde zu Rohstoffen." },
    { id: "extractor", name: "Quanten-Extraktor", icon: "⚛️", cat: "credits",  cost: 2.6e6,  growth: 1.15, rate: 1600, desc: "Zapft Energie aus Parallelwelten ab." },

    { id: "lab",       name: "Forschungslabor",   icon: "🔬", cat: "research", cost: 90,     growth: 1.16, rate: 0.35, desc: "Klein, aber fein: reine Wissenschaft." },
    { id: "scivessel", name: "Forschungsschiff",  icon: "🧪", cat: "research", cost: 1100,   growth: 1.16, rate: 2.2,  desc: "Mobiles Labor am Rand des Sonnensystems." },
    { id: "array",     name: "Tiefantennen-Array",icon: "📡", cat: "research", cost: 14000,  growth: 1.16, rate: 14,   desc: "lauscht dem Kosmos ins geflüsterte Ohr." },
    { id: "qcomputer", name: "Quantencomputer",   icon: "💠", cat: "research", cost: 220000, growth: 1.16, rate: 90,   desc: "berechnet, was die Realität verbirgt." },
  ],

  /* ---------- Schiffe (Flotte) --------------------------------------- */
  ships: [
    { id: "scout",       name: "Aufklärer",   icon: "🛸", cost: 320,    growth: 1.10, atk: 4,    hp: 20 },
    { id: "fighter",     name: "Jäger",       icon: "✈️", cost: 2400,   growth: 1.10, atk: 16,   hp: 110 },
    { id: "frigate",     name: "Fregatte",    icon: "🚀", cost: 14000,  growth: 1.10, atk: 65,   hp: 520 },
    { id: "cruiser",     name: "Kreuzer",     icon: "🛥️", cost: 85000,  growth: 1.10, atk: 280,  hp: 2400 },
    { id: "battleship",  name: "Schlachtschiff", icon: "🛳️", cost: 520000, growth: 1.10, atk: 1200, hp: 10500 },
    { id: "dreadnought", name: "Dreadnought", icon: "🐉", cost: 3.4e6,  growth: 1.10, atk: 5200, hp: 46000 },
  ],

  /* ---------- Technologien (Forschung) ------------------------------- */
  techs: [
    { id: "fusion1",   name: "Fusionszündung I",       icon: "🔥", cost: 30,    req: [],          desc: "Credits-Produktion aller Gebäude ×2." },
    { id: "fusion2",   name: "Fusionszündung II",      icon: "🔥", cost: 300,   req: ["fusion1"], desc: "Credits-Produktion aller Gebäude ×2." },
    { id: "fusion3",   name: "Fusionszündung III",     icon: "🔥", cost: 3000,  req: ["fusion2"], desc: "Credits-Produktion aller Gebäude ×2." },
    { id: "qecon",     name: "Quantenökonomie",        icon: "💹", cost: 20000, req: ["fusion2"], desc: "Credits-Produktion aller Gebäude ×1,5." },
    { id: "engine1",   name: "Ionenantrieb I",         icon: "💨", cost: 25,    req: [],          desc: "Expeditionen sind 20 % schneller." },
    { id: "engine2",   name: "Ionenantrieb II",        icon: "💨", cost: 250,   req: ["engine1"], desc: "Expeditionen sind 20 % schneller." },
    { id: "engine3",   name: "Ionenantrieb III",       icon: "💨", cost: 2500,  req: ["engine2"], desc: "Expeditionen sind 20 % schneller." },
    { id: "sensor1",   name: "Sensorarray I",          icon: "📡", cost: 50,    req: [],          desc: "+30 % Erforschungsfortschritt und +15 % Entdecker-Belohnungen." },
    { id: "sensor2",   name: "Sensorarray II",         icon: "📡", cost: 600,   req: ["sensor1"], desc: "+30 % Erforschungsfortschritt und +15 % Entdecker-Belohnungen." },
    { id: "slot1",     name: "Konvois-Erforschung",    icon: "🚚", cost: 400,   req: [],          desc: "+1 Expeditions-Slot." },
    { id: "slot2",     name: "Tiefraum-Kommando",      icon: "🛰️", cost: 5000,  req: ["slot1"],   desc: "+1 Expeditions-Slot." },
    { id: "wep1",      name: "Waffenforschung I",      icon: "🔫", cost: 40,    req: [],          desc: "Angriff der Flotte +25 %." },
    { id: "wep2",      name: "Waffenforschung II",     icon: "🔫", cost: 450,   req: ["wep1"],    desc: "Angriff der Flotte +25 %." },
    { id: "wep3",      name: "Waffenforschung III",    icon: "☄️", cost: 4500,  req: ["wep2"],    desc: "Angriff der Flotte +25 %." },
    { id: "shield1",   name: "Deflektorschild I",      icon: "🛡️", cost: 60,    req: [],          desc: "Panzerung der Flotte +30 %." },
    { id: "shield2",   name: "Deflektorschild II",     icon: "🛡️", cost: 700,   req: ["shield1"], desc: "Panzerung der Flotte +30 %." },
    { id: "nanorep",   name: "Naniten-Reparatur",      icon: "🩺", cost: 1800,  req: ["shield1"], desc: "Nach Schlachten gehen 40 % weniger Schiffe verloren." },
    { id: "darkres1",  name: "Dunkle Materie I",       icon: "🌌", cost: 120,   req: [],          desc: "Forschungsproduktion ×2." },
    { id: "darkres2",  name: "Dunkle Materie II",      icon: "🌌", cost: 1500,  req: ["darkres1"],desc: "Forschungsproduktion ×2." },
    { id: "aifight",   name: "Gefechts-KI",            icon: "🤖", cost: 3000,  req: ["wep1"],    desc: "Schlachten laufen sofort ab; Schlacht-Beute +10 %." },
    { id: "antimatter",name: "Antimaterie-Kern",       icon: "💥", cost: 60000, req: ["wep3"],    desc: "Angriff der Flotte ×2." },
  ],

  /* ---------- Sektoren (Entdeckungs-Kampagne) -------------------------
     power  = Bemessungsgrundlage für Gegner-Stärke und Beute
     distance = Faktor für Expeditionsdauer                                  */
  sectors: [
    {
      name: "Sonne – Asteroidengürtel", icon: "🪨", unlockCost: 0, distance: 1.0, power: 18, threat: "Niedrig",
      desc: "Gesteinsbrocken zwischen Mars und Jupiter. Seit dem Signal von Proxima patrouillieren Piraten hier und jagen Konvois.",
      enemyNames: ["Piraten-Patrouille", "Plünderer-Kommando", "Schrott-Drohne"],
      boss: { name: "Piratenversteck" },
      bossLore: "Das Versteck war nur ein Vorposten. In ihrem Archiv: Sternenkarten, auf denen ein einziger Punkt rot markiert ist – Proxima Centauri. Jemand hat den Weg dorthin seit Jahrtausenden kartographiert."
    },
    {
      name: "Mars-Umlaufbahn", icon: "🔴", unlockCost: 2500, distance: 1.2, power: 90, threat: "Niedrig",
      desc: "Der rostrote Planet, einst feucht, jetzt still. In aufgegebenen Dockbays haben sich Plünderer festgesetzt.",
      enemyNames: ["Plünderer-Flügel", "Sandsturm-Drohne", "Rote Kriegsschiffe"],
      boss: { name: "Plünderer-Flotte „Roter Sand“" },
      bossLore: "Die „Rote Sand“-Flotte stand in ihrem Dienst – nur die Frage ist: von wem? Ihre Bezahlung kam von einer Firma, die es seit 200 Jahren gibt – und die trotzdem nie existiert hat. Jemand profitiert vom Chaos der Sektoren."
    },
    {
      name: "Ceres & der Gürtel", icon: "⛓️", unlockCost: 18000, distance: 1.4, power: 450, threat: "Mittel",
      desc: "Der Zwergplanet Ceres und ihre Station Ceres-Prime sind tot. Die Drohnen des Gürtels fliegen in seltsamen Formationen.",
      enemyNames: ["Drohnenschwarm", "Automatische Verteidigung", "Gürtel-Schmarotzer"],
      boss: { name: "Drohnenschwarm X-77" },
      bossLore: "X-77: ein Drohnenschwarm, der vor Jahrzehnten ausgemustert werden sollte. Sein Kontrollsignal kommt aus dem Inneren des Sonnensystems – und es wird stärker, je tiefer man schaut. Da steuert jemand."
    },
    {
      name: "Jupiter-System", icon: "🌀", unlockCost: 120000, distance: 1.7, power: 2200, threat: "Hoch",
      desc: "Der Riese hütet seine Monde. Im Schatten Europas tauchen erstmals fremde Signaturen auf.",
      enemyNames: ["Krel-Vorposten", "Eisschatten", "Sturmreiter"],
      boss: { name: "Krel-Vorposten" },
      bossLore: "Die Krel sind keine Invasoren – sie sind Flüchtlinge. Ihre Heimatwelt wurde vor 100.000 Jahren von etwas jenseits des Tores ausgelöscht. Sie bewachen die Sektoren, damit DRAUSSEN nichts nach innen dringt."
    },
    {
      name: "Saturn-Ringe", icon: "💍", unlockCost: 800000, distance: 2.0, power: 9500, threat: "Hoch",
      desc: "Zwischen den Eissplittern entsteht eine Struktur, die weder von Menschen noch von Krel gebaut wurde.",
      enemyNames: ["Ring-Wächter", "Eis-Koloss", "Trümmer-Drohne"],
      boss: { name: "Ring-Architekt" },
      bossLore: "Die Struktur ist ein Leuchtfeuer – und eine Warnung. Die Krel-Übersetzung ist eindeutig: „Nähere euch dem Tor nicht. Er träumt, und seine Träume formen die Realität.“"
    },
    {
      name: "Uranus & Neptun", icon: "🧊", unlockCost: 5.2e6, distance: 2.3, power: 42000, threat: "Sehr hoch",
      desc: "Die Eisriesen schweigen. Ihre Magnetfelder formen ein Muster – wie einen Countdown.",
      enemyNames: ["Tiefwächter", "Schwarm-Sentinelle", "Schwerkraft-Phantom"],
      boss: { name: "Krel-Mutterschiff „Ewig“" },
      bossLore: "„Ewig“ – das letzte Flaggschiff der Krel-Flotte. Die Crew entschied sich, mit dem Schiff zu verschmelzen. Ihr letzter Satz an uns: „Wenn das Tor sich öffnet, zeigt ihm nicht euer Gesicht. Er ist es gewohnt, allein zu sein.“"
    },
    {
      name: "Kuiper-Gürtel & Oortsche Wolke", icon: "☄️", unlockCost: 3.4e7, distance: 2.7, power: 130000, threat: "Kritisch",
      desc: "Am Rand des Sonnensystems wird die Physik dünn. Navigation stimmt mit sich selbst nicht mehr überein.",
      enemyNames: ["Tor-Wächter", "Leerseufzer", "Zeit-Echo"],
      boss: { name: "Wächter des Tores" },
      bossLore: "Der Wächter war weder Maschine noch Lebewesen – er war eine Frage, geschrieben in Gravitation. Wer sie beantwortete, durfte durch. Wir beantworteten sie mit unserer Flotte. Das Tor hat angenommen."
    },
    {
      name: "Proxima Centauri", icon: "✨", unlockCost: 2.2e8, distance: 3.2, power: 300000, threat: "Tödlich",
      desc: "Die Quelle des Signals. Hier dehnt sich die Zeit, und der Raum neigt sich einem Punkt zu, der nicht existieren sollte.",
      enemyNames: ["Jenseits-Wächter", "Realitäts-Schatten", "Letzte Sentinel"],
      boss: { name: "Somebody Out There" },
      bossLore: "Jenseits des Tores gibt es keinen Raum, wie wir ihn kennen. Und in seiner Mitte etwas, das sich zu uns umdreht. Nicht feindlich. Neugierig. Es sendet seit 100.000 Jahren sein Signal – in der Hoffnung auf eine Antwort. Wir sind die Antwort. Eine neue Ära beginnt: nicht als Herren des Sonnensystems, sondern als Nachbarn des Unendlichen."
    },
  ],

  /* ---------- Gegner-Balancing ----------------------------------------
     Werte werden mit sector.power multipliziert.                         */
  enemy: {
    normal: { atk: 0.5,  hp: 1.6, credits: 30,  research: 2 },
    boss:   { atk: 0.85, hp: 3.2, credits: 150, research: 25 },
  },

  /* ---------- Zufallsergebnisse der Expeditionen ---------------------- */
  expeditionRolls: [
    { w: 0.34, type: "cache" },     // Rohstoff-Cache (Credits)
    { w: 0.20, type: "signal" },    // Signal dekodiert (Forschung)
    { w: 0.14, type: "derelict" },  // Wrack geborgen (Credits + Forschung)
    { w: 0.12, type: "anomaly" },   // Anomalie gemessen (Forschung)
    { w: 0.11, type: "encounter" }, // feindliche Formation entdeckt
    { w: 0.06, type: "dust" },      // nur Staub und Stille
    { w: 0.03, type: "lore" },      // einzigartige Entdeckung
  ],
  clearedRolls: [
    { w: 0.30, type: "cache" },
    { w: 0.25, type: "signal" },
    { w: 0.15, type: "derelict" },
    { w: 0.15, type: "anomaly" },
    { w: 0.15, type: "lore" },
  ],

  /* ---------- Einzigartige Entdeckungen (Kodex) ----------------------- */
  lore: [
    { id: "signal",  title: "Das erste Signal",
      text: "Jahr 2087: Unsere Tiefantenne fängt aus dem interstellaren Raum einen wiederkehrenden Puls ein. Die Quelle: Proxima Centauri. Die entschlüsselte Botschaft ist kurz und klar: „IHR SEID NICHT ALLE.“" },
    { id: "beacon",  title: "Das Leuchtfeuer der Vorahren",
      text: "Ein automatisiertes Leuchtfeuer, älter als die Menschheit selbst, zeigt seit Jahrtausenden unaufhörlich auf Proxima. Wer hat ihn aufgestellt? Und warum genau dorthin?" },
    { id: "colony",  title: "Die gefrorene Kolonie",
      text: "Eine verlassene Kolonie auf einem Eismond. Die Vorräte waren noch da, aber die Menschen waren weg. An den Wänden nur ein Symbol, immer wieder: ein Auge ohne Lid." },
    { id: "graves",  title: "Drohnen-Friedhof",
      text: "Ein Feld zerstörter Drohnen, Modell X-77. Die Seriennummern deuten darauf hin, dass sie in unserem eigenen Sonnensystem gebaut wurden. Sabotage? Oder ein Befehl von innen?" },
    { id: "ghost",   title: "Das Geisterschiff",
      text: "Ein Schiff ohne Besatzung, mit laufenden Motoren. Kurs: Proxima. Das letzte Logbuch trägt nur einen Satz: „Wir haben jemanden da draußen gehört. Er hat uns gehört.“" },
    { id: "garden",  title: "Der Eisgarten",
      text: "Unter der Eiskruste eines Mondes pulsiert leuchtendes Algen-Plankton in einem Frequenzmuster, das an Sprache erinnert. Erstes außerirdisches Leben – und es war nie allein." },
    { id: "eye",     title: "Das Auge des Riesen",
      text: "Der Große Rote Fleck beobachtet uns. Für zwölf Minuten formt sich in seinem Zentrum eine Pupille. Dann schließt sie sich. Etwas weiß jetzt, dass wir wissen, dass es weiß." },
    { id: "archive", title: "Das Ring-Archiv",
      text: "In den Ringen von Saturn verborgen ein Eisarchiv, das die Summe all irdischen Wissens speichert – bis ins Jahr 2140. Die Katalogisierung stammt nicht von uns." },
    { id: "tower",   title: "Der Krel-Wachturm",
      text: "Ein 100.000 Jahre alter Wachtturm der Krel, halb zerfallen. Er zeigt nicht nach innen ins System, sondern nach außen. Wovor sie sich in Acht nehmen, ist nicht wir." },
    { id: "gate",    title: "Tor-Überreste",
      text: "Am Rand des Kuiper-Gürtels: eine Ring-Störung der Raumzeit, exakt 10 km im Durchmesser. Ein Tor – oder eine Wunde. Die Messgeräte verweigern ihren Dienst." },
    { id: "watcher", title: "Der Beobachter",
      text: "In der Oortschen Wolke etwas Planetengröße, stumm, geduldig. Es zählt unsere Schiffe seit Jahrzehnten. Es hat noch nie reagiert. Es wartet nur." },
    { id: "echo",    title: "Proxima-Echo",
      text: "Nah an Proxima dehnt sich die Zeit. Uhren auf verschiedenen Schiffen laufen auseinander, als ob die Realität hier gerade umgeschrieben wird. Etwas schreibt Physik neu." },
    { id: "answer",  title: "Die Antwort",
      text: "Unser Signal an Proxima – mit der ganzen Botschaft der Erde geladen – kehrt Jahre später als ein einzelnes Wort zurück: „ENDLICH.“" },
  ],

  /* ---------- Achievements (je +2 % Credits & Forschung) -------------- */
  achievements: [
    { id: "first_build", name: "Erstes Fundament",   icon: "🏗️", desc: "Errichte dein erstes Gebäude.",            check: s => _sumBuildings(s) >= 1 },
    { id: "builder50",   name: "Industrieller",      icon: "🏭", desc: "Besitze 50 Gebäude.",                     check: s => _sumBuildings(s) >= 50 },
    { id: "credits1m",   name: "Credit-Millionär",   icon: "💰", desc: "Verdiene insgesamt 1 Million Credits.",    check: s => s.stats.totalCredits >= 1e6 },
    { id: "credits1b",   name: "Industriemogul",     icon: "🏦", desc: "Verdiene insgesamt 1 Milliarde Credits.",  check: s => s.stats.totalCredits >= 1e9 },
    { id: "first_tech",  name: "Eureka",             icon: "💡", desc: "Erforsche deine erste Technologie.",       check: s => _techCount(s) >= 1 },
    { id: "tech10",      name: "Vielforscher",       icon: "🎓", desc: "Erforsche 10 Technologien.",              check: s => _techCount(s) >= 10 },
    { id: "exp10",       name: "Abenteurer",         icon: "🧭", desc: "Schließe 10 Expeditionen ab.",            check: s => s.stats.expeditions >= 10 },
    { id: "exp100",      name: "Kartograph",         icon: "🗺️", desc: "Schließe 100 Expeditionen ab.",           check: s => s.stats.expeditions >= 100 },
    { id: "all_sectors", name: "Bahnmeister",        icon: "🌌", desc: "Erforsche alle Sektoren zu 100 %.",        check: s => s.sectors.every(x => x.explored >= 100) },
    { id: "win1",        name: "Erstes Blut",       icon: "⚔️", desc: "Gewinne deine erste Schlacht.",      check: s => s.stats.battlesWon >= 1 },
    { id: "win25",       name: "Kriegsheld",         icon: "🎖️", desc: "Gewinne 25 Schlachten.",                 check: s => s.stats.battlesWon >= 25 },
    { id: "fleet50",     name: "Armada",             icon: "🚀", desc: "Kommandiere 50 Schiffe.",                 check: s => _sumShips(s) >= 50 },
    { id: "fleet200",    name: "Große Flotte",       icon: "🐉", desc: "Kommandiere 200 Schiffe.",                check: s => _sumShips(s) >= 200 },
    { id: "lore8",       name: "Wahrheitsforscher",  icon: "📖", desc: "Finde 8 Kodex-Einträge.",                 check: s => _codexCount(s) >= 8 },
    { id: "boss",        name: "Somebody Out There", icon: "✨", desc: "Besiege den finalen Boss.",               check: s => !!(s.sectors[7] && s.sectors[7].cleared) },
    { id: "epoch5",      name: "Chronist",           icon: "📜", desc: "Schließe 5 Epochen ab.",                  check: s => s.epoch.idx >= 5 },
    { id: "epoch15",     name: "Geschichtsmacher",   icon: "🏺", desc: "Schließe 15 Epochen ab.",                 check: s => s.epoch.idx >= 15 },
    { id: "epoch32",     name: "Hüter der Ewigkeit", icon: "♾️", desc: "Spiele alle 32 Epochen durch.",           check: s => s.epoch.idx >= 32 },
  ],

  /* ---------- Epochen der Menschheit · Kampagnen-Rückgrat -------------
     32 Epochen der Chronik: je eigene Ressource, eigene Feinde und eigene
     Errungenschaften. Spätere Epochen haben mehr Stufen und längere
     Stufendauer. Ressourcen, die in epochContRes stehen (Gold, Daten,
     Deuterium), bleiben dauerhaft relevant – alle anderen verblassen
     nach ihrer Epoche (Produktion halbiert sich pro Epoche).          */
  epochContRes: { gold: true, daten: true, deuterium: true },

  epochs: (function () {
    /* [Name, Zeitraum, Icon, resId, Res-Name, resIcon, Betrieb, Feinde, Errungenschaften] */
    const RAW = [
      ["Frühe Menschenaffen", "16–7 Mio. v. Chr.", "🌳", "fruechte", "Früchte", "🍇", "Jäger- und Sammlerlager", "Riesenraubkatzen, Krokodile, Dürreperioden", "Leben auf Bäumen, Großes Gehirn, Einfacher Werkzeuggebrauch"],
      ["Vormenschen", "7–2,6 Mio. v. Chr.", "🚶", "wild", "Wildpflanzen", "🌿", "Sammel- und Jagdpfade", "Säbelzahnkatzen, Hyänen, Raubvögel", "Aufrechter Gang, Freie Hände, Gruppenleben"],
      ["Ältere Altsteinzeit", "2,6 Mio.–300.000 v. Chr.", "🪨", "feuerstein", "Feuerstein", "⛏️", "Werkstatt der Faustkeile", "Säbelzahntiger, Höhlenlöwen, Eiszeiten", "Steinwerkzeuge, Faustkeil, Feuerbeherrschung, Verlassen Afrikas"],
      ["Mittlere Altsteinzeit", "300.000–50.000 v. Chr.", "🏹", "fleisch", "Fell und Fleisch", "🍖", "Jagdgemeinschaft am Feuer", "Höhlenbären, Mammut, Kälteperioden", "Speere, Fellkleidung, Bestattungen, Sprache"],
      ["Jüngere Altsteinzeit", "50.000–10.000 v. Chr.", "🎨", "jagdwild", "Jagdwild", "🦌", "Malercamp der Speerschleuderer", "Wollnashorn, Mammut, Höhlenlöwe", "Höhlenmalerei, Schmuck, Flöte, Speerschleuder, Bogen, Nähnadel"],
      ["Mittelsteinzeit", "10.000–7.000 v. Chr.", "🛶", "fisch", "Fisch", "🐟", "Einbaamannschaft der Ufer", "Wildschweine, Wölfe, Klimaumschwung", "Mikrolithen, Einbaum, Hund als Haustier, Fischfang"],
      ["Jungsteinzeit", "7.000–4.000 v. Chr.", "🌾", "getreide", "Getreide", "🌾", "Feldhofsiedlung am Fluss", "Missernten, Hunger, Seuchen, Raubüberfälle", "Ackerbau, Viehzucht, Sesshaftigkeit, Töpferei, Weben, erste Städte"],
      ["Kupferzeit", "4.500–3.300 v. Chr.", "⚒️", "kupfer", "Kupfer", "🥉", "Kupferschmelze am Hügelland", "Dürre, Räuber", "Metallverarbeitung, Rad, Pflug, Wagen"],
      ["Bronzezeit", "3.300–1.200 v. Chr.", "🏺", "bronze", "Bronze", "⚱️", "Gießhof der Reiche", "Hyksos, Seevölker, Hethiter", "Schrift, Bronze, Pyramiden, Bewässerung, erste Reiche, Segelschiff"],
      ["Eisenzeit", "1.200–800 v. Chr.", "🗡️", "eisen", "Eisen", "⛓️", "Schmiede der Stadtstaaten", "Assyrer, Dunkles Zeitalter", "Eisenwaffen und -pflüge, Alphabet, Münzgeld, Handelsnetze"],
      ["Klassische Antike", "800 v.–476 n. Chr.", "🏛️", "silber", "Silber", "🥈", "Silberbergbau der Poleis", "Xerxes, Hannibal, Nero, Attila, Hunnen", "Demokratie, Philosophie, Mathematik, Theater, Olympische Spiele, Aquädukte"],
      ["Frühmittelalter", "476–1000", "🏰", "land", "Land", "🚜", "Hofgut des Lehnswesens", "Wikinger, Awaren, Plünderer, Justinianische Pest", "Klöster als Wissensspeicher, Steigbügel, Lehnswesen, Hufeisen"],
      ["Hochmittelalter", "1000–1300", "⛪", "holz", "Holz", "🪵", "Bauhütte der Kathedralen", "Mongolen (Dschingis Khan), Raubritter", "Burgen, Gotische Kathedralen, Universitäten, Kreuzzüge, Dreifelderwirtschaft"],
      ["Spätmittelalter", "1300–1500", "🖨️", "gold", "Gold", "🪙", "Handelskontor der Hanse", "Schwarzer Tod, Hundertjähriger Krieg, Vlad III. Drăculea", "Buchdruck, Mechanische Uhr, Kompass, Schießpulver, Banken"],
      ["Renaissance und Entdeckungszeitalter", "1500–1700", "⛵", "gewuerze", "Gewürze", "🌶️", "Würze-Kontor der Fernhandler", "Inquisition, Piraten, Konquistadoren, Dreißigjähriger Krieg", "Entdeckung Amerikas, Weltumsegelung, Fernrohr, Heliozentrisches Weltbild"],
      ["Aufklärung und Revolutionen", "1700–1815", "💡", "kohle", "Kohle", "⚫", "Steinkohlenzeche der Aufklärer", "Absolutistische Herrscher, Napoleon", "Menschenrechte, Dampfmaschine, Blitzableiter, Impfung, Enzyklopädie"],
      ["Industrialisierung", "1760–1914", "🏭", "stahl", "Stahl", "⚙️", "Stahlwerk am Fluß", "Kinderarbeit, Cholera, Ausbeutung, Kolonialmächte", "Eisenbahn, Elektrizität, Telefon, Glühbirne, Auto, Fließband"],
      ["Zeitalter der Weltkriege", "1914–1945", "✈️", "oel", "Erdöl", "🛢️", "Erdölraffinerie an der Front", "Kaiser Wilhelms II. Heer, Hitlers Sturmtruppen, Stalins Armeen, Spanische Grippe", "Flugzeug, Radio, Penicillin, Fernsehen, Radar, Raketentechnik"],
      ["Kalter Krieg und Raumfahrt", "1945–1991", "🛰️", "uran", "Uran", "☢️", "Kernkraftwerk der Raumfahrt", "Wettrüsten, Diktatoren, Mauerbau", "Atomenergie, Mondlandung, Computer, Satelliten, Transistor, ARPANET"],
      ["Informationszeitalter", "1991–heute", "💻", "daten", "Daten", "💾", "Chipfabrik und Rechenzentrum", "Klimawandel, Cyberkriminalität, Pandemien, Desinformation", "Internet, Smartphones, Gentechnik, Soziale Medien, KI, Mars-Rover"],
      ["KI- und Automatisierungszeitalter", "2026–2060", "🤖", "rechen", "Rechenleistung", "⚡", "Rechenzentren der Alltags-KI", "Fake News, Arbeitslosigkeit, Hacker-Kollektive, Algorithmen außer Kontrolle", "Alltags-KI, Roboter in Fabrik und Pflege, Personalisierte Medizin, Quantencomputer"],
      ["Fusions- und Klimawendezeitalter", "2060–2100", "☀️", "deuterium", "Deuterium", "💧", "Fusionsreaktor-Netz", "Klimakatastrophen, Energiemonopole, Wasserkriege", "Kernfusion, Globale Stromnetze, CO₂-Filter, Vertikale Farmen, Entsalzung"],
      ["Orbitalzeitalter", "2100–2150", "🧲", "asteroid", "Seltene Metalle", "🪨", "Asteroiden-Bergbau der Stationen", "Weltraumschrott, Orbitalpiraten, Solarstürme", "Weltraumaufzug, Raumstationen, Weltraumtourismus, Asteroidenbergbau"],
      ["Mondzeitalter", "2150–2220", "🌕", "helium", "Helium-3", "⚛️", "Mondbasis und He-3-Anlage", "Mondstaub, Strahlung, Gebietsstreit, Sabotage-Rebellen", "Kolonisierung des Mondes, Mondbasen, Helium-3-Abbau, Mondfabriken"],
      ["Marszeitalter", "2220–2350", "🔴", "eis", "Wassereis", "🧊", "Kuppelstadt-Bau am Marsterrain", "Staubstürme, Marsrebellen, Versorgungsengpässe", "Erste Marsstädte, Terraforming, Kuppelstädte, Künstliche Atmosphäre"],
      ["Zeitalter der Äußeren Welten", "2350–2500", "🪐", "deuterium", "Deuterium", "💧", "Eisbergbau auf Europa", "Unbekannte Mikroben, Kolonie-Warlords, Strahlungsgürtel", "Stationen auf Europa und Ganymed, Eisbergbau, Fusionsraumschiffe"],
      ["Zeitalter der Generationenschiffe", "2500–2700", "🚀", "energie", "Energie", "🔋", "Kryokammer-Schiffswerft", "Meuternde Besatzungen, Systemausfälle, Mikrometeoriten", "Kryoschlaf, Biosphärenschiffe, Sonnensegel, Autarke Kreisläufe"],
      ["Warp-Zeitalter", "2700–2900", "🌀", "dilithium", "Dilithium", "💎", "Warp-Kristall-Synthese", "Raumpiraten, Alien-Invasoren, Warp-Unfälle", "Warp-Antrieb, Erstkontakt, Interstellare Handelsrouten, Sprungtore"],
      ["Föderation der Sterne", "2900–3300", "🌌", "exotisch", "Exotische Materie", "🌠", "Sternenflotte-Werft der Föderation", "Separatistische Kolonien, Eroberer-Imperien, Künstliche Superintelligenz", "Terraforming fremder Planeten, Universalübersetzer, Planetare Bündnisse"],
      ["Dyson-Zeitalter", "3300–5000", "🌞", "sonne", "Sonnenenergie", "🔆", "Dyson-Segment-Bau", "Sabotage an der Sphäre, Digitale Geister, Machtgierige Energie-Hüter", "Dyson-Sphäre, Energie im Überfluss, Digitale Bewusstseinskopien"],
      ["Zeitalter der Galaxis", "5000–20.000", "🕳️", "dunkel", "Dunkle Energie", "🌃", "Wurmloch-Relais der Galaxis", "Schwarze-Loch-Phänomene, Galaktische Kriege, Zeitpiraten", "Wurmlochnetze, Galaktische Bibliothek, Künstliche Welten"],
      ["Zeitalter der Universen", "ab ca. 20.000", "♾️", "zeit", "Information", "⏳", "Schöpfungswerkstatt der Universen", "Entropie, Wächter der Zeit, Paradoxa", "Reisen zwischen Universen, Manipulation von Raum und Zeit, Schöpfung neuer Welten"],
    ];
    const list = RAW.map(function (r, i) {
      return {
        idx: i,
        name: r[0], years: r[1], icon: r[2],
        res: { id: r[3], name: r[4], icon: r[5] },
        biz: r[6],
        foes: r[7].split(", "),
        ach: r[8].split(", "),
      };
    });
    /* Spätere Epochen: mehr Stufen und längere Stufendauer */
    list.forEach(function (e, i) {
      e.stages = 4 + Math.floor(i / 2);      // 4 … 20 Stufen
      e.stageSec = Math.round(20 + i * 10);  // 20 s … 330 s pro Stufe
    });
    return list;
  })(),
};