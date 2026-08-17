/* ============================================================
   Reclaim Earth – Einstiegspunkt
   ============================================================ */

let lastTickTime = performance.now();
let saveTimer = 0;
let renderTimer = 0;

function loop(now) {
  const dt = Math.min(1, (now - lastTickTime) / 1000); // Cap gegen Tab-Wechsel-Sprünge
  lastTickTime = now;

  tick(dt);

  renderTimer += dt;
  if (renderTimer >= 0.2) {
    renderAll();
    renderTimer = 0;
  }

  saveTimer += dt;
  if (saveTimer >= 15) {
    saveGame();
    saveTimer = 0;
  }

  requestAnimationFrame(loop);
}

window.addEventListener("DOMContentLoaded", () => {
  const result = loadGame();
  buildLayout();
  renderAll();

  if (result.loaded && result.offlineFlows && result.elapsedSec > 5) {
    const mins = Math.floor(result.elapsedSec / 60);
    const gained = formatNumber(Math.max(0, result.offlineFlows.netSpPerSec) * result.elapsedSec);
    showToast("👋 Willkommen zurück!", `Während du weg warst (${mins} Min.) haben deine Anlagen ca. ${gained} SP gesammelt.`);
  }

  lastTickTime = performance.now();
  requestAnimationFrame(loop);
});

window.addEventListener("beforeunload", () => {
  saveGame();
});
