/* ============================================================
   Reclaim Earth – Spieldaten
   Alle Zahlen sind Platzhalter-Balancing (siehe Konzept, Abschnitt 12
   "Offene Punkte"). Bewusst formelbasiert generiert (nicht 27x von Hand
   eingetippt), damit sich das Balancing später leicht über wenige
   Konstanten anpassen lässt.
   ============================================================ */

// ---- 1. Progressionsstufen (Konzept Abschnitt 3) ----------------------
const STAGES = [
  { id: 0, name: "Garten & Straße", focus: "Hausmüll, Plastik", milestone: "Straße müllfrei", threshold: 0, mapRegion: null },
  { id: 1, name: "Stadtviertel", focus: "Wilde Müllkippen, Feinstaub", milestone: "Erste Recyclinganlage steht", threshold: 150, mapRegion: "region-europa" },
  { id: 2, name: "Stadt", focus: "Autoabgase, Industrieabwasser", milestone: "Fabriken gefiltert", threshold: 1200, mapRegion: "region-asien" },
  { id: 3, name: "Region & Fluss", focus: "Gewässerverschmutzung, Mikroplastik", milestone: "Fluss gereinigt", threshold: 9000, mapRegion: "region-suedamerika" },
  { id: 4, name: "Land", focus: "CO2-Emissionen, Kohlekraft", milestone: "Umstieg auf Erneuerbare", threshold: 70000, mapRegion: "region-nordamerika" },
  { id: 5, name: "Kontinent", focus: "Waldbrände, Entwaldung, Smog", milestone: "Aufforstung abgeschlossen", threshold: 550000, mapRegion: "region-afrika" },
  { id: 6, name: "Ozeane", focus: "Plastikinseln, Ölverschmutzung", milestone: "Ocean-Cleanup-Flotte aktiv", threshold: 4200000, mapRegion: "region-ozeanien" },
  { id: 7, name: "Atmosphäre & Erde", focus: "Globaler CO2-Gehalt, Ozonloch", milestone: "CO2-Wert sinkt sichtbar", threshold: 32000000, mapRegion: "ocean-background" },
  { id: 8, name: "Orbit", focus: "Weltraumschrott", milestone: "Erde komplett grün", threshold: 250000000, mapRegion: null },
];

// ---- 2. Gebäude (Konzept Abschnitt 5) ----------------------------------
// Pro Stufe: Hauptproduzent (main) / Spezialgebäude (special) / Support (support)
const BUILDING_NAMES = [
  { main: "Kehrmaschine", special: "Mülleimer-Netzwerk", support: "Nachbarschafts-Sammelteam" },
  { main: "Recyclinghof", special: "Feinstaubfilter-Station", support: "Sperrmüll-Abholservice" },
  { main: "Müllsortieranlage", special: "Kläranlage", support: "Abgasfilter-Werkstatt" },
  { main: "Fluss-Reinigungsboot", special: "Mikroplastik-Filteranlage", support: "Regenwasser-Aufbereitung" },
  { main: "Fabrik-Filteranlage", special: "Kohlekraftwerk-Umrüstung", support: "Emissionshandel-Büro" },
  { main: "Aufforstungsdrohnen", special: "Smog-Turm", support: "Waldbrand-Frühwarnsystem" },
  { main: "Ocean-Cleanup-Schiff", special: "Ölsperren-Flotte", support: "Korallenriff-Regeneration" },
  { main: "CO2-Absorptionsanlage", special: "Ozonschicht-Reparaturstation", support: "Globales Klimaüberwachungsnetz" },
  { main: "Satelliten-Müllsammler", special: "Orbitale Recycling-Station", support: 'Raumstation "Neue Erde"' },
];

