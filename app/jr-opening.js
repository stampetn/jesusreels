/* Build 0101g: CSP-safe first-paint JesusReels opening controller (runs synchronously right after #jrOpening). */
(function () {
  var el = document.getElementById("jrOpening");
  if (!el) return;
  window.__jrOpInit = 1;
  var seen = false;
  try {
    seen = sessionStorage.getItem("jr_op_seen") === "1";
    if (!seen) sessionStorage.setItem("jr_op_seen", "1");
  } catch (e) {}
  if (seen) { el.remove(); return; }
  var red = false;
  try { red = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}
  if (red) el.classList.add("reduce");
  var done = false;
  function end() {
    if (done) return;
    done = true;
    el.classList.add("out");
    setTimeout(function () { try { el.remove(); } catch (e) {} }, 320);
  }
  el.addEventListener("pointerdown", end);
  el.addEventListener("click", end);
  setTimeout(end, red ? 400 : 950);
  setTimeout(function () { try { el.remove(); } catch (e) {} }, 1800);
})();
