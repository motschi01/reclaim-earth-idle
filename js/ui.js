/* ============================================================
   Reclaim Earth – UI Rendering
   Baut das DOM einmal auf und aktualisiert danach nur noch die
   dynamischen Textknoten/Attribute (kein Full-Re-Render pro Tick).
   ============================================================ */

const els = {}; // Cache für dynamische DOM-Referenzen

function formatNumber(n) {
  if (n < 1000) {
    // Kleine Werte (z. B. Ertrag/Sek. bei wenigen Gebäuden) brauchen Nachkommastellen,
    // sonst wird z. B. 0.4 SP/s fälschlich als "0" angezeigt (gemeldeter Bug).
    // Ganzzahlen (Kosten, Anzahl etc.) bleiben aber ohne unnötige Nachkommastellen.
    if (Number.isInteger(n)) return n.toString();
    if (n < 10) return n.toFixed(2);
    if (n < 100) return n.toFixed(1);
    return Math.floor(n).toString();
  }
  const units = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp"];
  let unitIndex = 0;
  let value = n;
  while (value >= 1000 && unitIndex < units.length - 1) {
    value /= 1000;
    unitIndex++;
  }
  return value.toFixed(value < 10 ? 2 : value < 100 ? 1 : 0) + units[unitIndex];
}

function iconMarkup(def) {
  if (def.icon) {
    return `<img class="icon" src="assets/icons/${def.icon}" alt="${def.name}" width="48" height="48">`;
  }
  const letter = def.name.charAt(0);
  const roleClass = def.role ? `placeholder-${def.role}` : "placeholder-gen";
  return `<div class="icon placeholder ${roleClass}">${letter}</div>`;
}