// Icon-Zuordnung für Hauptproduzenten (vorhandene SVGs aus assets/icons).
// Stufe 3 (Fluss) und Stufe 6 (Ozeane) teilen sich aktuell ein Boot-Icon –
// siehe Konzept Abschnitt 12 "Offene Punkte" (eigenes Icon folgt).
const MAIN_ICONS = [
  "building-01-kehrmaschine.svg",
  "building-02-recyclinghof.svg",
  "building-03-muellsortieranlage.svg",
  "building-06-ocean-cleanup.svg",
  "building-04-fabrik-filteranlage.svg",
  "building-05-aufforstungsdrohnen.svg",
  "building-06-ocean-cleanup.svg",
  "building-07-co2-absorption.svg",
  "building-08-satelliten-muellsammler.svg",
];

function buildBuildingDefs() {
  const defs = [];
  const COST_BASE = 15;
  const COST_STAGE_MULT = 9;
  const PROD_BASE = 0.15;
  const GROWTH = 1.15;

  STAGES.forEach((stage, s) => {
    const names = BUILDING_NAMES[s];
    const costScale = COST_BASE * Math.pow(COST_STAGE_MULT, s);
    const prodScale = PROD_BASE * Math.pow(COST_STAGE_MULT, s);
    // Energieverbrauch wächst bewusst langsamer als Kosten/Ertrag (Faktor 1.55 statt 9 pro
    // Stufe), sonst übersteigt der Energiebedarf früher Gebäude sehr schnell das, was die zu
    // dem Zeitpunkt verfügbaren Generatoren liefern können (mit Simulationslauf geprüft).
    const energyScale = 1.5 * Math.pow(1.55, s);

    // Hauptproduzent
    defs.push({
      id: `b${s}_main`,
      stage: s,
      role: "main",
      name: names.main,
      desc: "Hauptproduzent dieser Stufe.",
      baseCost: Math.round(costScale),
      growth: GROWTH,
      baseProd: prodScale,
      energyUse: Math.round(energyScale),
      icon: MAIN_ICONS[s],
    });

    // Spezialgebäude – etwas geringerer SP-Ertrag, thematisch auf Teilproblem fokussiert
    defs.push({
      id: `b${s}_special`,
      stage: s,
      role: "special",
      name: names.special,
      desc: "Kümmert sich um eine Teil-Verschmutzung dieser Stufe.",
      baseCost: Math.round(costScale * 1.6),
      growth: GROWTH,
      baseProd: prodScale * 0.7,
      energyUse: Math.round(energyScale * 0.8),
      icon: null,
    });

    // Support-Gebäude – kleiner eigener Ertrag + Boost auf den Hauptproduzenten
    defs.push({
      id: `b${s}_support`,
      stage: s,
      role: "support",
      name: names.support,
      desc: `Boostet "${names.main}" um +4 % pro Stück, produziert selbst etwas SP.`,
      baseCost: Math.round(costScale * 2.4),
      growth: GROWTH,
      baseProd: prodScale * 0.15,
      // Support-Gebäude produzieren selbst kaum SP (Faktor 0.15) – ihr Hauptwert ist der
      // %-Boost auf den Hauptproduzenten. Der Energieverbrauch war vorher trotzdem mit
      // Faktor 0.5 fast so hoch wie beim Hauptproduzenten (Faktor 1) – unproportional zu
      // dem, was das Gebäude direkt liefert. Jetzt am gleichen Faktor wie der SP-Ertrag
      // (0.15) ausgerichtet, damit "boosten" sich nicht wie ein versteckter Stromfresser anfühlt.
      energyUse: Math.round(energyScale * 0.15),
      icon: null,
      synergyTarget: `b${s}_main`,
      synergyPercentPerUnit: 0.04,
    });
  });

  return defs;
}

const BUILDINGS = buildBuildingDefs();

// Kostenlose Grundenergie (kleines "Notstrom"-Kontingent, z. B. Handkurbel/Nachbarschaftsstrom),
// damit man am Anfang mehrere Gebäude gleichzeitig aufbauen kann, ohne sofort einen Generator
// kaufen zu müssen. Aus Spieltests hochgesetzt (6 -> 20), da 6 zu knapp war, um die ersten paar
// Käufe (Hauptproduzent + Spezial- + Support-Gebäude) gleichzeitig zu versorgen. Die eigentliche
// Energie-Zwickmühle (Konzept Abschnitt 6) greift weiterhin, sobald mehr Gebäude dazukommen.
const FREE_ENERGY_BASE = 20;

