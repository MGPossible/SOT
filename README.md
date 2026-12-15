# 🚀 SOT – Somebody Out There

Ein deutschsprachiges **Space-Idle-Game** für den Browser: Erkunde Sektoren,
baue deine Basis aus, erforsche Technologie und vernichte Piraten – alles
allein im Browser, ganz ohne Server, Konto oder Installation.

## Spielen

**Variante 1 – direkt lokal:**
`index.html` per Doppelklick öffnen. Das Spiel läuft komplett offline.

**Variante 2 – GitHub Pages:**
1. Repository zu GitHub pushen (Branch `main`).
2. In den Repo-Settings unter **Pages** die Quelle auf **GitHub Actions** stellen.
3. Der Workflow `.github/workflows/deploy.yml` deployed bei jedem Push auf `main` automatisch.
4. Spiel unter `https://<dein-name>.github.io/<repo-name>/` öffnen.

## Features

- **🏠 Übersicht** – Klick-Arbeit („Energie sammeln"), Statistiken, Logbuch.
- **🏭 Basis** – 10 Gebäude: Solarfarm bis Quantencomputer; Credits- und Forschungs-Produktion.
- **🧪 Forschung** – 21 Technologien mit Effekten auf Ertrag, Flotte, Expeditionen und Beute.
- **🧭 Erforschung** – 8 Sektoren (Sonne bis Proxima Centauri) per Expedition
  erschließen; bei 100 % erscheint der Sektor-Boss.
- **📜 Epochen** – 32 Epochen der Menschheit als langes Kampagnen-Rückgrat
  (von den ersten Menschenaffen bis zum Zeitalter der Universen): je eigene
  Ressource, eigene Feinde und Errungenschaften. Spätere Epochen dauern länger
  und haben mehr Stufen; alte Ressourcen verblassen, fortbestehende Ressourcen
  wie Gold, Daten oder Deuterium bleiben wichtig und bringen Lagerboni.
- **⚔️ Flotte** – 6 Schiffklassen vom Späher bis zum Dreadnought; rundenbasierte
  Raumkämpfe mit drei Taktiken und Verluste-System.
- **📖 Kodex** – Story-Logbuch (13 Einträge), Achievements (18) und Bestenliste.
- **💾 Speichern** – Auto-Speichern alle 10 s + beim Verlassen der Seite;
  Export/Import als Code; Offline-Fortschritt mit 60 % Effizienz (max. 12 h).
- **📱 Responsive** – funktioniert auf Desktop und Mobilgeräten.

## Entwicklung

- Reines HTML/CSS/JavaScript (vanilla), keine Build-Tools, keine Abhängigkeiten.
- Ladenreihenfolge in `index.html`: `js/data.js` → `js/save.js` → `js/combat.js` → `js/game.js` → `js/ui.js`.
- **Dev-Modus:** `index.html#dev` im Browser öffnen – bei frischem Spielstand
  gibt es Test-Guthaben und einen sofortigen Gegner zum Kämpfen.
- Optionaler lokaler Server für Tests: `node dev-server.js` (Port 8123).

## Technik

| Datei | Inhalt |
| --- | --- |
| `index.html` | Gerüst: Topbar, Tabs, Modal-Root, Starfield-Canvas |
| `css/style.css` | Dark-Space-Theme, Responsive-Layout |
| `js/data.js` | Spiel-Daten (Gebäude, Schiffe, Techs, Sektoren, Story), Zahl-Formatierung |
| `js/save.js` | LocalStorage, Export/Import (Base64), Indikatoren |
| `js/combat.js` | Rundenbasierte Kampfsimulation mit drei Taktiken |
| `js/game.js` | Spiel-Logik: Ökonomie, Expeditionen, Kämpfe, Achievements |
| `js/ui.js` | Rendering, Events, Modals, Toasts, Starfield |

Der Spielstand liegt unter dem Schlüssel `sot_space_idle_save_v1` im
`localStorage` des Browsers – pro Browser und Gerät getrennt.

## Lizenz

Für den privaten Gebrauch und zum Modifizieren gedacht. Story-Names und -Motive
sind frei erfunden.