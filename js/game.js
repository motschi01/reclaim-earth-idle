/* ============================================================
   Reclaim Earth – Game Logic
   Trennung von Game-Logic (dieses File) und UI-Rendering (ui.js),
   wie im Konzept Abschnitt 11 vorgesehen.
   ============================================================ */

const SAVE_KEY = "reclaimEarth_save_v1";
const MAX_OFFLINE_SECONDS = 8 * 60 * 60; // Cap Offline-Progress auf 8h (Konzept Abschnitt 11)

function createInitialState() {
  const owned = {};
  BUILDINGS.forEach((b) => (owned[b.id] = 0));
  const ownedGen = {};
  GENERATORS.forEach((g) => (ownedGen[g.id] = 0));
  const techLevel = {};
  TECH_UPGRADES.forEach((t) => (techLevel[t.id] = 0));

  return {
    sp: 0,
    totalSpEarned: 0,
    clickPower: 1,
    prodMultiplier: 1,
    energyEfficiency: 1, // 1 = 100% Verbrauch, sinkt durch Tech-Upgrade
    owned,
    ownedGen,
    techLevel,
    unlockedStage: 0,
    lastSeenFactIndex: -1,
    lastSaveTime: Date.now(),
  };
}

let state = createInitialState();

// ---- Kostenberechnung --------------------------------------------------
function buildingCost(def, ownedCount) {
  return Math.ceil(def.baseCost * Math.pow(def.growth, ownedCount));
}
function generatorCost(def, ownedCount) {
  return Math.ceil(def.baseCost * Math.pow(def.growth, ownedCount));
}
function techCost(def, level) {
  return Math.ceil(def.baseCost * Math.pow(def.growth, level));
}

// Gesamtkosten für den Kauf von `qty` Stück am Stück (Schnellkauf x10/x25/Max,
// siehe Konzept-Erweiterung Abschnitt 2.1). Geschlossene Formel der geometrischen
// Reihe statt Summierung pro Einzelstück (Performance bei "Max" im späten Spiel).
function bulkCost(def, ownedCount, qty) {
  if (qty <= 0) return 0;
  const g = def.growth;
  const first = def.baseCost * Math.pow(g, ownedCount);
  if (Math.abs(g - 1) < 1e-9) return Math.ceil(first * qty);
  return Math.ceil((first * (Math.pow(g, qty) - 1)) / (g - 1));
}

// Größte Stückzahl, die sich mit `sp` verfügbarem Guthaben leisten lässt.
function maxAffordable(def, ownedCount, sp) {
  const g = def.growth;
  const first = def.baseCost * Math.pow(g, ownedCount);
  if (sp < first) return 0;
  let qty;
  if (Math.abs(g - 1) < 1e-9) {
    qty = Math.floor(sp / first);
  } else {
    qty = Math.max(0, Math.floor(Math.log(1 + (sp * (g - 1)) / first) / Math.log(g)));
  }
  // Log-Schätzung kann durch Rundungsfehler leicht daneben liegen -> exakt nachkorrigieren.
  while (bulkCost(def, ownedCount, qty + 1) <= sp) qty++;
  while (qty > 0 && bulkCost(def, ownedCount, qty) > sp) qty--;
  return qty;
}

// ---- Abgeleitete Werte ---------------------------------------------------
function getForschungspunkte() {
  // Vereinfachtes FP-Modell fürs MVP: passiv aus Gesamt-SP abgeleitet
  // (im Konzept eigentlich über "Forschungszentren" - kann später als
  // eigenes Gebäude nachgerüstet werden).
  return Math.floor(Math.pow(state.totalSpEarned, 0.4) / 3);
}

function getFpSpent() {
  let spent = 0;
  TECH_UPGRADES.forEach((t) => {
    for (let i = 0; i < state.techLevel[t.id]; i++) spent += techCost(t, i);
  });
  return spent;
}

function getFpAvailable() {
  return Math.max(0, getForschungspunkte() - getFpSpent());
}

function isBuildingUnlocked(def) {
  return def.stage <= state.unlockedStage;
}
function isGeneratorUnlocked(def) {
  return def.unlockStage <= state.unlockedStage;
}

// Meilenstein-Bonus: alle 10 Stück eines Gebäudetyps steigt der GESAMTE Ertrag dieses
// Typs um x1.5 (Standard-Idle-Game-Mechanik, z. B. wie in Cookie Clicker). Ohne das
// würde die Kostenkurve (x1.15 pro Kauf) irgendwann komplett von der Ertragskurve
// abgekoppelt sein: Kosten wachsen exponentiell, der Ertrag pro Stück aber nie – dann
// zahlt man am Ende Hunderte Millionen SP für denselben mickrigen Zuwachs wie am Anfang.
function getMilestoneMultiplier(ownedCount) {
  return Math.pow(1.5, Math.floor(ownedCount / 10));
}