// ---- 3. Generatoren / Energiesystem (Konzept Abschnitt 6) -------------
const GENERATORS = [
  { id: "g_kohle", name: "Kohlegenerator", clean: false, energyProd: 5, spUpkeepPerUnit: 2, spBonusPerUnit: 0, baseCost: 40, growth: 1.16, unlockStage: 0, icon: "generator-01-kohle.svg" },
  { id: "g_atom", name: "Not-Atomgenerator", clean: false, energyProd: 20, spUpkeepPerUnit: 8, spBonusPerUnit: 0, baseCost: 300, growth: 1.18, unlockStage: 1, icon: "generator-02-not-atom.svg" },
  { id: "g_solar", name: "Solarpanel", clean: true, energyProd: 8, spUpkeepPerUnit: 0, spBonusPerUnit: 0, baseCost: 500, growth: 1.17, unlockStage: 2, icon: "generator-03-solar.svg" },
  { id: "g_wind", name: "Windrad", clean: true, energyProd: 12, spUpkeepPerUnit: 0, spBonusPerUnit: 0, baseCost: 2500, growth: 1.17, unlockStage: 3, icon: "generator-04-wind.svg" },
  { id: "g_wasser", name: "Wasserkraft", clean: true, energyProd: 25, spUpkeepPerUnit: 0, spBonusPerUnit: 0, baseCost: 20000, growth: 1.18, unlockStage: 4, icon: "generator-05-wasserkraft.svg" },
  { id: "g_geo", name: "Geothermie", clean: true, energyProd: 40, spUpkeepPerUnit: 0, spBonusPerUnit: 1, baseCost: 400000, growth: 1.19, unlockStage: 6, icon: "generator-06-geothermie.svg" },
  { id: "g_fusion", name: "Fusionsreaktor", clean: true, energyProd: 200, spUpkeepPerUnit: 0, spBonusPerUnit: 10, baseCost: 50000000, growth: 1.2, unlockStage: 8, icon: "generator-07-fusionsreaktor.svg" },
];

// ---- 4. Tech-Baum (vereinfacht fürs MVP, Konzept Abschnitt 7/8) -------
// Forschungspunkte (FP) werden passiv aus totalSpEarned abgeleitet (siehe game.js).
const TECH_UPGRADES = [
  {
    id: "t_click",
    name: "Bessere Werkzeuge",
    desc: "+1 SP pro Klick.",
    baseCost: 10,
    growth: 1.6,
    apply: (state) => { state.clickPower += 1; },
  },
  {
    id: "t_prod",
    name: "Automatisierungs-Boost",
    desc: "+5 % Ertrag auf alle Gebäude.",
    baseCost: 25,
    growth: 1.8,
    apply: (state) => { state.prodMultiplier *= 1.05; },
  },
  {
    id: "t_energy",
    name: "Energie-Effizienz",
    desc: "-5 % Energieverbrauch aller Gebäude (min. 20 % Restverbrauch).",
    baseCost: 25,
    growth: 1.8,
    apply: (state) => { state.energyEfficiency = Math.max(0.2, state.energyEfficiency * 0.95); },
  },
];

// ---- 5. Bildungs-Fakten (Konzept Abschnitt 8) --------------------------
const FACTS = [
  "Jährlich landen ca. 8 Mio. Tonnen Plastik im Meer (Quelle: UNEP).",
  "Der weltweite Energiemix besteht noch zu über 60 % aus fossilen Quellen (Quelle: IEA, Stand grob).",
  "Recycling von 1 Tonne Papier spart ca. 17 Bäume.",
  "Windkraft ist in vielen Regionen mittlerweile günstiger als neue Kohlekraftwerke.",
  "Die Ozonschicht erholt sich seit dem Montreal-Protokoll von 1987 langsam wieder.",
  "Etwa 9 % des weltweiten Plastikmülls wird bisher recycelt.",
  "Ein modernes Solarpanel amortisiert seine Herstellungsenergie oft in 1–2 Jahren.",
];
