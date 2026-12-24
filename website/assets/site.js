(() => {
  const cfg = window.ORQESTRA || {};
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Demo links and download buttons come from config.js
  $$("[data-demo]").forEach(a => { if (cfg.DEMO_URL) a.href = cfg.DEMO_URL; });
  const dlg = $("#dlg");
  $$("[data-download]").forEach(b => {
    if (cfg.DOWNLOAD_URL) { const a = document.createElement("a"); a.className = b.className; a.href = cfg.DOWNLOAD_URL; a.innerHTML = b.innerHTML; a.setAttribute("download", ""); b.replaceWith(a); }
    else b.addEventListener("click", () => { closeDrawer(); dlg.showModal(); });
  });
  if (cfg.DOWNLOAD_URL) $$("[data-soon]").forEach(s => s.remove());
  $("#dlg-x").addEventListener("click", () => dlg.close());
  $("#dlg-how").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

  // nav: solid after the hero, current section highlighted
  const nav = $("#nav");
  const setNav = () => nav.classList.toggle("solid", scrollY > 80);
  setNav(); addEventListener("scroll", () => requestAnimationFrame(setNav), { passive: true });
  const links = $$(".links a");
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(l => l.classList.toggle("on", l.getAttribute("href") === "#" + e.target.id)); }), { rootMargin: "-45% 0px -50% 0px" });
  ["features", "how", "security", "faq"].forEach(id => io.observe($("#" + id)));

  // mobile drawer
  const burger = $("#burger"), drawer = $("#drawer");
  function closeDrawer() { drawer.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); burger.setAttribute("aria-label", "Open menu"); document.body.style.overflow = ""; }
  burger.addEventListener("click", () => {
    const open = !drawer.classList.contains("open");
    drawer.classList.toggle("open", open); burger.setAttribute("aria-expanded", String(open)); burger.setAttribute("aria-label", open ? "Close menu" : "Open menu"); document.body.style.overflow = open ? "hidden" : "";
  });
  $$("#drawer a").forEach(a => a.addEventListener("click", closeDrawer));
  addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });
  burger.style.zIndex = 60; $(".nav-cta").style.position = "relative";

  // reveal once
  const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); rv.unobserve(e.target); } }), { threshold: .12 });
  $$(".rv").forEach(el => rv.observe(el));

  // device tilt flattens as you scroll
  const dev = $(".device");
  if (!reduce) {
    const tick = () => { const y = Math.min(scrollY, 520) / 520; dev.style.setProperty("--tilt", (8 - 8 * y) + "deg"); dev.style.setProperty("--lift", (-24 * y) + "px"); };
    tick(); addEventListener("scroll", () => requestAnimationFrame(tick), { passive: true });
  } else dev.style.setProperty("--tilt", "0deg");

  // showcase tabs
  const tabs = $$(".tab"), panes = $$(".pane"), imgs = $$("#shot img");
  function pick(i, focus) {
    tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    panes.forEach((p, k) => p.classList.toggle("on", k === i));
    imgs.forEach((m, k) => m.classList.toggle("on", k === i));
    if (focus) tabs[i].focus();
  }
  tabs.forEach((t, i) => { t.addEventListener("click", () => pick(i)); t.addEventListener("keydown", e => {
    if (e.key === "ArrowRight") { e.preventDefault(); pick((i + 1) % tabs.length, true); }
    if (e.key === "ArrowLeft") { e.preventDefault(); pick((i + tabs.length - 1) % tabs.length, true); } }); });
  // gentle autoplay until the visitor touches it
  let auto = null, cur = 0, touched = false;
  const show = $(".show");
  ["pointerdown", "keydown"].forEach(ev => $(".tabs").addEventListener(ev, () => { touched = true; clearInterval(auto); }));
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !touched && !reduce) { clearInterval(auto); auto = setInterval(() => { cur = (cur + 1) % tabs.length; pick(cur); }, 5500); }
    else clearInterval(auto);
  }), { threshold: .4 }).observe(show);

  // role tabs
  const rt = $$(".rtab"), rp = $$(".rpane");
  rt.forEach((t, i) => t.addEventListener("click", () => { rt.forEach((x, k) => x.setAttribute("aria-selected", String(k === i))); rp.forEach((p, k) => p.hidden = k !== i); }));

  // tagline: words light up as they cross the middle of the screen
  const tl = $("#tagline"), words = tl.textContent.trim().split(/\s+/);
  tl.innerHTML = words.map((w, i) => `<span class="w${/^(evidence|person|decision)/i.test(w) ? " acc" : ""}">${w}</span>`).join(" ");
  const ws = $$(".w", tl);
  if (reduce) ws.forEach(w => w.classList.add("on"));
  else {
    const upd = () => { const line = innerHeight * .62; ws.forEach(w => w.classList.toggle("on", w.getBoundingClientRect().top < line)); };
    upd(); addEventListener("scroll", () => requestAnimationFrame(upd), { passive: true }); addEventListener("resize", upd);
  }

  // copy buttons
  $$("[data-copy]").forEach(b => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.lastElementChild.textContent = "Copied"; } catch { b.lastElementChild.textContent = "Press Ctrl C"; }
    setTimeout(() => b.lastElementChild.textContent = "Copy", 1800);
  }));
})();