function computeBuildingOutput(def, ownedCount, synergyBonus, prodMultiplier, energyRatio) {
  if (ownedCount <= 0) return 0;
  const milestoneMult = getMilestoneMultiplier(ownedCount);
  return ownedCount * def.baseProd * synergyBonus * milestoneMult * prodMultiplier * energyRatio;
}

// Energiebilanz + Gebäude-Ertrag für den aktuellen Zustand berechnen
function computeFlows() {
  // Saubere Generatoren (+ Grundkontingent) laufen immer, kosten nie SP.
  let energyProduced = FREE_ENERGY_BASE;
  let spGenBonus = 0;

  // Schmutzige Generatoren brauchen laufend SP als "Treibstoffgeld". Ist kein
  // SP mehr da, gehen sie aus (0 Energie, kein Unterhalt) statt unsichtbar
  // Schulden zu machen – genau das hat vorher den Todesspirale-Bug ausgelöst.
  let dirtyEnergyPotential = 0;
  let dirtyUpkeepPotential = 0;
  let dirtyGenBonusPotential = 0;

  GENERATORS.forEach((g) => {
    const n = state.ownedGen[g.id] || 0;
    if (g.clean) {
      energyProduced += n * g.energyProd;
      spGenBonus += n * g.spBonusPerUnit;
    } else {
      dirtyEnergyPotential += n * g.energyProd;
      dirtyUpkeepPotential += n * g.spUpkeepPerUnit;
      dirtyGenBonusPotential += n * g.spBonusPerUnit;
    }
  });

  const hasDirtyGenerators = dirtyEnergyPotential > 0 || dirtyUpkeepPotential > 0;
  const dirtyPowered = !hasDirtyGenerators || state.sp > 0.0001;

  if (dirtyPowered) {
    energyProduced += dirtyEnergyPotential;
    spGenBonus += dirtyGenBonusPotential;
  }
  const spUpkeep = dirtyPowered ? dirtyUpkeepPotential : 0;

  let energyConsumed = 0;
  BUILDINGS.forEach((b) => {
    const n = state.owned[b.id] || 0;
    energyConsumed += n * b.energyUse * state.energyEfficiency;
  });

  const energyRatio = energyConsumed > 0 ? Math.min(1, energyProduced / energyConsumed) : 1;

  // Synergie: Support-Gebäude boosten den Hauptproduzenten derselben Stufe
  const synergyBonus = {}; // buildingId -> Multiplikator-Zuschlag
  BUILDINGS.forEach((b) => {
    if (b.role === "support" && b.synergyTarget) {
      const n = state.owned[b.id] || 0;
      synergyBonus[b.synergyTarget] = (synergyBonus[b.synergyTarget] || 0) + n * b.synergyPercentPerUnit;
    }
  });

  // Tatsächlicher (energiegedrosselter) Ertrag pro Gebäude-Typ – wird von der UI
  // angezeigt, damit die Anzeige nie einen Ertrag verspricht, der wegen
  // Energiemangel gar nicht ankommt. Zusätzlich: Meilenstein-Bonus (alle 10 Stück
  // x1.5 Gesamtertrag dieses Gebäudetyps) und der Grenzgewinn des nächsten Kaufs,
  // damit man sieht, wofür man bezahlt statt bei teuren späten Käufen "viel Geld,
  // gefühlt nichts dafür" zu erleben.
  const buildingRates = {};
  const buildingNextGain = {};
  let spFromBuildings = 0;
  BUILDINGS.forEach((b) => {
    const n = state.owned[b.id] || 0;
    const bonus = 1 + (synergyBonus[b.id] || 0);
    const rate = computeBuildingOutput(b, n, bonus, state.prodMultiplier, energyRatio);
    const nextRate = computeBuildingOutput(b, n + 1, bonus, state.prodMultiplier, energyRatio);
    buildingRates[b.id] = rate;
    buildingNextGain[b.id] = nextRate - rate;
    spFromBuildings += rate;
  });

  // netSpPerSec darf jetzt wieder "echt" negativ sein (SP-Unterhalt zieht SP ab,
  // wie im Konzept gedacht) – das ist sicher, weil dirtyPowered oben automatisch
  // auf false kippt, sobald SP=0 ist. Ab dann kosten die Generatoren nichts mehr
  // und liefern auch keine Energie mehr ("Stromausfall"), statt endlos unsichtbar
  // ins Minus zu laufen.
  const netSpPerSec = spFromBuildings + spGenBonus - spUpkeep;
  const upkeepDeficit = Math.max(0, spUpkeep - (spFromBuildings + spGenBonus)); // fürs UI: wie knapp es gerade ist

  return {
    energyProduced, energyConsumed, energyRatio,
    spFromBuildings, spUpkeep, spGenBonus, netSpPerSec, upkeepDeficit,
    buildingRates, buildingNextGain, dirtyPowered, blackout: hasDirtyGenerators && !dirtyPowered,
  };
}

