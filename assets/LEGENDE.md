# Visuals – Legende & Einbau-Hinweise

Flat/Minimal-Icons, 128×128 SVG, in `icons/`. Weltkarte separat in `map-weltkarte.svg`. Vorschau aller Assets: `preview.html` öffnen.

## Gebäude (Reinigungskette)

| Datei | Gebäude aus Konzept |
|---|---|
| building-01-kehrmaschine.svg | Kehrmaschine |
| building-02-recyclinghof.svg | Recyclinghof |
| building-03-muellsortieranlage.svg | Müllsortieranlage |
| building-04-fabrik-filteranlage.svg | Fabrik-Filteranlage |
| building-05-aufforstungsdrohnen.svg | Aufforstungsdrohnen |
| building-06-ocean-cleanup.svg | Ocean-Cleanup-Schiff |
| building-07-co2-absorption.svg | CO2-Absorptionsanlage |
| building-08-satelliten-muellsammler.svg | Satelliten-Müllsammler |

## Generatoren (Energiesystem, Abschnitt 6 im Konzept)

| Datei | Generator | Typ |
|---|---|---|
| generator-01-kohle.svg | Kohlegenerator | schmutzig |
| generator-02-not-atom.svg | Not-Atomgenerator | schmutzig |
| generator-03-solar.svg | Solarpanel | sauber |
| generator-04-wind.svg | Windrad | sauber |
| generator-05-wasserkraft.svg | Wasserkraft | sauber |
| generator-06-geothermie.svg | Geothermie | sauber |
| generator-07-fusionsreaktor.svg | Fusionsreaktor | sauber (Endgame) |

Idee fürs UI: schmutzige Generatoren bekommen zusätzlich einen roten Rahmen/Badge ("−SP/s"), saubere einen grünen Rahmen/Badge ("+SP Bonus"), damit der Gegensatz auch visuell sofort klar ist.

## Weltkarte (`map-weltkarte.svg`)

- Ein Globus mit 6 stilisierten Kontinent-Flächen (keine geografisch exakte Karte, bewusst vereinfacht für Klarheit im Spiel).
- Jede Region hat eine eigene `id`, direkt per JS ansprechbar:
  - `region-nordamerika`, `region-suedamerika`, `region-europa`, `region-afrika`, `region-asien`, `region-ozeanien`
- Alle Regionen starten mit Füllfarbe `#8D6E63` (schmutzig/braun).
- Für den Fortschritt einfach die `fill`-Farbe der jeweiligen Region per JS ändern, empfohlene Stufen:

| Sauberkeitsgrad | Farbe | Hex |
|---|---|---|
| 0–33 % | Schmutzig (Braun) | `#8D6E63` |
| 34–66 % | Im Fortschritt (Gelbgrün) | `#C0CA33` |
| 67–100 % | Sauber (Grün) | `#43A047` |

Beispiel (Vanilla JS):
```js
document.getElementById("region-europa").setAttribute("fill", "#43A047");
```

## Farbpalette (Referenz für weitere Assets/UI)

- Gebäude/Reinigung: Blau-/Grün-/Türkistöne (`#1976D2`, `#2E7D32`, `#00838F`, `#5E35B1` je nach Gebäude)
- Schmutzige Energie: Braun/Orange-Rot (`#5D4037`, `#E65100`)
- Saubere Energie: Gelb/Blau/Grün/Violett je Quelle (`#F9A825`, `#0288D1`, `#00695C`, `#FF5722`, `#6A1B9A`)
- Karte: Braun → Gelbgrün → Grün (siehe oben)
