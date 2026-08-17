# Reclaim Earth – MVP

Spielbarer Prototyp des Idle Clickers aus `Konzept_Idle_Clicker.md`. Reines HTML/CSS/JS, kein Build-Schritt nötig.

## Starten

`index.html` einfach im Browser doppelklicken/öffnen. Speicherstand liegt in `localStorage` des Browsers (Taste "💾 Speichern" oder automatisch alle 15s / beim Schließen).

## Enthalten

- Klick-Mechanik + 27 Gebäude (9 Stufen × Hauptproduzent/Spezial/Support, Konzept Abschnitt 5)
- Energiesystem mit 7 Generatoren, schmutzig vs. sauber, Energie-Drosselung bei Mangel (Konzept Abschnitt 6)
- Vereinfachter Tech-Baum mit 3 Upgrades, Forschungspunkte passiv aus Gesamt-SP abgeleitet
- Weltkarte (SVG) mit Regionen, die sich je nach Fortschritt braun → gelbgrün → grün verfärben
- Öko-Lexikon-Tab mit echten Fakten, Meilenstein-Popups beim Stufenaufstieg
- Speichern/Laden inkl. Offline-Progress (gecappt auf 8h)

## Struktur

```
index.html
css/style.css
js/data.js   – Spieldaten (Stufen, Gebäude, Generatoren, Tech, Fakten)
js/game.js   – Spiellogik (Zustand, Kosten, Energiebilanz, Save/Load)
js/ui.js     – DOM-Aufbau & Rendering
js/main.js   – Game-Loop, Einstiegspunkt
assets/      – Icons + Weltkarte (aus vorherigem Schritt)
```

## Bekannte Vereinfachungen / TODOs

- Balancing ist ein erster Wurf (siehe Konstanten oben in `data.js`), mit einer Simulation grob gegengeprüft, aber noch nicht fein abgestimmt.
- Spezial- und Support-Gebäude haben noch keine eigenen Icons (Platzhalter-Badges mit Anfangsbuchstabe, farblich nach Rolle).
- Gebäude-Upgrade-Tiers (Konzept 5a) und komplexere Sauberkeits-Mali pro Spezialgebäude sind noch nicht implementiert – Spezialgebäude produzieren im MVP vereinfacht ebenfalls SP/s statt echte Mali zu senken.
- Tech-Baum ist auf 3 einfache Upgrades reduziert statt der vollen 4 Zweige aus dem Konzept.
- Fluss-Reinigungsboot (Stufe 4) nutzt aktuell das Ocean-Cleanup-Icon als Platzhalter.