// ---- Aktionen -------------------------------------------------------------
function clickCollect() {
  state.sp += state.clickPower;
  state.totalSpEarned += state.clickPower;
  checkStageUnlocks();
}

// qty: positive Ganzzahl (x1/x10/x25) oder "max" (kauft so viele wie leistbar).
// Bei fester Stückzahl wird nur gekauft, wenn sich das komplette Paket ausgeht
// (kein Teilkauf) - Rückgabewert ist die tatsächlich gekaufte Stückzahl.
function buyBuilding(id, qty = 1) {
  const def = BUILDINGS.find((b) => b.id === id);
  if (!def || !isBuildingUnlocked(def)) return 0;
  const owned = state.owned[id];
  const amount = qty === "max" ? maxAffordable(def, owned, state.sp) : qty;
  if (amount <= 0) return 0;
  const cost = bulkCost(def, owned, amount);
  if (state.sp < cost) return 0;
  state.sp -= cost;
  state.owned[id] += amount;
  return amount;
}

function buyGenerator(id, qty = 1) {
  const def = GENERATORS.find((g) => g.id === id);
  if (!def || !isGeneratorUnlocked(def)) return 0;
  const owned = state.ownedGen[id];
  const amount = qty === "max" ? maxAffordable(def, owned, state.sp) : qty;
  if (amount <= 0) return 0;
  const cost = bulkCost(def, owned, amount);
  if (state.sp < cost) return 0;
  state.sp -= cost;
  state.ownedGen[id] += amount;
  return amount;
}

function buyTech(id) {
  const def = TECH_UPGRADES.find((t) => t.id === id);
  if (!def) return false;
  const cost = techCost(def, state.techLevel[id]);
  if (getFpAvailable() < cost) return false;
  state.techLevel[id]++;
  def.apply(state);
  return true;
}

function checkStageUnlocks() {
  let changed = false;
  while (state.unlockedStage < STAGES.length - 1) {
    const next = STAGES[state.unlockedStage + 1];
    if (state.totalSpEarned >= next.threshold) {
      state.unlockedStage++;
      changed = true;
      if (typeof onStageUnlocked === "function") onStageUnlocked(next);
    } else {
      break;
    }
  }
  return changed;
}

// ---- Game Loop --------------------------------------------------------
function tick(dtSeconds) {
  const flows = computeFlows();
  const spDelta = flows.netSpPerSec * dtSeconds;
  // Guthaben darf durch Unterhalt sinken (Zwickmühle bleibt spürbar), aber nie unter 0 -
  // sobald es 0 erreicht, schaltet computeFlows() die schmutzigen Generatoren beim
  // nächsten Aufruf automatisch ab (dirtyPowered=false), damit es dabei bleibt.
  state.sp = Math.max(0, state.sp + spDelta);
  if (flows.spFromBuildings > 0 || flows.spGenBonus > 0) {
    state.totalSpEarned += Math.max(0, (flows.spFromBuildings + flows.spGenBonus)) * dtSeconds;
  }
  checkStageUnlocks();
  return flows;
}

// ---- Speichern / Laden -------------------------------------------------
function saveGame() {
  state.lastSaveTime = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function loadGame() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return { loaded: false };
  try {
    const saved = JSON.parse(raw);
    const fresh = createInitialState();
    state = Object.assign(fresh, saved);
    // Fehlende Keys (z. B. nach Update neuer Gebäude) auffüllen
    BUILDINGS.forEach((b) => { if (!(b.id in state.owned)) state.owned[b.id] = 0; });
    GENERATORS.forEach((g) => { if (!(g.id in state.ownedGen)) state.ownedGen[g.id] = 0; });
    TECH_UPGRADES.forEach((t) => { if (!(t.id in state.techLevel)) state.techLevel[t.id] = 0; });

    const elapsedSec = Math.min(MAX_OFFLINE_SECONDS, Math.max(0, (Date.now() - state.lastSaveTime) / 1000));
    let offlineFlows = null;
    if (elapsedSec > 5) {
      offlineFlows = tick(elapsedSec);
    }
    return { loaded: true, elapsedSec, offlineFlows };
  } catch (e) {
    console.error("Save konnte nicht geladen werden:", e);
    return { loaded: false };
  }
}

function resetGame() {
  localStorage.removeItem(SAVE_KEY);
  state = createInitialState();
}