// ---- Grundgerüst bauen --------------------------------------------------
function buildLayout() {
  const app = document.getElementById("app");
  app.innerHTML = `
    <header class="topbar">
      <h1>🌍 Reclaim Earth</h1>
      <div class="stats">
        <div class="stat"><span class="label">Sauberkeitspunkte</span><span id="stat-sp" class="value">0</span></div>
        <div class="stat"><span class="label">SP / Sek.</span><span id="stat-sps" class="value">0</span></div>
        <div class="stat"><span class="label">Energie</span><span id="stat-energy" class="value">0 / 0</span></div>
        <div class="stat"><span class="label">Unterhalt-Defizit</span><span id="stat-deficit" class="value">0</span></div>
        <div class="stat"><span class="label">Forschungspunkte</span><span id="stat-fp" class="value">0</span></div>
      </div>
    </header>

    <nav class="tabs">
      <button class="tab-btn active" data-tab="buildings">🏗️ Gebäude</button>
      <button class="tab-btn" data-tab="generators">⚡ Energie</button>
      <button class="tab-btn" data-tab="map">🗺️ Weltkarte</button>
      <button class="tab-btn" data-tab="tech">🔬 Forschung</button>
      <button class="tab-btn" data-tab="facts">📖 Öko-Lexikon</button>
    </nav>

    <main>
      <section class="click-area">
        <button id="click-btn" class="click-btn">🧹<br>Müll aufsammeln</button>
        <p class="hint">Jeder Klick sammelt Müll ein (+SP). Gebäude arbeiten automatisch weiter, auch offline.</p>
        <div id="stage-info" class="stage-info"></div>
      </section>

      <section id="tab-buildings" class="tab-panel"></section>
      <section id="tab-generators" class="tab-panel hidden"></section>
      <section id="tab-map" class="tab-panel hidden">
        <div id="map-container" class="map-container"></div>
        <div id="map-legend" class="map-legend"></div>
      </section>
      <section id="tab-tech" class="tab-panel hidden"></section>
      <section id="tab-facts" class="tab-panel hidden"></section>
    </main>

    <footer class="footer">
      <button id="save-btn">💾 Speichern</button>
      <button id="reset-btn">♻️ Neustart</button>
      <span id="save-indicator" class="save-indicator"></span>
    </footer>

    <div id="toast-container" class="toast-container"></div>
  `;

  els.sp = document.getElementById("stat-sp");
  els.sps = document.getElementById("stat-sps");
  els.energy = document.getElementById("stat-energy");
  els.deficit = document.getElementById("stat-deficit");
  els.fp = document.getElementById("stat-fp");
  els.stageInfo = document.getElementById("stage-info");
  els.toastContainer = document.getElementById("toast-container");
  els.saveIndicator = document.getElementById("save-indicator");

  document.getElementById("click-btn").addEventListener("click", () => {
    clickCollect();
  });
  document.getElementById("save-btn").addEventListener("click", () => {
    saveGame();
    flashSaveIndicator("Gespeichert.");
  });
  document.getElementById("reset-btn").addEventListener("click", () => {
    if (confirm("Wirklich neu starten? Der gesamte Fortschritt geht verloren.")) {
      resetGame();
      buildBuildingsTab();
      buildGeneratorsTab();
      buildTechTab();
      renderAll();
    }
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  buildBuildingsTab();
  buildGeneratorsTab();
  buildMapTab();
  buildTechTab();
  buildFactsTab();
}

function switchTab(tab) {
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
  document.getElementById(`tab-${tab}`).classList.remove("hidden");
}

// ---- Gebäude-Tab ---------------------------------------------------------
function buildBuildingsTab() {
  const panel = document.getElementById("tab-buildings");
  panel.innerHTML = "";
  els.buildingRows = {};

  STAGES.forEach((stage) => {
    const stageBuildings = BUILDINGS.filter((b) => b.stage === stage.id);
    const group = document.createElement("div");
    group.className = "stage-group";
    group.id = `stage-group-${stage.id}`;
    group.innerHTML = `<h3 class="stage-title">${stage.id + 1}. ${stage.name} <span class="stage-focus">– ${stage.focus}</span></h3>`;
    const list = document.createElement("div");
    list.className = "building-list";

    stageBuildings.forEach((def) => {
      const row = document.createElement("div");
      row.className = `building-row role-${def.role}`;
      row.innerHTML = `
        <div class="row-main">
          <div class="icon-wrap">
            ${iconMarkup(def)}
            <span class="blackout-badge" title="Kein Strom">⚡</span>
          </div>
          <div class="info">
            <div class="name">${def.name} <span class="role-badge">${roleLabel(def.role)}</span></div>
            <div class="desc">${def.desc}</div>
            <div class="meta">
              <span class="owned">Besitz: <b class="owned-count">0</b></span>
              <span class="rate">Ertrag: <span class="prod-rate">0</span> SP/s</span>
              <span class="energy">Energie: -${def.energyUse}/Stk.</span>
              <span class="blackout-text">⚡ Kein Strom</span>
            </div>
          </div>
          <button class="buy-btn">
            Kaufen<br><span class="cost">${formatNumber(buildingCost(def, 0))} SP</span>
          </button>
        </div>
        <div class="progress-wrap">
          <div class="gain-text">Nächster Kauf: <b class="next-gain">+${formatNumber(def.baseProd)}</b> SP/s <span class="milestone-note">🎉 Meilenstein: Gesamtertrag x1.5!</span></div>
          <div class="progress-bar"><div class="progress-fill"></div></div>
          <div class="progress-text">0 / ${formatNumber(buildingCost(def, 0))} SP</div>
        </div>
      `;
      const buyBtn = row.querySelector(".buy-btn");
      buyBtn.addEventListener("click", () => {
        if (buyBuilding(def.id)) renderAll();
      });
      list.appendChild(row);
      els.buildingRows[def.id] = row;
    });

    group.appendChild(list);
    panel.appendChild(group);
  });
}

function roleLabel(role) {
  return { main: "Hauptproduzent", special: "Spezial", support: "Support" }[role] || role;
}

function renderBuildingRow(def, flows) {
  const row = els.buildingRows[def.id];
  if (!row) return;
  const unlocked = isBuildingUnlocked(def);
  row.classList.toggle("locked", !unlocked);
  const owned = state.owned[def.id];
  row.querySelector(".owned-count").textContent = owned;
  const actualRate = flows ? flows.buildingRates[def.id] : def.baseProd * owned * state.prodMultiplier;
  const rateEl = row.querySelector(".prod-rate");
  rateEl.textContent = formatNumber(actualRate);
  const noPower = owned > 0 && flows && flows.energyRatio <= 0;
  const partiallyThrottled = owned > 0 && flows && flows.energyRatio > 0 && flows.energyRatio < 1;
  rateEl.parentElement.classList.toggle("throttled", partiallyThrottled);
  row.classList.toggle("blacked-out", noPower);
  const cost = buildingCost(def, owned);
  row.querySelector(".cost").textContent = `${formatNumber(cost)} SP`;
  const btn = row.querySelector(".buy-btn");
  btn.disabled = !unlocked || state.sp < cost;

  // Grenzgewinn des nächsten Kaufs – inkl. Meilenstein-Sprung (alle 10 Stück x1.5),
  // damit sichtbar ist, dass teurere Käufe auch spürbar mehr bringen.
  const nextGain = flows ? flows.buildingNextGain[def.id] : def.baseProd * getMilestoneMultiplier(owned + 1);
  const gainEl = row.querySelector(".next-gain");
  if (gainEl) gainEl.textContent = `+${formatNumber(nextGain)}`;
  const nextOwned = owned + 1;
  const isMilestoneJump = nextOwned % 10 === 0;
  row.querySelector(".gain-text")?.classList.toggle("milestone", isMilestoneJump);

  updateProgressBar(row, cost);
}

// Fortschrittsbalken: zeigt genau, wie viel SP man hat vs. wie viel der nächste Kauf
// kostet, statt raten zu müssen. Wird von Gebäude- und Generator-Zeilen genutzt.
function updateProgressBar(row, cost) {
  const fill = row.querySelector(".progress-fill");
  const text = row.querySelector(".progress-text");
  if (!fill || !text) return;
  const pct = cost > 0 ? Math.min(100, (state.sp / cost) * 100) : 100;
  fill.style.width = `${pct}%`;
  fill.parentElement.classList.toggle("affordable", state.sp >= cost);
  text.textContent = `${formatNumber(Math.min(state.sp, cost))} / ${formatNumber(cost)} SP`;
}

// ---- Generatoren-Tab ------------------------------------------------------
function buildGeneratorsTab() {
  const panel = document.getElementById("tab-generators");
  panel.innerHTML = `
    <p class="tab-intro">Gebäude brauchen Strom. Schmutzige Generatoren kosten laufend SP – saubere Generatoren
    sind langfristig kostenlos und teils sogar ein SP-Bonus. Ziel: so schnell wie möglich auf saubere Energie umsteigen.</p>
    <div class="generator-columns">
      <div class="gen-column">
        <h3>🛢️ Schmutzige Energie</h3>
        <div id="gen-dirty" class="generator-list"></div>
      </div>
      <div class="gen-column">
        <h3>🌱 Saubere Energie</h3>
        <div id="gen-clean" class="generator-list"></div>
      </div>
    </div>
  `;
  els.generatorRows = {};
  const dirtyList = document.getElementById("gen-dirty");
  const cleanList = document.getElementById("gen-clean");

  GENERATORS.forEach((def) => {
    const row = document.createElement("div");
    row.className = `generator-row ${def.clean ? "clean" : "dirty"}`;
    const upkeepText = def.spUpkeepPerUnit > 0 ? `−${def.spUpkeepPerUnit} SP/s/Stk.` : (def.spBonusPerUnit > 0 ? `+${def.spBonusPerUnit} SP/s/Stk. Bonus` : "kein SP-Unterhalt");
    row.innerHTML = `
      <div class="row-main">
        <div class="icon-wrap">
          ${iconMarkup(def)}
          <span class="blackout-badge" title="Stromausfall: kein SP für Treibstoff">⚡</span>
        </div>
        <div class="info">
          <div class="name">${def.name}</div>
          <div class="meta">
            <span class="owned">Besitz: <b class="owned-count">0</b></span>
            <span class="rate">+${def.energyProd} Energie/Stk.</span>
            <span class="upkeep">${upkeepText}</span>
            <span class="blackout-text">⚡ Stromausfall – kein SP für Treibstoff</span>
          </div>
        </div>
        <button class="buy-btn">
          Kaufen<br><span class="cost">${formatNumber(generatorCost(def, 0))} SP</span>
        </button>
      </div>
      <div class="progress-wrap">
        <div class="progress-bar"><div class="progress-fill"></div></div>
        <div class="progress-text">0 / ${formatNumber(generatorCost(def, 0))} SP</div>
      </div>
    `;
    row.querySelector(".buy-btn").addEventListener("click", () => {
      if (buyGenerator(def.id)) renderAll();
    });
    (def.clean ? cleanList : dirtyList).appendChild(row);
    els.generatorRows[def.id] = row;
  });
}

function renderGeneratorRow(def, flows) {
  const row = els.generatorRows[def.id];
  if (!row) return;
  const unlocked = isGeneratorUnlocked(def);
  row.classList.toggle("locked", !unlocked);
  const owned = state.ownedGen[def.id];
  row.querySelector(".owned-count").textContent = owned;
  const cost = generatorCost(def, owned);
  row.querySelector(".cost").textContent = `${formatNumber(cost)} SP`;
  const btn = row.querySelector(".buy-btn");
  btn.disabled = !unlocked || state.sp < cost;

  const isBlacked = !def.clean && owned > 0 && flows && flows.blackout;
  row.classList.toggle("blacked-out", isBlacked);

  updateProgressBar(row, cost);
}

// ---- Karte-Tab -------------------------------------------------------------
const MAP_SVG_MARKUP = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="360" height="360">
  <defs>
    <clipPath id="globe-clip"><circle cx="200" cy="200" r="190"/></clipPath>
  </defs>
  <circle id="ocean-background" cx="200" cy="200" r="190" fill="#B3E5FC"/>
  <g clip-path="url(#globe-clip)">
    <path id="region-nordamerika" class="region" d="M60 90 Q100 60 150 75 Q170 95 150 130 Q170 160 140 190 Q100 195 80 165 Q50 150 55 120 Q45 100 60 90 Z" fill="#8D6E63"/>
    <path id="region-suedamerika" class="region" d="M140 210 Q165 205 175 235 Q185 270 165 310 Q150 335 130 320 Q120 280 125 250 Q120 225 140 210 Z" fill="#8D6E63"/>
    <path id="region-europa" class="region" d="M205 75 Q235 60 255 80 Q260 100 245 110 Q230 120 215 105 Q195 100 205 75 Z" fill="#8D6E63"/>
    <path id="region-afrika" class="region" d="M210 130 Q250 120 265 155 Q275 195 255 235 Q240 265 215 255 Q200 220 205 185 Q190 155 210 130 Z" fill="#8D6E63"/>
    <path id="region-asien" class="region" d="M260 70 Q320 55 350 90 Q365 120 340 145 Q345 175 310 180 Q280 170 275 140 Q255 110 260 70 Z" fill="#8D6E63"/>
    <path id="region-ozeanien" class="region" d="M300 250 Q330 245 340 270 Q335 295 310 295 Q290 285 295 265 Q290 255 300 250 Z" fill="#8D6E63"/>
  </g>
  <circle cx="200" cy="200" r="190" fill="none" stroke="#0288D1" stroke-width="4"/>
</svg>`;

function buildMapTab() {
  document.getElementById("map-container").innerHTML = MAP_SVG_MARKUP;
  document.getElementById("map-legend").innerHTML = `
    <div class="legend-item"><span class="swatch" style="background:#8D6E63"></span> Verschmutzt</div>
    <div class="legend-item"><span class="swatch" style="background:#C0CA33"></span> Im Fortschritt</div>
    <div class="legend-item"><span class="swatch" style="background:#43A047"></span> Sauber</div>
  `;
}

function stageProgressColor(progress) {
  // progress: 0..1 → Braun → Gelbgrün → Grün
  const stops = [
    { p: 0, c: [141, 110, 99] },
    { p: 0.5, c: [192, 202, 51] },
    { p: 1, c: [67, 160, 71] },
  ];
  let a = stops[0], b = stops[1];
  if (progress > 0.5) { a = stops[1]; b = stops[2]; }
  const local = a.p === 0.5 ? (progress - 0.5) / 0.5 : progress / 0.5;
  const c = a.c.map((v, i) => Math.round(v + (b.c[i] - v) * Math.min(1, Math.max(0, local))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function updateMap() {
  STAGES.forEach((stage, i) => {
    if (!stage.mapRegion) return;
    const el = document.getElementById(stage.mapRegion);
    if (!el) return;
    if (i > state.unlockedStage) {
      el.setAttribute("fill", "#8D6E63");
      return;
    }
    const prevThreshold = stage.threshold;
    const nextStage = STAGES[i + 1];
    const nextThreshold = nextStage ? nextStage.threshold : prevThreshold * 6;
    const progress = Math.min(1, (state.totalSpEarned - prevThreshold) / (nextThreshold - prevThreshold));
    el.setAttribute("fill", stageProgressColor(progress));
  });
}

// ---- Tech-Tab ---------------------------------------------------------
function buildTechTab() {
  const panel = document.getElementById("tab-tech");
  panel.innerHTML = `<p class="tab-intro">Forschungspunkte (FP) entstehen passiv mit steigendem Gesamt-SP. Investiere sie in dauerhafte Boni.</p>
  <div id="tech-list" class="tech-list"></div>`;
  const list = document.getElementById("tech-list");
  els.techRows = {};
  TECH_UPGRADES.forEach((def) => {
    const row = document.createElement("div");
    row.className = "tech-row";
    row.innerHTML = `
      <div class="info">
        <div class="name">${def.name} <span class="tech-level">Stufe <b class="level">0</b></span></div>
        <div class="desc">${def.desc}</div>
      </div>
      <button class="buy-btn">Erforschen<br><span class="cost">${techCost(def, 0)} FP</span></button>
    `;
    row.querySelector(".buy-btn").addEventListener("click", () => {
      if (buyTech(def.id)) renderTechRow(def);
    });
    list.appendChild(row);
    els.techRows[def.id] = row;
  });
}

function renderTechRow(def) {
  const row = els.techRows[def.id];
  const level = state.techLevel[def.id];
  row.querySelector(".level").textContent = level;
  const cost = techCost(def, level);
  row.querySelector(".cost").textContent = `${cost} FP`;
  row.querySelector(".buy-btn").disabled = getFpAvailable() < cost;
}

// ---- Öko-Lexikon-Tab -------------------------------------------------------
function buildFactsTab() {
  const panel = document.getElementById("tab-facts");
  panel.innerHTML = `<div class="facts-list">${FACTS.map((f) => `<div class="fact-card">💡 ${f}</div>`).join("")}</div>`;
}

// ---- Toasts / Meilenstein-Popups -------------------------------------------
function showToast(title, body) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<div class="toast-title">${title}</div><div class="toast-body">${body}</div>`;
  els.toastContainer.appendChild(toast);
  setTimeout(() => toast.classList.add("visible"), 10);
  setTimeout(() => {
    toast.classList.remove("visible");
    setTimeout(() => toast.remove(), 400);
  }, 6000);
}

function onStageUnlocked(stage) {
  const fact = FACTS[Math.floor(Math.random() * FACTS.length)];
  showToast(`🎉 Neue Stufe: ${stage.name}`, `${stage.milestone}. Wusstest du schon? ${fact}`);
}

function flashSaveIndicator(text) {
  els.saveIndicator.textContent = text;
  els.saveIndicator.classList.add("visible");
  setTimeout(() => els.saveIndicator.classList.remove("visible"), 2000);
}

// ---- Globales Rendering pro Frame/Tick -------------------------------------
function renderAll() {
  els.sp.textContent = formatNumber(state.sp);
  const flows = computeFlows();
  els.sps.textContent = formatNumber(flows.netSpPerSec);
  els.sps.classList.toggle("negative", flows.netSpPerSec < 0);
  els.energy.textContent = `${formatNumber(flows.energyProduced)} / ${formatNumber(flows.energyConsumed)}`;
  els.energy.classList.toggle("negative", flows.energyProduced < flows.energyConsumed);
  els.energy.parentElement.classList.toggle("blackout-stat", flows.blackout);
  els.deficit.textContent = flows.upkeepDeficit > 0 ? `-${formatNumber(flows.upkeepDeficit)} SP/s` : "0";
  els.deficit.classList.toggle("negative", flows.upkeepDeficit > 0);
  els.fp.textContent = formatNumber(getFpAvailable());

  const stage = STAGES[state.unlockedStage];
  const nextStage = STAGES[state.unlockedStage + 1];
  let stageHtml = nextStage
    ? `Aktuelle Stufe: <b>${stage.name}</b> – nächstes Ziel: <b>${formatNumber(nextStage.threshold)} SP gesamt</b> für "${nextStage.name}" (${Math.min(100, (state.totalSpEarned / nextStage.threshold * 100)).toFixed(1)}%)`
    : `Aktuelle Stufe: <b>${stage.name}</b> – Endgame erreicht! 🎉`;
  if (flows.blackout) {
    stageHtml += `<div class="warning blackout">⚡ Stromausfall! Kein SP mehr für Treibstoff – deine schmutzigen Generatoren sind aus, betroffene Gebäude laufen ohne Strom nicht. Klick aktiv oder bau saubere Energie, um wieder ans Netz zu kommen.</div>`;
  } else if (flows.upkeepDeficit > 0) {
    stageHtml += `<div class="warning">⚠️ Energie-Unterhalt frisst gerade fast deinen ganzen Ertrag auf (fehlende ${formatNumber(flows.upkeepDeficit)} SP/s). Bei 0 SP gehen die Generatoren automatisch aus.</div>`;
  }
  els.stageInfo.innerHTML = stageHtml;

  BUILDINGS.forEach((def) => renderBuildingRow(def, flows));
  GENERATORS.forEach((def) => renderGeneratorRow(def, flows));
  TECH_UPGRADES.forEach(renderTechRow);
  updateMap();
}
