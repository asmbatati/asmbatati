/* Abdulrahman S. Al-Batati — portfolio v8 (light, bilingual, multi-page).
   Router · static/animated hero · Home (journey path + research teaser) ·
   Research (interests map + robot architecture + publications DB) ·
   Projects (filterable showcase + patents + hardware + skills + repos) ·
   interactive interests Gallery · markdown blog · i18n. */

import { PROFILE, STATS, RESEARCH_STATS, SITEMAP, SHOWCASE, EVENTS, PROJECTS, ACTIVE_PROJECTS, JOURNEY, ROBOTS, PRINTS, PATENTS, SKILLS, REPOS, ORGS,
         TEACHING, QUALS, EDUCATION, PUBS, TAXONOMY, ARCH, RESEARCH_MAP, RESEARCH_PLATES, WEBWORK, WEBWORK_GROUPS, WEBWORK_STANDALONE,
         RESEARCH_NOTE, RESEARCH_NOTE_AR, MINDMAPS, I18N, IMG, PROJECT_JOURNEYS, JOURNEY_STAGES, FEATURED, GALLERY } from "./data.js?v=84";
import { renderGallery, openGalleryCat, openGalleryHub, mountHomeAssemblies, stopHomeAssemblies } from "./gallery.js?v=84";

const gsap = window.gsap, ST = window.ScrollTrigger;
gsap.registerPlugin(ST);
gsap.defaults({ ease: "expo.out", duration: 1 });

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = matchMedia("(pointer: coarse)").matches;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };

let lang = "en";
const T = () => I18N[lang];
const pick = (o, k) => (lang === "ar" ? (o[k + "_ar"] ?? o[k]) : o[k]);
const txEn = id => (TAXONOMY.find(t => t.id === id) || {})[lang] || id;
// scroll-trigger handles wired lazily per page — declared up here so the
// first applyLang() (which calls wireJourneyPath) never hits their TDZ.
let journeyST = null;

/* ── Lenis ── */
let lenis = null;
let curProject = null;   // the project whose panel is open (re-rendered on a language switch)
if (!reduced) {
  lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
  window.__lenis = lenis;
  lenis.on("scroll", ST.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ── cursor + magnetic ── */
if (!touch && !reduced) {
  const dot = $("#cursorDot"), ring = $("#cursorRing");
  let rx = -100, ry = -100;
  addEventListener("pointermove", e => { gsap.to(dot, { x: e.clientX, y: e.clientY, duration: 0.1, overwrite: "auto" }); rx = e.clientX; ry = e.clientY; }, { passive: true });
  gsap.ticker.add(() => { const x = gsap.getProperty(ring, "x"), y = gsap.getProperty(ring, "y"); gsap.set(ring, { x: x + (rx - x) * 0.16, y: y + (ry - y) * 0.16 }); });
  document.body.classList.add("hasCursor");
  window.__cursorBind = () => $$("a, button, .magnetic, .gItem, .flow-card, .cat-card, .ring-card, .article-card, .pub-row, .proj-card, .focus-card, .rm-card").forEach(e => {
    if (e.__cb) return; e.__cb = 1;
    e.addEventListener("pointerenter", () => ring.classList.add("on"));
    e.addEventListener("pointerleave", () => ring.classList.remove("on"));
  });
  addEventListener("load", () => setTimeout(() => $$(".magnetic").forEach(e => {
    e.addEventListener("pointermove", ev => { const r = e.getBoundingClientRect(); gsap.to(e, { x: (ev.clientX - r.left - r.width / 2) * 0.3, y: (ev.clientY - r.top - r.height / 2) * 0.3, duration: 0.4 }); });
    e.addEventListener("pointerleave", () => gsap.to(e, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1,0.4)" }));
  }), 400));
}

/* ════════════ ROUTER + block-curtain transition (2×5 blocks + drone flyby) ════════════ */
/* Where each page was left, for this visit only (18 Nov 2026): a page seen for the first
   time opens at the top, a page seen before opens where it was left. The jumps are instant
   on purpose: <html> has scroll-behavior: smooth, so a plain scrollTo(0, 0) only STARTED
   moving, and the ScrollTrigger.refresh() in the next frame recorded the old offset and
   put it back, which is why a new page could open at its bottom. */
const pageScroll = new Map();
let sectionJump = false;          // a [data-scroll] link is about to scroll Home itself
let pendingPost = null, pendingPub = null, pendingShow = null;   // what a featured card on Home opens on arrival
let homeAsmOn = false;              // the Home assembly viewer is running
// a featured card opens its item where it is, never at the page's remembered offset
const openFrom = (page, before) => { before?.(); sectionJump = true; setTimeout(() => { sectionJump = false; }, 3500); showPage(page); };
const jumpTo = y => { lenis?.resize?.(); lenis?.scrollTo(y, { immediate: true, force: true }); scrollTo({ top: y, behavior: "instant" }); };
function switchPage(name) {
  const prev = $(".page.active")?.id.slice(5);
  const revisit = pageScroll.has(name);
  if (prev && prev !== name) pageScroll.set(prev, scrollY);
  const target = sectionJump ? 0 : (pageScroll.get(name) ?? 0);
  $$(".page").forEach(p => p.classList.toggle("active", p.id === "page-" + name));
  $$("[data-nav]").forEach(a => a.classList.toggle("active", a.dataset.nav === name));
  jumpTo(0);
  if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
  // the blog keeps the post or list it was left on; it is rebuilt only on the first visit
  if (name === "articles" && pendingPost) { const p = pendingPost; pendingPost = null; (revisit ? Promise.resolve() : renderArticles()).then(() => openArticle(p)); }
  else if (name === "articles" && !revisit) renderArticles();
  if (prev === "home" && name !== "home") { stopHomeAssemblies(); homeAsmOn = false; }
  if (name === "gallery" && pendingShow) { const s = pendingShow; pendingShow = null; requestAnimationFrame(() => requestAnimationFrame(() => {
    if (openEmblem !== s) toggleShowcase(s); const p = $(`#em${s[0].toUpperCase()}${s.slice(1)}`); if (p) scrollToSection(p); })); }
  if (name === "research" && pendingPub) { const p = pendingPub; pendingPub = null; requestAnimationFrame(() => requestAnimationFrame(() => showPub(p))); }
  if (name === "gallery") galleryCtx();
  if (name === "gallery") wireFlow();
  if (name === "home") wireJourney();
  requestAnimationFrame(() => {
    ST.refresh(); revealIn("#page-" + name);
    if (sectionJump) return;
    jumpTo(target);
    // late layout (images, the gallery's 3D stages) can still clamp it: land once more
    if (target) setTimeout(() => { if (!sectionJump && Math.abs(scrollY - target) > 4) jumpTo(target); }, 250);
  });
}
let transBusy = false;
const BLOCK_STAGGER = { each: 0.05, from: "start", grid: [2, 5], axis: "x" };
function showPage(name) {
  if ($("#page-" + name)?.classList.contains("active")) return;
  const blocks = $$("#transition .block"), drone = $("#transDrone");
  if (reduced || !blocks.length || !window.gsap) { switchPage(name); return; }
  if (transBusy) return;
  transBusy = true;
  const t = $("#transition");
  t.style.display = "flex";
  gsap.set(blocks, { visibility: "visible", scaleY: 0 });
  // the drone crosses the whole screen while the curtain closes + reopens
  const rtl = document.documentElement.dir === "rtl";
  gsap.set(drone, { scaleX: rtl ? -1 : 1, opacity: 1 });
  gsap.fromTo(drone, { x: rtl ? "115vw" : "-15vw" }, { x: rtl ? "-15vw" : "115vw", duration: 1.5, ease: "power1.inOut" });
  gsap.fromTo(drone, { yPercent: -30 }, { yPercent: 30, duration: 0.38, yoyo: true, repeat: 3, ease: "sine.inOut" });
  // watchdog-protected: if rAF stalls (backgrounded tab), the switch still
  // happens and the curtain is cleared — navigation can never deadlock
  let switched = false, cleaned = false;
  const cleanup = () => {
    if (cleaned) return; cleaned = true;
    gsap.killTweensOf(blocks); gsap.killTweensOf(drone);
    gsap.set(blocks, { visibility: "hidden", scaleY: 0 });
    gsap.set(drone, { opacity: 0 });
    t.style.display = "none"; transBusy = false;
  };
  const doSwitch = () => {
    if (switched) return; switched = true;
    clearTimeout(coverWatch);
    switchPage(name);
    gsap.to(blocks, { scaleY: 0, duration: 0.5, stagger: BLOCK_STAGGER, ease: "power4.inOut", delay: 0.08, onComplete: cleanup });
    setTimeout(cleanup, 1400);                       // reveal watchdog
  };
  const coverWatch = setTimeout(doSwitch, 1300);     // cover watchdog
  gsap.to(blocks, { scaleY: 1, duration: 0.5, stagger: BLOCK_STAGGER, ease: "power4.inOut", onComplete: doSwitch });
}
$$("[data-nav]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); showPage(a.dataset.nav); closeMenu(); }));
$$("[data-scroll]").forEach(a => a.addEventListener("click", e => {
  e.preventDefault();
  if (!$("#page-home").classList.contains("active")) {
    sectionJump = true; setTimeout(() => { sectionJump = false; }, 3500);
    showPage("home");
    // showPage runs a ~1.3s curtain before switchPage swaps the page in. The old
    // requestAnimationFrame fired ~16ms later, while Home was still display:none —
    // so the target measured 0 and the scroll went nowhere. Wait for it to be real.
    const t0 = Date.now();
    (function waitForTarget() {
      const t = $(a.dataset.scroll);
      if (t && t.getBoundingClientRect().height > 0) return go(a.dataset.scroll);
      if (Date.now() - t0 < 3000) setTimeout(waitForTarget, 100);
    })();
  } else go(a.dataset.scroll);
  closeMenu();
  // scrollToSection verifies the scroll actually happened — Lenis's animated scrollTo
  // silently no-ops on the long pages (stale cached limit after a page switch).
  function go(sel) { const t = $(sel); if (t) scrollToSection(t); }
}));
// re-run reveals for the freshly shown page (elements were display:none, so triggers didn't fire)
function revealIn(pageSel) {
  $$(`${pageSel} .reveal`).forEach(e => { if (getComputedStyle(e).opacity === "0") gsap.to(e, { y: 0, opacity: 1, duration: 0.8 }); });
}

/* ════════════ RENDER (re-runnable) ════════════ */
function renderDynamic() {
  const statsW = $("#stats"); statsW.innerHTML = "";
  STATS.forEach(s => statsW.append(el("div", "stat", `<span class="stat-n">${s.n}</span><span class="stat-l">${pick(s, "label")}</span>`)));
  $("#langs").innerHTML = (lang === "ar" ? PROFILE.languages_ar : PROFILE.languages).map(l => `<span class="chip">${l}</span>`).join("");

  renderJourney();
  renderFeatured();
  renderSitemap();
  renderResearchStats();
  renderResearchMap();
  renderAreas();
  renderArch();
  renderMindmaps();
  renderShowcase();
  renderProjects();
  renderActiveProjects();
  renderWebwork();
  renderSectionIndex();

  // hardware flow gallery (rows drift with scroll)
  const flow = (sel, items) => {
    const g = $(sel); g.innerHTML = "";
    items.forEach((it, idx) => {
      const cap = pick(it, "cap");
      const f = el("figure", "flow-card");
      f.innerHTML = `<img src="${IMG(it.id, "w480")}" alt="${cap}" loading="lazy"><figcaption>${cap}</figcaption>`;
      f.addEventListener("click", () => openLightbox(items, idx));
      g.append(f);
    });
  };
  flow("#flowRobots", ROBOTS); flow("#flowPrints", [...PRINTS, PATENTS[0]].map(p => ({ id: p.id, cap: p.cap ?? p.title, cap_ar: p.cap_ar ?? p.title_ar })));

  // patents
  const pat = $("#patents"); pat.innerHTML = "";
  PATENTS.forEach(p => pat.append(el("article", "card patent", `<img src="${IMG(p.id, "w480")}" alt="${pick(p, "title")}" loading="lazy"><div><span class="tl-year">${p.year}</span><h3>${pick(p, "title")}</h3><p>${pick(p, "body")}</p></div>`)));

  // skills
  const sk = $("#skills"); sk.innerHTML = "";
  SKILLS.forEach(g => sk.append(el("div", "skill-group card", `<h4>${pick(g, "group")}</h4><div class="chips-wrap">` + (lang === "ar" ? g.items_ar : g.items).map(i => `<span class="chip">${i}</span>`).join("") + "</div>")));

  // repos
  // The standalone Open-source section left the Gallery page on 16 Aug 2026 — the
  // repos live inside the Software Pkgs gallery now. Guarded rather than deleted so
  // the block still works if the section is ever put back.
  const rp = $("#repos");
  if (rp) {
    rp.innerHTML = "";
    REPOS.forEach(r => { const a = el("a", "card repo"); a.href = r.url; a.target = "_blank"; a.rel = "noopener"; a.innerHTML = `<div class="repo-top"><span class="repo-name">${r.name}</span><span class="repo-star">★ ${r.stars}</span></div><p>${pick(r, "desc")}</p><span class="repo-lang">${r.lang}</span>`; rp.append(a); });
  }

  renderOrgs();
  renderTeaching();
  renderQuals();

  renderPubs();
  window.__cursorBind?.();
}

/* ── The path so far: education + career journey (Home) ── */
function renderJourney() {
  const tl = $("#journey"); if (!tl) return; tl.innerHTML = "";
  const kindLabel = { edu: T().j_edu, work: T().j_work, milestone: T().j_milestone, next: T().j_next };
  JOURNEY.forEach(j => {
    const n = el("article", `jrny-item j-${j.kind}`);
    n.innerHTML = `<span class="jrny-dot"></span><div class="jrny-card card">
      <div class="jrny-top"><span class="tl-year">${j.year}</span><span class="tl-tag j-tag-${j.kind}">${kindLabel[j.kind] || pick(j, "tag")}</span></div>
      <h3>${pick(j, "title")}</h3><p class="tl-org">${pick(j, "org")}</p><p class="tl-note">${pick(j, "note")}</p></div>`;
    tl.append(n);
  });
}

/* ── Teaching page ── */
function renderTeaching() {
  const stats = $("#teachStats");
  if (stats) { stats.innerHTML = ""; TEACHING.stats.forEach(s => stats.append(el("div", "tstat", `<span class="tstat-n">${s.n}</span><span class="tstat-l">${pick(s, "label")}</span>`))); }
  const card = c => `<article class="teach-card card"><div class="teach-when">${pick(c, "when")}</div>
    <div class="teach-body"><div class="teach-head"><h4>${c.code ? `<span class="teach-code">${c.code}</span> ` : ""}${pick(c, "title")}</h4></div>
    <p class="teach-org">${pick(c, "org")}</p><p class="teach-note">${pick(c, "note")}</p>
    <div class="teach-tags">${(c.tags || []).map(t => `<span>${t}</span>`).join("")}</div></div></article>`;
  const co = $("#teachCourses"); if (co) co.innerHTML = TEACHING.courses.map(card).join("");
  const ws = $("#teachWorkshops"); if (ws) ws.innerHTML = TEACHING.workshops.map(card).join("");
}

/* ── Qualifications page ── */
// #quals/msc and #quals/bsc land on these (deep links, 6 Dec 2026); read from the degree's
// English name so that an override from the editor keeps its anchor
function eduAnchor(e) { const d = e.deg || ""; return /^M\.Sc/.test(d) ? ' id="q-msc"' : /^B\.Sc/.test(d) ? ' id="q-bsc"' : ""; }
function renderQuals() {
  const stats = $("#qStats");
  if (stats) { stats.innerHTML = ""; QUALS.stats.forEach(s => stats.append(el("div", "tstat", `<span class="tstat-n">${s.n}</span><span class="tstat-l">${pick(s, "label")}</span>`))); }
  // Course lists expand on click via native <details> — keyboard and screen-reader
  // behaviour comes free, and there is no open/closed state to keep in sync on re-render.
  // A course is either a plain string or { name, grade }.
  const courseList = list => `<ul class="q-courses">${list.map(c => {
    const name = typeof c === "string" ? c : pick(c, "name");
    const grade = typeof c === "string" ? "" : (c.grade || "");
    // `head: true` marks a group divider (the Masterclass phases) rather than a course,
    // so it doesn't read as an ungraded subject in the list.
    if (c && c.head) return `<li class="q-phase">${name}</li>`;
    return `<li><span>${name}</span>${grade ? `<b>${grade}</b>` : ""}</li>`;
  }).join("")}</ul>`;
  const expander = (list, count) => list && list.length
    ? `<details class="q-more"><summary>${count ?? list.length} ${T().q_courses}</summary>${courseList(list)}</details>` : "";

  // Only render the CV block when a file is actually configured — never a dead link.
  const cvHost = $("#qCv");
  if (cvHost) cvHost.innerHTML = PROFILE.cv
    ? `<div class="q-cv card"><div><h3>${T().q_cv}</h3><p class="teach-org">${PROFILE.name}</p></div>
         <a class="q-cv-btn magnetic" href="${PROFILE.cv}" download>${T().q_cv_get}</a></div>` : "";

  const edu = $("#qEdu");
  if (edu) edu.innerHTML = EDUCATION.map(e => `<article class="teach-card card"${eduAnchor(e)}><div class="teach-when">${pick(e, "when")}</div>
    <div class="teach-body"><div class="teach-head"><h4>${pick(e, "deg")}</h4></div>
    <p class="teach-org">${pick(e, "org")}</p>${pick(e, "extra") ? `<p class="teach-note">${pick(e, "extra")}</p>` : ""}
    ${expander(e.courses)}</div></article>`).join("");
  const certs = $("#qCerts");
  if (certs) certs.innerHTML = QUALS.certs.map(c => `<article class="card cert">
    <span class="cert-year">${c.year}</span><h4>${c.title}</h4><p class="teach-org">${pick(c, "org")}</p>
    <div class="teach-tags">${c.skills.map(s => `<span>${s}</span>`).join("")}</div>
    ${expander(c.courses)}</article>`).join("");
  const progs = $("#qPrograms");
  if (progs) progs.innerHTML = QUALS.programs.map(p => `<article class="card prog">
    <div class="prog-top"><h4>${p.title}</h4><span class="prog-n">${p.n} ${T().q_courses}</span></div>
    <p class="teach-org">${p.org}</p>
    ${expander(p.items, p.n)}</article>`).join("");
  const aw = $("#qAwards");
  if (aw) aw.innerHTML = QUALS.awards.map(a => `<div class="award-row card">
    <span class="teach-when">${a.year}</span><div><h4>${pick(a, "title")}</h4><p class="teach-org">${pick(a, "org")}</p></div></div>`).join("");
}

/* ── Organizations (Projects page) ── */
function renderOrgs() {
  const og = $("#orgs"); if (!og) return; og.innerHTML = "";
  ORGS.forEach(o => {
    const c = el("article", "card org");
    // Not every affiliation is a GitHub org — the fellowship, KFUPM and the
    // calisthenics group have no handle and no repo URL. Rendering "@null" and a
    // dead link is worse than showing nothing, so both are conditional and the
    // relationship (`tie`) takes the handle's place.
    const badge = o.handle ? `<span class="org-handle">@${o.handle}</span>`
                           : `<span class="org-tie">${pick(o, "tie")}</span>`;
    const links = [
      o.url ? `<a href="${o.url}" target="_blank" rel="noopener">${T().org_follow}</a>` : "",
      o.site ? `<a href="${o.site}" target="_blank" rel="noopener">${T().org_site}</a>` : "",
    ].filter(Boolean).join("");
    c.innerHTML = `<div class="org-top"><span class="org-name">${o.name}</span>${badge}</div>
      ${o.handle ? `<p class="org-tie-line">${pick(o, "tie")}</p>` : ""}
      <p class="org-role">${pick(o, "role")}</p><p class="org-desc">${pick(o, "desc")}</p>
      ${links ? `<div class="org-links">${links}</div>` : ""}`;
    og.append(c);
  });
}

/* ── Home research teaser cards → Research page ── */
/* ── Site map (Home) ──
   Replaced the old research teaser, which only linked to one page. Buttons rather than
   anchors: navigation goes through the router, and an href would fight it. */
function renderSitemap() {
  const host = $("#siteMap"); if (!host) return; host.innerHTML = "";
  SITEMAP.forEach((s, i) => {
    if (!$("#page-" + s.nav)) return;              // a removed page drops out of the map
    const c = el("button", "sm-card");
    c.type = "button";
    c.innerHTML = `<span class="sm-n">${String(i + 1).padStart(2, "0")}</span>
      <h3>${pick(s, "title")}</h3><p>${pick(s, "desc")}</p><span class="sm-go">→</span>`;
    c.addEventListener("click", () => showPage(s.nav));
    host.append(c);
  });
  window.__cursorBind?.();
}

/* ── Featured (Home, 18 Nov 2026) ──
   Six groups in the owner's order: research (each paper opens a card of its own), projects
   (their panels and journeys), designs (the assembly viewer itself), modeling (simulation
   clips that play in place), sites (screenshots, opening the live site) and media (the photo
   door and the newest posts). The picks live in FEATURED (data.js). */
const escH = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function renderFeatured() {
  const host = $("#featured"); if (!host) return;
  const t = T();
  stopHomeAssemblies(); homeAsmOn = false;
  host.innerHTML = "";
  const group = (key, page, items, slot, lead) => {
    const go = typeof page === "function" ? page : () => showPage(page);
    if (!items.length) { slot?.remove(); return null; }
    const g = el("div", "ft-group ft-" + key);
    g.innerHTML = `<div class="ft-head"><h3>${t["ft_" + key]}</h3><button type="button" class="ft-all">${t.ft_all} →</button></div>${lead ? `<p class="ft-lead">${lead}</p>` : ""}`;
    g.querySelector(".ft-all").addEventListener("click", go);
    const row = el("div", "ft-row"); items.forEach(c => row.append(c)); g.append(row);
    slot ? slot.replaceWith(g) : host.append(g);
    return g;
  };
  const inner = (img, kicker, title, text, extra = "") =>
    `${img ? `<span class="ft-img"><img src="${img}" alt="" loading="lazy"></span>` : ""}
     <span class="ft-body"><span class="ft-kick">${escH(kicker)}</span><b>${escH(title)}</b>${text ? `<span class="ft-txt">${escH(text)}</span>` : ""}${extra}</span>`;
  const card = (img, kicker, title, text, onClick, extra) => {
    const c = el("button", "ft-card" + (img ? "" : " ft-text")); c.type = "button";
    c.innerHTML = inner(img, kicker, title, text, extra); c.addEventListener("click", onClick); return c;
  };
  const link = (img, kicker, title, text, href, extra) => {
    const a = el("a", "ft-card"); a.href = href; a.target = "_blank"; a.rel = "noopener";
    a.innerHTML = inner(img, kicker, title, text, extra); return a;
  };

  // 1. research: the paper's own status badge, never a stronger one
  const pubs = FEATURED.research.map(r => [PUBS.find(p => p.title.startsWith(r.q)), r.img]).filter(([p]) => p);
  group("research", "research", pubs.map(([p, img]) => card(IMG(img, "w480"), `${p.venue.split(",")[0]} · ${p.year}`, p.title, pick(p, "role"),
    () => openPaperCard(p, img), `<span class="pub-badge st-${p.status}">${ST_LABEL(p.status)}</span>`)));

  // 2. projects
  const projs = FEATURED.projects.map(id => PROJECTS.find(p => p.id === id) || ACTIVE_PROJECTS.find(p => p.id === id)).filter(Boolean);
  group("projects", "projects", projs.map(p => card(IMG(p.cover || p.id, "w480"),
    [pick(p, "kind") || pick(p, "state"), p.year].filter(Boolean).join(" · "), pick(p, "title"), "", () => openProject(p))));

  // 3. designs: the assembly viewer, started when it comes into view, only while Home shows
  const dg = el("div", "ft-asm");
  const g3 = group("designs", () => openFrom("gallery", () => openGalleryCat("design")), [dg], null, t.ft_designs_lead);
  if (g3) {
    const io = new IntersectionObserver(es => {
      if (!es.some(x => x.isIntersecting) || homeAsmOn || !$("#page-home").classList.contains("active") || !dg.isConnected) return;
      homeAsmOn = true; dg.innerHTML = "";
      mountHomeAssemblies(dg, { pick, t: T, lang, reduced, lightbox: () => {}, webwork: () => {} });
      requestAnimationFrame(() => ST.refresh());
    }, { rootMargin: "200px" });
    io.observe(dg);
  }

  // 4. modeling: clips play in place, poster first, nothing loaded until asked
  const runs = GALLERY.physsim.runs || [];
  group("modeling", () => openFrom("gallery", () => openGalleryCat("physsim")), FEATURED.modeling.map(m => {
    if (m.href) return link(IMG(m.id, "w480"), pick(m, "kick"), pick(m, "name"), pick(m, "note"), m.href);
    const r = runs.find(x => x.id === m.run); if (!r) return null;
    const c = el("figure", "ft-card ft-vid");
    c.innerHTML = `<span class="ft-img"><video src="${r.src}" poster="${IMG(r.id, "w960")}" controls muted playsinline preload="none"></video></span>
      <figcaption class="ft-body"><span class="ft-kick">${escH(t.ft_modeling)}</span><b>${escH(pick(r, "name"))}</b><span class="ft-txt">${escH(pick(r, "note"))}</span></figcaption>`;
    return c;
  }).filter(Boolean));

  // 5. sites: a screenshot of each, opening the live site (a contribution says so in its tag)
  group("sites", () => openFrom("gallery", () => openGalleryCat("software")), FEATURED.sites.map(id => WEBWORK.find(w => w.id === id)).filter(Boolean)
    .map(w => link(IMG("site-" + w.id, "w480"), pick(w, "tag"), pick(w, "title"), pick(w, "blurb"), w.live, `<span class="ft-go">${t.ft_visit}</span>`)));

  // 6. media: four cards, each opening in place (the posts card takes the newest post's cover)
  const media = FEATURED.media.map(m => {
    const c = card(m.img ? IMG(m.img, "w480") : null, t.ft_media, pick(m, "t"), pick(m, "d"), () => openMedia(m));
    if (m.kind === "posts") loadPosts().then(ps => { if (ps[0]?.cover && c.isConnected && !c.querySelector(".ft-img")) {
      c.classList.remove("ft-text"); c.insertAdjacentHTML("afterbegin", `<span class="ft-img"><img src="${ps[0].cover}" alt="" loading="lazy"></span>`); } });
    return c;
  });
  group("media", () => openFrom("gallery", () => { openGalleryHub(); pendingShow = "photos"; }), media);
  window.__cursorBind?.();
}

/* One card modal for Home's featured items (18 Nov 2026): a paper, or one of the four media
   views. Escape, the backdrop or ✕ closes it; the lightbox opens above it. */
function cardModal() {
  let m = $("#paperCard");
  if (!m) {
    m = el("div", "pc-modal"); m.id = "paperCard"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
    m.setAttribute("data-lenis-prevent", "");
    document.body.append(m);
    m.addEventListener("click", e => { if (e.target === m || e.target.closest(".pc-close")) closePaperCard(); });
    addEventListener("keydown", e => { if (e.key === "Escape" && m.classList.contains("active") && !lb.classList.contains("active")) closePaperCard(); });
  }
  return m;
}
function showCard(html, wide) {
  const m = cardModal(), t = T();
  m.innerHTML = `<article class="pc-card${wide ? " pc-wide" : ""}" ${lang === "ar" ? 'dir="rtl"' : ""}>
    <button class="pc-close" type="button" aria-label="${t.pc_close}">✕</button>${html}</article>`;
  m.classList.add("active"); document.body.style.overflow = "hidden"; lenis?.stop();
  const c = m.querySelector(".pc-card"); c.scrollTop = 0;
  m.querySelector(".pc-close").focus({ preventScroll: true });
  return c;
}
function closePaperCard() {
  const m = $("#paperCard"); if (!m) return;
  m.classList.remove("active"); m.querySelectorAll("video").forEach(v => v.pause());
  if (panel.classList.contains("active")) return;
  document.body.style.overflow = ""; lenis?.start();
}
function openPaperCard(p, img) {
  const t = T();
  const rank = p.rank ? `<span class="pub-rank">${p.rank}${p.impact ? ` · IF ${p.impact}` : ""}</span>` : "";
  const c = showCard(`${img ? `<img class="pc-fig" src="${IMG(img, "w960")}" alt="">` : ""}
      <span class="ft-kick">${escH(p.type)} · ${escH(p.venue)} · ${escH(p.date || p.year)}</span>
      <h3 dir="ltr">${escH(p.title)}</h3>
      <div class="pc-badges"><span class="pub-badge st-${p.status}">${ST_LABEL(p.status)}</span>${rank}<span class="pc-role">${t.pc_authors}: ${escH(pick(p, "role"))}</span></div>
      <p class="pc-abs">${escH(pick(p, "abstract"))}</p>
      <div class="pub-tags">${(p.tags || []).map(x => `<span>${escH(x)}</span>`).join("")}</div>
      <div class="pc-links">
        ${p.doi ? `<a class="btn btn-primary" href="${p.doi}" target="_blank" rel="noopener">${t.pc_doi}</a>` : ""}
        ${p.project ? `<a class="btn btn-ghost" href="${p.project}" target="_blank" rel="noopener">${t.pc_page}</a>` : ""}
        ${p.bibtex ? `<button class="btn btn-ghost pc-bib" type="button">${t.pub_copy}</button>` : ""}
        <button class="btn btn-ghost pc-list" type="button">${t.pc_list}</button>
      </div>`);
  c.querySelector(".pc-bib")?.addEventListener("click", e => { navigator.clipboard?.writeText(p.bibtex); e.target.textContent = t.pub_copied; });
  c.querySelector(".pc-list").addEventListener("click", () => { closePaperCard(); openFrom("research", () => { pendingPub = p; }); });
}
function openMedia(m) {
  const t = T(), head = `<span class="ft-kick">${t.ft_media}</span><h3>${escH(pick(m, "t"))}</h3>`;
  if (m.kind === "photos") {
    const items = [...ROBOTS, ...PRINTS];
    // a clip's caption is the one its project's journey gives it
    const caps = new Map();
    Object.values(PROJECT_JOURNEYS).forEach(j => Object.values(j.stages || {}).forEach(s => (s.media || []).forEach(x => { if (x.vid) caps.set(x.vid, x); })));
    const vids = FEATURED.videos.map(v => caps.get(v)).filter(Boolean);
    const c = showCard(`${head}<h4 class="md-sub">${t.md_photos}</h4>
      <div class="md-grid">${items.map((x, i) => `<button type="button" class="md-ph" data-i="${i}"><img src="${IMG(x.id, "w480")}" alt="" loading="lazy"><span>${escH(pick(x, "cap"))}</span></button>`).join("")}</div>
      ${vids.length ? `<h4 class="md-sub">${t.md_videos}</h4><div class="md-vids">${vids.map(v => `<figure><video src="${v.vid}" poster="${IMG(v.poster, "w960")}" controls muted playsinline preload="none"></video><figcaption>${escH(pick(v, "cap"))}</figcaption></figure>`).join("")}</div>` : ""}`, true);
    c.querySelectorAll(".md-ph").forEach(b => b.addEventListener("click", () => openLightbox(items, +b.dataset.i)));
  } else if (m.kind === "events") {
    const rows = g => EVENTS.items.filter(i => i.g === g.id).sort((a, b) => (b.year || 0) - (a.year || 0));
    const press = (EVENTS.coverage || []).filter(x => x.url);
    bindEventPhotos(showCard(`${head}${EVENTS.groups.map(g => { const r = rows(g); return r.length ? `<h4 class="md-sub">${escH(pick(g, "label"))}</h4>
      <ul class="md-list">${r.map(i => `<li><span class="md-yr">${i.year || t.ev_undated}</span><span><b>${escH(pick(i, "title"))}</b> — ${escH(pick(i, "what"))}${i.place ? ` · ${escH(pick(i, "place"))}` : ""}${i.img ? `<button type="button" class="ev-ph" data-img="${i.img}" aria-label="${escH(pick(i, "cap"))}"><img src="${IMG(i.img, "w480")}" alt="" loading="lazy"></button>` : ""}</span></li>`).join("")}</ul>` : ""; }).join("")}
      ${press.length ? `<h4 class="md-sub">${t.ev_press}</h4><ul class="md-list">${press.map(x => `<li><span class="md-yr">${x.year || ""}</span><span><a href="${x.url}" target="_blank" rel="noopener">${escH(pick(x, "title"))} ↗</a> · ${escH(pick(x, "outlet"))}</span></li>`).join("")}</ul>` : ""}`, true));
  } else if (m.kind === "awards") {
    showCard(`${head}<div class="gaw-grid">${QUALS.awards.map(a => `<article class="gaw-card"><span class="gaw-year">${a.year}</span><b>${escH(pick(a, "title"))}</b><p>${escH(pick(a, "org"))}</p></article>`).join("")}</div>`, true);
  } else if (m.kind === "posts") {
    loadPosts().then(posts => {
      const list = posts.slice(0, FEATURED.blog);
      const c = showCard(`${head}<div class="ft-row md-posts">${list.map((a, i) => `<button type="button" class="ft-card" data-i="${i}">
          ${a.cover ? `<span class="ft-img"><img src="${a.cover}" alt="" loading="lazy"></span>` : ""}
          <span class="ft-body"><span class="ft-kick">${a.date} · ${a.read} ${t.art_min}</span><b>${escH(pick(a, "title"))}</b><span class="ft-txt">${escH(pick(a, "excerpt"))}</span></span></button>`).join("")}</div>`, true);
      c.querySelectorAll(".md-posts .ft-card").forEach(b => b.addEventListener("click", () => readPostInCard(list[+b.dataset.i], m)));
    });
  }
}
// a post read inside the card; a live figure comes as a still copy, its ids removed so the
// blog's own copy (which the language switch looks up by id) is never doubled
async function readPostInCard(a, m) {
  const t = T(), file = (lang === "ar" && a.file_ar) || a.file, rtl = lang === "ar" ? a.file_ar : a.lang === "ar";
  let body = "";
  try { body = DOMPurify.sanitize(marked.parse(await (await fetch(`posts/${file}`, { cache: "no-cache" })).text())); }
  catch { body = `<p>${t.art_empty}</p>`; }
  const c = showCard(`<button type="button" class="md-back">${t.md_back}</button>
    <div class="article-full md-article" ${rtl ? 'dir="rtl"' : ""}><h1>${escH(pick(a, "title"))}</h1><div class="a-meta">${a.date} · ${a.read} ${t.art_min}</div>
    ${a.cover ? `<img class="pc-fig" src="${a.cover}" alt="">` : ""}<div class="a-content">${body}</div></div>`, true);
  if (a.embed) {
    const src = document.getElementById(a.embed), content = c.querySelector(".a-content");
    const slot = [...content.querySelectorAll("p")].find(p => p.textContent.trim() === "{{figure}}");
    if (src) { const k = src.cloneNode(true); k.removeAttribute("id"); k.querySelectorAll("[id]").forEach(n => n.removeAttribute("id")); k.classList.add("a-figure"); slot ? slot.replaceWith(k) : content.append(k); }
    else slot?.remove();
  }
  c.querySelector(".md-back").addEventListener("click", () => openMedia(m));
}
// a paper in the list: find its row, open the abstract, and bring it into view
function showPub(p) {
  const find = () => $$("#pubBody .pub-row").find(r => r.querySelector(".pub-title")?.textContent === p.title);
  let row = find();
  if (!row) { pubFilter.q = ""; $("#pubSearch").value = ""; ["taxo", "type", "year", "status"].forEach(k => { pubFilter[k] = "all"; }); renderPubs(); row = find(); }
  if (!row) return;
  row.nextElementSibling?.classList.add("open");
  row.classList.add("ft-flash"); setTimeout(() => row.classList.remove("ft-flash"), 2400);
  scrollToSection(row);
}

/* ── Research highlights ──
   The publication count is derived from PUBS (published + accepted) so it can never
   disagree with the table below it. Scholar figures are a dated snapshot and say so. */
function renderResearchStats() {
  const host = $("#researchStats"); if (!host) return; host.innerHTML = "";
  const pubCount = PUBS.filter(p => p.status === "published" || p.status === "accepted").length;
  RESEARCH_STATS.items.forEach(it => {
    const n = it.key === "pubs" ? String(pubCount) : it.n;
    host.append(el("div", "rs-item", `<span class="rs-n">${n}</span><span class="rs-l">${pick(it, "label")}</span>`));
  });
  const foot = el("p", "rs-foot",
    `${T().rs_asof} ${pick(RESEARCH_STATS, "asof")} · <a href="${RESEARCH_STATS.scholar}" target="_blank" rel="noopener">${T().rs_scholar}</a>`);
  // avoid stacking a new footnote on every re-render (language toggle re-runs this). Remove the old ones first: the new
  // one goes right after the stats, before them, so keeping the last kept the old language's footnote.
  host.parentElement.querySelectorAll(".rs-foot").forEach(n => n.remove());
  host.after(foot);
}

/* ── Gallery page: the Photos / Awards emblems ──
   The flat "Gallery" band became one of these, so the page reads as emblems you
   open rather than three sections you scroll past. Opening one closes the other;
   clicking the open one closes it. Awards render from QUALS.awards — the same list
   the Qualifications page uses, presented differently rather than duplicated. */
function renderShowcase() {
  const row = $("#emblemRow"); if (!row) return; row.innerHTML = "";
  SHOWCASE.forEach(s => {
    const b = el("button", "em-card",
      `<span class="em-ring"><img src="${s.img}" alt="" loading="lazy"></span>
       <b>${pick(s, "label")}</b><span class="em-tease">${pick(s, "tease")}</span>
       <span class="em-cta">${T().sh_open} →</span>`);
    b.addEventListener("click", () => toggleShowcase(s.id));
    row.append(b);
  });
  const aw = $("#galAwards");
  if (aw) aw.innerHTML = QUALS.awards.map(a =>
    `<article class="gaw-card"><span class="gaw-year">${a.year}</span>
     <b>${pick(a, "title")}</b><p>${pick(a, "org")}</p></article>`).join("");
  renderEvents();
  syncShowcase();
}

/* Events, expos and press. Grouped, and inside a group sorted newest first with the
   entries whose year was never recorded last — those show "year to confirm" rather
   than a guess, because an invented date on a CV-grade list is worse than a gap. */
function renderEvents() {
  const host = $("#galEvents"); if (!host) return;
  const t = T();
  const rows = g => EVENTS.items.filter(i => i.g === g)
    .sort((a, b) => (b.year || 0) - (a.year || 0));
  host.innerHTML = EVENTS.groups.map(g => {
    const items = rows(g.id);
    if (!items.length) return "";
    return `<section class="ev-group">
      <header class="ev-head"><h3>${pick(g, "label")}</h3>
        <span class="ev-n">${items.length} ${t.ev_count}</span>
        <p>${pick(g, "note")}</p></header>
      <ol class="ev-list">` + items.map(i => `
        <li class="ev-item${i.year ? "" : " ev-nodate"}">
          <span class="ev-year">${i.year || "—"}</span>
          <div class="ev-body">
            <b>${pick(i, "title")}</b>
            <p>${pick(i, "what")}${i.place ? ` · <span class="ev-place">${pick(i, "place")}</span>` : ""}${i.org ? ` · ${pick(i, "org")}` : ""}</p>
            ${i.year ? "" : `<span class="ev-flag">${t.ev_undated}</span>`}
          </div>
          ${i.img ? `<button type="button" class="ev-ph" data-img="${i.img}" aria-label="${escH(pick(i, "cap"))}"><img src="${IMG(i.img, "w480")}" alt="" loading="lazy"></button>` : ""}
        </li>`).join("") + `</ol></section>`;
  }).join("") + `
    <section class="ev-group">
      <header class="ev-head"><h3>${t.ev_press}</h3></header>
      ${EVENTS.coverage.length
        ? `<ol class="ev-list">` + EVENTS.coverage.map(c => `
            <li class="ev-item"><span class="ev-year">${c.year || "—"}</span>
              <div class="ev-body"><b>${c.url ? `<a href="${c.url}" target="_blank" rel="noopener">${pick(c, "title")}</a>` : pick(c, "title")}</b>
                <p>${pick(c, "outlet") || ""}</p></div></li>`).join("") + `</ol>`
        : `<p class="ev-empty">${t.ev_press_soon}</p>`}
    </section>`;
  bindEventPhotos(host);
}

// an event's photo opens in the lightbox, on the Gallery page and in Home's events card
function bindEventPhotos(root) {
  root.querySelectorAll(".ev-ph").forEach(b => b.addEventListener("click", () => {
    const it = EVENTS.items.find(x => x.img === b.dataset.img);
    if (it) openLightbox([{ id: it.img, cap: it.cap, cap_ar: it.cap_ar }], 0);
  }));
}

let openEmblem = null;
function syncShowcase() {
  const cards = $$("#emblemRow .em-card");
  SHOWCASE.forEach((s, i) => {
    const panel = $(`#em${s.id[0].toUpperCase()}${s.id.slice(1)}`);
    const on = openEmblem === s.id;
    if (panel) panel.hidden = !on;
    cards[i]?.classList.toggle("on", on);
    const cta = cards[i]?.querySelector(".em-cta");
    if (cta) cta.textContent = on ? T().sh_close : `${T().sh_open} →`;
  });
}
function toggleShowcase(id) {
  openEmblem = openEmblem === id ? null : id;
  syncShowcase();
  if (!openEmblem) return;
  const panel = $(`#em${id[0].toUpperCase()}${id.slice(1)}`);
  if (window.gsap && !reduced) gsap.from(panel, { opacity: 0, y: 20, duration: 0.55, ease: "expo.out" });
  // The rows were measured while hidden, so both the drift tween and every
  // ScrollTrigger on the page need re-measuring now that the panel has height.
  if (id === "photos") wireFlow();
  requestAnimationFrame(() => ST.refresh());
}

/* ── Mind maps (Blog page) ──
   A card is openable only when the entry carries a `file`; the rest render the
   typographic tile and say so, because an entry whose artwork is still a .drawio
   in the vault must not ship as a broken image (the showcase learned this once
   already — see webCard). Published ones open in the shared lightbox, which is
   why they are collected into their own array: ←/→ steps between diagrams. */
function renderMindmaps() {
  const host = $("#mindMaps"); if (!host) return; host.innerHTML = "";
  const openable = MINDMAPS.filter(m => m.file).map(m => ({ src: m.file, cap: m.title, cap_ar: m.title_ar }));
  MINDMAPS.forEach(m => {
    const card = el("article", "mm-card" + (m.file ? "" : " mm-pending"));
    const tags = (lang === "ar" ? m.tags_ar : m.tags) || [];
    // padding-top reserves the diagram's own aspect ratio so the grid doesn't
    // reflow as the SVGs stream in.
    card.innerHTML = `
      <div class="mm-shot" style="padding-top:${(m.h / m.w * 100).toFixed(2)}%">
        <span class="mm-tile" aria-hidden="true"><b>${pick(m, "title")}</b><i>${m.file ? "SVG" : T().mm_soon}</i></span>
        ${m.file ? `<img src="${m.file}" alt="${pick(m, "title")}" loading="lazy" onerror="this.remove()">` : ""}
      </div>
      <div class="mm-body">
        <h3>${pick(m, "title")}</h3>
        <p>${pick(m, "note")}</p>
        <div class="mm-foot">
          <div class="mm-tags">${tags.map(t => `<span>${t}</span>`).join("")}</div>
          ${m.file ? `<a class="mm-full" href="${m.file}" target="_blank" rel="noopener">${T().mm_full}</a>` : ""}
        </div>
      </div>`;
    if (m.file) {
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      const open = e => {
        if (e.target.closest(".mm-full")) return;   // the link opens the raw file instead
        openLightbox(openable, openable.findIndex(o => o.src === m.file));
      };
      card.addEventListener("click", open);
      card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(e); } });
    }
    host.append(card);
  });
  window.__cursorBind?.();
}

/* ── Research areas, illustrated (engraved plates) ── */
function renderAreas() {
  const host = $("#areasGrid"); if (!host) return; host.innerHTML = "";
  RESEARCH_PLATES.forEach(p => host.append(el("article", "area-card",
    `<div class="area-plate"><img src="img/research/w480/${p.img}.webp" alt="${pick(p, "title")}" loading="lazy"></div>
     <div class="area-body"><h3>${pick(p, "title")}</h3><p>${pick(p, "note")}</p></div>`)));
}

/* ── Web & product work: websites I've built ──
   Rendered as colour-coded blocks (Personal · Tools · Project pages) from
   WEBWORK_GROUPS, with WEBWORK_STANDALONE cards pulled out below them as a wide
   callout. Grouping is layout only — see the note above WEBWORK_GROUPS in data.js. */
function webCard(w) {
  const card = el("article", "web-card");
  // Repo links are owner-only. admin.js adds body.is-owner once a signed-in
  // session matching OWNER is confirmed, then re-renders. Visitors get the live
  // link and nothing else — several of these repos are private and would 404 for
  // them anyway. (The URLs still sit in this public data.js; this hides the links,
  // it is not a secret store.)
  const owner = document.body.classList.contains("is-owner");
  const link = w.live || (owner ? w.repo : null);
  // Cover art is optional: the typographic tile renders behind the image, and the
  // image deletes itself if there's no img/webwork/w480/<id>.webp. Without this a
  // new entry ships a broken image, since the src is derived from the entry id.
  const cover = w.id === "self"
    ? `<img src="img/w960/hero-generated.webp" alt="${pick(w, "title")}" loading="lazy">`
    : `<span class="web-tile" aria-hidden="true"><b>${pick(w, "title")}</b><i>${pick(w, "tag")}</i></span>
       <img src="img/webwork/w480/${w.id}.webp" alt="${pick(w, "title")}" loading="lazy" onerror="this.remove()">`;
  const links = [
    w.live ? `<a href="${w.live}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${T().web_live}</a>` : "",
    (owner && w.repo) ? `<a href="${w.repo}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${T().web_repo}</a>` : "",
  ].filter(Boolean).join("");
  // `note` flags an access caveat (e.g. a sign-in wall) so a visitor isn't sent
  // to a door they can't open.
  const note = w.note ? `<span class="web-note">${pick(w, "note")}</span>` : "";
  card.innerHTML = `<div class="web-cover">${cover}<span class="web-tag">${pick(w, "tag")}</span></div>
    <div class="web-body"><h3>${pick(w, "title")}</h3><p>${pick(w, "blurb")}</p>
      <div class="web-tech">${w.tech.map(t => `<span>${t}</span>`).join("")}</div>
      <div class="web-links">${links || `<span class="web-nolink">local · not deployed</span>`}${note}</div></div>`;
  if (link) { card.style.cursor = "pointer"; card.addEventListener("click", () => window.open(link, "_blank", "noopener")); }
  return card;
}

function renderWebwork() {
  const host = $("#webGrid"); if (!host) return; host.innerHTML = "";
  const byId = new Map(WEBWORK.map(w => [w.id, w]));
  const placed = new Set(WEBWORK_STANDALONE);

  const block = (g, items) => {
    const sec = el("section", `web-block wb-${g.id}`);
    sec.innerHTML = `<header class="wb-head">
        <span class="wb-dot" aria-hidden="true"></span>
        <h3>${pick(g, "label")}</h3>
        <span class="wb-count">${items.length}</span>
        ${pick(g, "note") ? `<p class="wb-note">${pick(g, "note")}</p>` : ""}
      </header>`;
    const grid = el("div", "web-grid");
    items.forEach(w => grid.append(webCard(w)));
    sec.append(grid);
    return sec;
  };

  WEBWORK_GROUPS.forEach(g => {
    const items = g.ids.map(id => byId.get(id)).filter(Boolean);
    items.forEach(w => placed.add(w.id));
    if (items.length) host.append(block(g, items));
  });

  // Safety net: an entry added to WEBWORK but not to any group still renders.
  const rest = WEBWORK.filter(w => !placed.has(w.id));
  if (rest.length) host.append(block({ id: "more", label: T().web_more, label_ar: T().web_more, note: "", note_ar: "" }, rest));

  // Standalone: the local-only builds get a wide callout with a real CTA button
  // rather than a card in the grid — nobody can visit them, so the ask is the point.
  WEBWORK_STANDALONE.map(id => byId.get(id)).filter(Boolean).forEach(w => {
    const sec = el("section", "web-standalone");
    sec.innerHTML = `<div class="ws-inner">
        <span class="web-tag ws-tag">${pick(w, "tag")}</span>
        <h3>${pick(w, "title")}</h3>
        <p>${pick(w, "blurb")}</p>
        <div class="web-tech">${w.tech.map(t => `<span>${t}</span>`).join("")}</div>
        ${w.cta ? `<a class="ws-cta magnetic" href="${w.cta}">${T().web_contact}</a>` : ""}
      </div>`;
    host.append(sec);
  });
}

/* ── Projects-page section index ──
   The showcase used to sit seven sections down, so a visitor had to scroll the whole
   page to discover it existed. This puts every section on screen immediately and lets
   them pick one. Labels reuse each section's existing eyebrow key, so nothing new
   needs translating. */
const PAGE_SECTIONS = [
  { sel: "#active-sec", key: "eb_active" },
  { sel: "#projects", key: "eb_finished" },
  { sel: "#patents-sec", key: "eb_patents" },
];
/* Lenis's animated scrollTo silently does nothing on the long pages: after an SPA page
   switch its cached dimensions are stale (it reported limit 3403 for a 10469px document),
   and even after resize() the animated path never advances — only `immediate` lands.
   So: try the smooth scroll, then verify and hard-land if the page didn't actually move.
   A navigation button that quietly does nothing is worse than one that jumps. */
function scrollToSection(t) {
  const y = Math.max(0, t.getBoundingClientRect().top + scrollY - 70);
  if (!lenis) { scrollTo({ top: y, behavior: "smooth" }); return; }
  lenis.resize?.();
  lenis.scrollTo(y, { duration: 1 });
  setTimeout(() => { if (Math.abs(scrollY - y) > 24) lenis.scrollTo(y, { immediate: true }); }, 700);
}

function renderSectionIndex() {
  const host = $("#secIndex"); if (!host) return; host.innerHTML = "";
  PAGE_SECTIONS.forEach((s, i) => {
    if (!$(s.sel)) return;                       // section removed → chip disappears too
    const b = el("button", "sec-chip");
    b.type = "button";
    b.innerHTML = `<span class="sc-n">${String(i + 1).padStart(2, "0")}</span><span class="sc-l">${T()[s.key] || s.key}</span>`;
    b.addEventListener("click", () => { const t = $(s.sel); if (t) scrollToSection(t); });
    host.append(b);
  });
}

/* ════════════ RESEARCH-INTERESTS MAP (Ramy-style overlapping fields) ════════════ */
const RM_POS = {
  tl: { card: [24, 34, 300, 150], circle: [340, 250], link: [324, 150] },
  tr: { card: [636, 34, 300, 150], circle: [620, 250], link: [636, 150] },
  bl: { card: [24, 436, 300, 150], circle: [340, 372], link: [324, 470] },
  br: { card: [636, 436, 300, 150], circle: [620, 372], link: [636, 470] },
};
function renderResearchMap() {
  const host = $("#researchMap"); if (!host) return;
  const HUB = [480, 310], R = 200;
  const circles = RESEARCH_MAP.domains.map(d => {
    const [cx, cy] = RM_POS[d.pos].circle;
    return `<circle class="rm-circle" id="rmc-${d.id}" cx="${cx}" cy="${cy}" r="${R}" style="--c:${d.color}"/>`;
  }).join("");
  const links = RESEARCH_MAP.domains.map(d => {
    const [lx, ly] = RM_POS[d.pos].link;
    return `<line class="rm-link" id="rml-${d.id}" x1="${HUB[0]}" y1="${HUB[1]}" x2="${lx}" y2="${ly}"/>`;
  }).join("");
  const hub = `<foreignObject x="${HUB[0] - 92}" y="${HUB[1] - 62}" width="184" height="124">
      <div xmlns="http://www.w3.org/1999/xhtml" class="rm-hub"><b>${pick(RESEARCH_MAP.center, "label")}</b><span>${pick(RESEARCH_MAP.center, "sub")}</span></div>
    </foreignObject>`;
  const cards = RESEARCH_MAP.domains.map(d => {
    const [x, y, w, h] = RM_POS[d.pos].card;
    const chips = (lang === "ar" ? d.topics_ar : d.topics).map(t => `<span>${t}</span>`).join("");
    return `<foreignObject x="${x}" y="${y}" width="${w}" height="${h}">
      <div xmlns="http://www.w3.org/1999/xhtml" class="rm-card" data-dom="${d.id}" style="--c:${d.color}">
        <b>${pick(d, "label")}</b><div class="rm-chips">${chips}</div></div></foreignObject>`;
  }).join("");
  host.innerHTML = `<svg viewBox="0 0 960 620" class="rm-svg" role="img" aria-label="${pick(RESEARCH_MAP.center, "label")}">
    <g class="rm-circles">${circles}</g><g class="rm-links">${links}</g>${hub}${cards}</svg>`;

  const cap = $("#rmCaption");
  const reset = () => { cap.textContent = T().rm_hint; cap.classList.remove("on"); host.querySelectorAll(".rm-circle,.rm-card,.rm-link").forEach(e => e.classList.remove("dim", "hi")); };
  RESEARCH_MAP.domains.forEach(d => {
    const card = host.querySelector(`.rm-card[data-dom="${d.id}"]`);
    const enter = () => {
      cap.innerHTML = `<b style="color:${d.color}">${pick(d, "label")}:</b> ${pick(d, "work")}`;
      cap.classList.add("on");
      host.querySelectorAll(".rm-circle").forEach(c => c.classList.toggle("dim", c.id !== `rmc-${d.id}`));
      host.querySelector(`#rmc-${d.id}`).classList.add("hi");
      host.querySelector(`#rml-${d.id}`).classList.add("hi");
    };
    card.addEventListener("pointerenter", enter);
    host.querySelector(`#rmc-${d.id}`).addEventListener("pointerenter", enter);
    card.addEventListener("click", enter);
  });
  host.addEventListener("pointerleave", reset);
  reset();

  // platform chips
  const plat = $("#rmPlatforms"); if (plat) {
    plat.innerHTML = `<span class="rm-plabel">${T().rm_platforms}</span>` +
      RESEARCH_MAP.platforms.map(p => `<span class="rm-pchip">${pick(p, "label")}</span>`).join("");
  }
  // mobile stacked version (SVG hidden < 720px)
  const mob = $("#rmMobile"); if (mob) {
    mob.innerHTML = `<div class="rm-hub-m"><b>${pick(RESEARCH_MAP.center, "label")}</b><span>${pick(RESEARCH_MAP.center, "sub")}</span></div>` +
      RESEARCH_MAP.domains.map(d => `<div class="rm-mcard" style="--c:${d.color}"><b>${pick(d, "label")}</b>
        <div class="rm-chips">${(lang === "ar" ? d.topics_ar : d.topics).map(t => `<span>${t}</span>`).join("")}</div>
        <p>${pick(d, "work")}</p></div>`).join("");
  }
}

/* ════════════ PROJECTS showcase (filterable grid) ════════════ */
let projCat = "all";
/* ── Active research projects ──
   No cover images — these are funded research tracks, so the card leads with the
   facts that matter for one: who leads it, what funds it, where it stands. */
function renderActiveProjects() {
  const grid = $("#activeGrid"); if (!grid) return; grid.innerHTML = "";
  ACTIVE_PROJECTS.forEach(p => {
    const c = el("article", "ap-card");
    const row = (label, val) => val ? `<div class="ap-row"><dt>${label}</dt><dd>${val}</dd></div>` : "";
    c.innerHTML = `
      <div class="ap-head"><h3>${pick(p, "title")}</h3><span class="ap-state">${pick(p, "state")}</span></div>
      <p class="ap-blurb">${pick(p, "blurb")}</p>
      <dl class="ap-meta">
        ${row(T().ap_lead, pick(p, "lead"))}
        ${row(T().ap_org, pick(p, "org"))}
        ${row(T().ap_aim, pick(p, "aim"))}
        ${row(T().ap_out, pick(p, "out"))}
        ${row(T().ap_next, pick(p, "next"))}
        ${row(T().ap_fund, pick(p, "fund"))}
      </dl>
      <div class="ap-tech">${(p.tech || []).map(t => `<span>${t}</span>`).join("")}</div>`
      + (PROJECT_JOURNEYS[p.id] ? `<button class="db-journey ap-journey">${T().j_open}</button>` : "");
    // an active project with a written journey opens it in the project panel (18 Nov 2026)
    c.querySelector(".ap-journey")?.addEventListener("click", () => openProject(p));
    grid.append(c);
  });
  window.__cursorBind?.();
}

const PROJ_CATS = () => [["all", T().proj_all], ["aerial", T().proj_aerial], ["ground", T().proj_ground], ["sensor", T().proj_sensor], ["mech", T().proj_mech], ["research", T().proj_research], ["software", T().proj_software]];
function renderProjects() {
  const fr = $("#projFilter"); if (!fr) return; fr.innerHTML = "";
  PROJ_CATS().filter(([v]) => v === "all" || PROJECTS.some(p => p.cat === v)).forEach(([v, label]) => {
    const b = el("button", "proj-chip" + (projCat === v ? " on" : ""), label);
    b.addEventListener("click", () => { projCat = v; renderProjects(); });
    fr.append(b);
  });
  const grid = $("#projGrid"); grid.innerHTML = "";
  PROJECTS.filter(p => projCat === "all" || p.cat === projCat).forEach(p => {
    const c = el("article", "proj-card");
    c.innerHTML = `<div class="proj-cover"><img src="${IMG(p.id, "w480")}" alt="${pick(p, "title")}" loading="lazy"><span class="proj-cat">${pick(p, "kind")}</span></div>
      <div class="proj-body"><div class="proj-top"><h3>${pick(p, "title")}</h3><span class="proj-year">${p.year}</span></div>
        <p>${pick(p, "blurb")}</p><span class="proj-open">${T().proj_view} →</span></div>`;
    c.addEventListener("click", () => openProject(p));
    grid.append(c);
  });
  window.__cursorBind?.();
}

/* ════════════ ROBOTICS ARCHITECTURE (closed-loop model) ════════════ */
function renderArch() {
  const host = $("#arch"); if (!host) return;
  const N = ARCH.nodes;
  const box = {
    semantic: [64, 96, 222, 84], spatial: [64, 200, 222, 84], stateest: [64, 304, 222, 84],
    task: [636, 96, 210, 84], motion: [636, 200, 210, 84], control: [636, 304, 210, 84],
    world: [356, 108, 210, 280], super: [866, 96, 128, 292],
    sensors: [64, 430, 222, 84], actuators: [636, 430, 210, 84], env: [64, 556, 782, 64],
  };
  const fo = id => {
    const b = box[id], n = N[id];
    const cls = `arch-node ${n.col}${n.mine ? " mine" : ""}`;
    return `<foreignObject x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}">`
      + `<div xmlns="http://www.w3.org/1999/xhtml" class="${cls}">`
      + (n.mine ? `<span class="arch-dot" title="${T().stack_mine}"></span>` : "")
      + `<span class="arch-n-label">${pick(n, "label")}</span>`
      + `<span class="arch-n-sub">${pick(n, "sub")}</span></div></foreignObject>`;
  };
  const path = (d, cls) => `<path d="${d}" class="${cls}" fill="none"/>`;
  const bands = [["delib", 92, 138], ["react", 196, 242], ["reflex", 300, 346]];
  const stripes = bands.map(([id, y]) => `<rect x="58" y="${y}" width="790" height="92" rx="12" class="arch-band ${id}"/>`).join("");
  const timing = bands.map(([id, y, cy], i) => {
    const bd = ARCH.bands[i];
    return `<foreignObject x="2" y="${cy - 24}" width="54" height="48"><div xmlns="http://www.w3.org/1999/xhtml" class="arch-time"><b>${pick(bd, "label")}</b><span>${bd.rate}</span></div></foreignObject>`;
  }).join("");
  const flow = [
    "M175,556 L175,514", "M175,430 L175,388", "M175,304 L175,284", "M175,200 L175,180",
    "M741,180 L741,200", "M741,284 L741,304", "M741,388 L741,430", "M741,514 L741,556",
  ].map(d => path(d, "arch-flow")).join("");
  const share = ["M286,138 L356,138", "M286,242 L356,242", "M566,138 L636,138", "M566,242 L636,242"].map(d => path(d, "arch-share")).join("");
  const emerg = path("M286,258 L320,258 L320,410 L600,410 L600,346 L636,346", "arch-emerg");
  const propr = path("M741,514 L741,536 L336,536 L336,346 L286,346", "arch-react");
  const sup = ["M846,138 L866,138", "M846,242 L866,242", "M846,346 L866,346"].map(d => path(d, "arch-super")).join("");
  const nodes = Object.keys(box).map(fo).join("");
  const labels = `<text x="175" y="80" class="arch-coltitle">${T().arch_perc}</text>`
    + `<text x="741" y="80" class="arch-coltitle">${T().arch_cog}</text>`;
  const svg = `<svg viewBox="0 0 1000 660" class="arch-svg" role="img" aria-label="${T().arch_aria}">
    <defs>
      <marker id="ar-flow" markerWidth="9" markerHeight="9" refX="6.5" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" class="m-flow"/></marker>
      <marker id="ar-share" markerWidth="8" markerHeight="8" refX="5.5" refY="2.6" orient="auto"><path d="M0,0 L6,2.6 L0,5.2 Z" class="m-share"/></marker>
      <marker id="ar-react" markerWidth="8" markerHeight="8" refX="5.5" refY="2.6" orient="auto"><path d="M0,0 L6,2.6 L0,5.2 Z" class="m-react"/></marker>
      <marker id="ar-emerg" markerWidth="9" markerHeight="9" refX="6.5" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" class="m-emerg"/></marker>
      <marker id="ar-sup" markerWidth="8" markerHeight="8" refX="5.5" refY="2.6" orient="auto"><path d="M0,0 L6,2.6 L0,5.2 Z" class="m-sup"/></marker>
    </defs>
    ${stripes}${timing}${labels}
    <g class="g-flow">${flow}</g><g class="g-share">${share}</g>
    <g class="g-react">${propr}</g><g class="g-emerg">${emerg}</g><g class="g-sup">${sup}</g>
    <text x="455" y="404" class="arch-edgelabel emerg">${ARCH.legend[3][lang === "ar" ? "label_ar" : "label"]}</text>
    <text x="455" y="530" class="arch-edgelabel">${ARCH.legend[2][lang === "ar" ? "label_ar" : "label"]}</text>
    ${nodes}
  </svg>`;
  const legend = `<div class="arch-legend">` + ARCH.legend.map(l =>
    `<span class="le-${l.id}"><i></i>${l[lang === "ar" ? "label_ar" : "label"]}</span>`).join("")
    + `<span class="le-mine"><i></i>${T().stack_legend_mine}</span></div>`;
  host.innerHTML = svg + legend;
  const sim = $("#archSim"); if (sim) sim.textContent = pick(ARCH, "sim");
  const cards = $("#archCards"); if (cards) {
    const order = ["semantic", "spatial", "stateest", "motion", "task", "control", "super", "sensors"];
    cards.innerHTML = order.filter(k => N[k] && N[k].mine).map(k => {
      const n = N[k];
      return `<article class="arch-card"><h4>${pick(n, "label")}</h4>`
        + `<p class="arch-card-work">${pick(n, "work")}</p>`
        + `<div class="arch-papers">${(n.papers || []).map(p => `<span>${p}</span>`).join("")}</div></article>`;
    }).join("");
  }
}

/* ════════════ PUBLICATIONS DATABASE ════════════ */
const ST_LABEL = s => ({ published: T().st_published, accepted: T().st_accepted, review: T().st_review, progress: T().st_progress }[s] || s);
const ST_ORDER = { published: 0, accepted: 1, review: 2, progress: 3 };
const CONTRIB = p => {
  const r = (p.role || "").toLowerCase();
  if (/equal/.test(r)) return { key: "equal", label: T().role_equal };
  if (/1st|first|lead/.test(r)) return { key: "first", label: T().role_first };
  return { key: "co", label: T().role_co };
};
let pubFilter = { taxo: "all", type: "all", year: "all", status: "all", q: "", sort: null, dir: 1 };

/* ── Unpublished work is owner-only ──
   Papers still under review or in progress are not public: a visitor sees neither the
   rows nor the status options that would filter to them (leaving the options in would
   just produce a conspicuously empty table). The owner sees everything, flagged, and
   can still edit them through the admin editor, which reads PUBS directly.
   admin.js sets body.is-owner from a confirmed OWNER session and re-renders. */
const PUB_OWNER_ONLY = ["review", "progress"];
const isOwnerView = () => document.body.classList.contains("is-owner");
const visiblePubs = () => isOwnerView() ? PUBS : PUBS.filter(p => !PUB_OWNER_ONLY.includes(p.status));
function renderTaxo() {
  const row = $("#taxoRow"); row.innerHTML = "";
  TAXONOMY.forEach(tx => { const b = el("button", "taxo" + (pubFilter.taxo === tx.id ? " on" : ""), tx[lang]); b.addEventListener("click", () => { pubFilter.taxo = tx.id; renderTaxo(); renderPubs(); }); row.append(b); });
}
function buildSelects() {
  const pool = visiblePubs();                    // year/type options must not leak hidden rows either
  const ys = [...new Set(pool.map(p => p.year))].sort((a, b) => b - a);
  $("#pubYear").innerHTML = `<option value="all">${T().pubdb_allyears}</option>` + ys.map(y => `<option value="${y}">${y}</option>`).join("");
  $("#pubYear").value = pubFilter.year;
  const tps = [...new Set(pool.map(p => p.type))];
  $("#pubType").innerHTML = `<option value="all">${T().pubdb_alltype}</option>` + tps.map(t => `<option value="${t}">${t}</option>`).join("");
  $("#pubType").value = pubFilter.type;
  const sts = [["all", T().pubdb_allstatus], ["published", T().st_published], ["accepted", T().st_accepted],
    ...(isOwnerView() ? [["review", T().st_review], ["progress", T().st_progress]] : [])];
  $("#pubStatus").innerHTML = sts.map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
  // a stale filter (e.g. owner picked "review", then signed out) would show nothing
  if (!sts.some(([v]) => v === pubFilter.status)) pubFilter.status = "all";
  $("#pubStatus").value = pubFilter.status;
  $("#pubSearch").placeholder = T().pubdb_search;
}
function renderPubs() {
  renderTaxo(); buildSelects();
  const body = $("#pubBody"); body.innerHTML = "";
  let rows = visiblePubs().map((p, i) => ({ p, i })).filter(({ p }) =>
    (pubFilter.taxo === "all" || p.taxo === pubFilter.taxo) &&
    (pubFilter.type === "all" || p.type === pubFilter.type) &&
    (pubFilter.year === "all" || String(p.year) === pubFilter.year) &&
    (pubFilter.status === "all" || p.status === pubFilter.status) &&
    (!pubFilter.q || (p.title + " " + p.venue + " " + p.tags.join(" ")).toLowerCase().includes(pubFilter.q)));
  if (pubFilter.sort) {
    const key = pubFilter.sort;
    rows.sort((a, b) => { const x = a.p[key] ?? "", y = b.p[key] ?? ""; return (x > y ? 1 : x < y ? -1 : 0) * pubFilter.dir; });
  } else {
    rows.sort((a, b) => (ST_ORDER[a.p.status] - ST_ORDER[b.p.status]) || (b.p.year - a.p.year) || (a.i - b.i));
  }
  rows.forEach(({ p }) => {
    const tr = el("tr", "pub-row");
    const rankBadge = p.rank ? `<span class="pub-rank">${p.rank}${p.impact ? ` · IF ${p.impact}` : ""}</span>` : (p.impact ? `<span class="pub-rank">IF ${p.impact}</span>` : "—");
    const ci = CONTRIB(p);
    tr.innerHTML = `<td><div class="pub-title">${p.title}</div><div class="pub-venue">${p.venue}</div><div class="pub-tags"><span class="pub-area">${txEn(p.taxo)}</span>${p.tags.map(t => `<span>${t}</span>`).join("")}</div></td>
      <td><span class="pub-contrib c-${ci.key}">${ci.label}</span></td>
      <td>${p.type}</td>
      <td><span class="pub-badge st-${p.status}">${ST_LABEL(p.status)}</span></td>
      <td>${rankBadge}</td>
      <td>${p.year}</td>
      <td class="pub-links">${p.doi ? `<a class="pub-doi" href="${p.doi}" target="_blank" rel="noopener" onclick="event.stopPropagation()">DOI ↗</a>` : "—"}</td>
      <td class="pub-links">${p.project ? `<a class="pub-proj" href="${p.project}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${T().pub_page}</a>` : "—"}</td>`;
    const ab = el("tr", "pub-abstract");
    const bib = p.bibtex ? `<button class="pub-bibtex-btn">${T().pub_copy}</button><pre class="pub-bibtex">${p.bibtex.replace(/</g, "&lt;")}</pre>` : "";
    ab.innerHTML = `<td colspan="8"><div class="inner"><p>${pick(p, "abstract")}</p>${bib}</div></td>`;
    tr.addEventListener("click", () => ab.classList.toggle("open"));
    if (p.bibtex) ab.querySelector(".pub-bibtex-btn").addEventListener("click", e => { e.stopPropagation(); navigator.clipboard?.writeText(p.bibtex); e.target.textContent = T().pub_copied; setTimeout(() => e.target.textContent = T().pub_copy, 1500); });
    body.append(tr); body.append(ab);
  });
  $("#pubCount").textContent = `${rows.length} ${T().pubdb_count}`;
  $("#researchNote").textContent = lang === "ar" ? RESEARCH_NOTE_AR : RESEARCH_NOTE;
}
$("#pubSearch").addEventListener("input", e => { pubFilter.q = e.target.value.toLowerCase().trim(); renderPubs(); });
$("#pubYear").addEventListener("change", e => { pubFilter.year = e.target.value; renderPubs(); });
$("#pubType").addEventListener("change", e => { pubFilter.type = e.target.value; renderPubs(); });
$("#pubStatus").addEventListener("change", e => { pubFilter.status = e.target.value; renderPubs(); });
$$("#pubdb th[data-sort]").forEach(th => th.addEventListener("click", () => { const k = th.dataset.sort; if (pubFilter.sort === k) pubFilter.dir *= -1; else { pubFilter.sort = k; pubFilter.dir = k === "year" ? -1 : 1; } renderPubs(); }));

/* ════════════ INTERESTS GALLERY (page #gallery) ════════════ */
function galleryCtx() {
  // `webwork` is passed in rather than imported by gallery.js: the showcase renderer
  // lives here, gallery.js is imported BY this module, and a cycle to reach one
  // function is not worth it.
  renderGallery({ pick, t: T, lang, reduced, lightbox: (items, idx) => openLightbox(items, idx), webwork: renderWebwork,
    hasJourney: id => !!PROJECT_JOURNEYS[id], openProject: id => { const p = PROJECTS.find(x => x.id === id); if (p) openProject(p); } });
}

/* ════════════ BLOG (markdown posts) ════════════ */
let POSTS = null;
async function loadPosts() {
  if (POSTS) return POSTS;
  // no-cache (revalidate, don't skip the cache) — the index carries no ?v=, so a
  // returning reader would otherwise keep an old copy and never see a new post.
  try { POSTS = await (await fetch("posts/posts.json", { cache: "no-cache" })).json(); }
  catch { POSTS = []; }
  POSTS.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return POSTS;
}
/* Posts whose figure is live DOM (SVG diagram / plate grid) declare `embed: "<id>"`
   in posts.json. The node is MOVED out of #postEmbeds into the article body — never
   cloned, because renderAreas/renderArch look it up by id on every language toggle.
   So it has to be put back before anything clears #articleRead, or it is destroyed. */
function stashEmbeds() {
  const holder = $("#postEmbeds"); if (!holder) return;
  $$(".post-embed").forEach(n => { if (n.parentElement !== holder) { n.classList.remove("a-figure"); holder.append(n); } });
}
function mountEmbed(id) {
  const node = document.getElementById(id), content = $("#articleRead .a-content");
  if (!node || !content) return;
  node.classList.add("a-figure");
  // marked wraps the bare {{figure}} line in its own <p>; swap that for the figure so
  // the post can place it mid-article. No marker → the figure lands at the end.
  const slot = [...content.querySelectorAll("p")].find(p => p.textContent.trim() === "{{figure}}");
  if (slot) slot.replaceWith(node); else content.append(node);
}

async function renderArticles() {
  const grid = $("#articlesGrid"), read = $("#articleRead");
  stashEmbeds();
  OPEN_POST = null;
  read.style.display = "none"; read.innerHTML = ""; grid.style.display = "";
  const mm = $("#mindmaps-sec"); if (mm) mm.style.display = "";
  grid.innerHTML = "";
  const posts = await loadPosts();
  if (!posts.length) { grid.innerHTML = `<div class="articles-empty">${T().art_empty}</div>`; return; }
  posts.forEach(a => {
    const card = el("article", "article-card");
    card.innerHTML = `${a.cover ? `<img class="article-cover" src="${a.cover}" alt="" loading="lazy">` : ""}
      <div class="article-body" ${a.lang === "ar" ? 'dir="rtl"' : ""}>
        <div class="article-meta"><span>${a.date}</span><span class="dot"></span><span>${a.read} ${T().art_min}</span></div>
        <h3>${pick(a, "title")}</h3><p>${pick(a, "excerpt") || ""}</p>
        <div class="article-tags">${(a.tags || []).map(t => `<span>${t}</span>`).join("")}</div>
      </div>`;
    card.addEventListener("click", () => openArticle(a));
    grid.append(card);
  });
  window.__cursorBind?.();
}
let OPEN_POST = null;
async function openArticle(a) {
  const grid = $("#articlesGrid"), read = $("#articleRead");
  OPEN_POST = a; stashEmbeds();
  grid.style.display = "none"; read.style.display = "";
  // a reading view should be a reading view — the mind-map band comes back on exit
  const mm = $("#mindmaps-sec"); if (mm) mm.style.display = "none";
  // A post can ship a translated body as `file_ar`; without one the original is served
  // in both languages (the chrome around it still follows the UI language).
  const file = (lang === "ar" && a.file_ar) || a.file;
  const rtl = lang === "ar" ? a.file_ar : a.lang === "ar";
  let body = "";
  try {
    const md = await (await fetch(`posts/${file}`, { cache: "no-cache" })).text();
    body = DOMPurify.sanitize(marked.parse(md));
  } catch { body = `<p>${T().art_empty}</p>`; }
  read.innerHTML = `<div class="article-full" ${rtl ? 'dir="rtl"' : ""}><span class="a-back">${T().art_back}</span>
    <h1>${pick(a, "title")}</h1><div class="a-meta">${a.date} · ${a.read} ${T().art_min}</div>
    ${a.cover ? `<img class="article-cover" style="border-radius:14px;margin-bottom:2rem" src="${a.cover}" alt="">` : ""}
    <div class="a-content">${body}</div></div>`;
  if (a.embed) mountEmbed(a.embed);
  read.querySelector(".a-back").addEventListener("click", () => { renderArticles(); lenis?.scrollTo(0, { immediate: true }); scrollTo(0, 0); });
  lenis?.scrollTo(0, { immediate: true }); scrollTo(0, 0);
  requestAnimationFrame(() => ST.refresh());
}

/* ════════════ STATIC i18n + lang ════════════ */
function applyStatic() {
  const t = T();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  $$("[data-i18n]").forEach(e => { const k = e.dataset.i18n; if (t[k] != null) e.textContent = t[k]; });
  $$("[data-i18n-ph]").forEach(e => { const k = e.dataset.i18nPh; if (t[k]) e.placeholder = t[k]; });
  $("#year").textContent = new Date().getFullYear();
}
function applyLang() {
  applyStatic(); renderDynamic();
  const active = $(".page.active")?.id.replace("page-", "");
  // Re-open the post being read instead of dumping the reader back to the grid —
  // posts with a `file_ar` body swap language in place.
  if (active === "articles") { const open = OPEN_POST; open ? openArticle(open) : renderArticles(); }
  if (active === "gallery") galleryCtx();
  if (active === "gallery") wireFlow();
  if (active === "home") wireJourney();
  if (curProject && panel.classList.contains("active")) openProject(curProject);
  paintVisits();
  requestAnimationFrame(() => ST.refresh());
}
$("#langToggle").addEventListener("click", () => { lang = lang === "en" ? "ar" : "en"; applyLang(); });

$("#cEmail").href = "mailto:" + PROFILE.email; $("#cEmail").textContent = PROFILE.email;
$("#cGithub").href = PROFILE.links.github; $("#cLinkedin").href = PROFILE.links.linkedin; $("#cScholar").href = PROFILE.links.scholar;

applyLang();

/* ── Visitor count (18 Nov 2026) ──
   One Supabase function, public.portfolio_visit(), keeps two totals and nothing else: a
   browser counts once as a visitor (a flag in its localStorage) and once per session as a
   visit. No IP, user agent or id leaves the page. The table itself is closed to the public
   key; only the function writes it. Local previews read the totals without adding to them,
   and any failure leaves the footer as it was. */
var VISITS = null;   // var: applyLang() runs above this line and calls paintVisits()
function paintVisits() {
  const v = $("#visits"); if (!v || !VISITS) return;
  const n = Number(VISITS.visitors || 0).toLocaleString(lang === "ar" ? "ar-SA" : "en-US");
  v.textContent = ` · ${n} ${T().vc_visitors}`;
  v.title = `${T().vc_title} ${new Date(VISITS.since).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { day: "numeric", month: "long", year: "numeric" })}`;
  v.hidden = false;
}
(function countVisit() {
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === "file:";
  const get = (s, k) => { try { return s.getItem(k); } catch { return "1"; } };       // storage off: never count
  const set = (s, k) => { try { s.setItem(k, "1"); } catch {} };
  const newVisitor = !local && !get(localStorage, "pf-visitor"), newVisit = !local && !get(sessionStorage, "pf-visit");
  fetch("https://pvconwkeshzoovchvzqm.supabase.co/rest/v1/rpc/portfolio_visit", {
    method: "POST", headers: { apikey: "sb_publishable_P2yIjpSw7vCSm8uWhkKixw_ZGbdB7jJ", "Content-Type": "application/json" },
    body: JSON.stringify({ new_visitor: newVisitor, new_visit: newVisit }),
  }).then(r => r.ok ? r.json() : null).then(d => {
    if (!d) return;
    if (newVisitor) set(localStorage, "pf-visitor");
    if (newVisit) set(sessionStorage, "pf-visit");
    VISITS = d; paintVisits();
  }).catch(() => {});
})();

/* ── owner-editable content: merge cloud overrides over data.js, then re-render;
   mount the (hidden) editor. Dynamic-imported + best-effort, so a Supabase/CDN
   failure can never break the public site. ── */
const rerender = () => { applyLang(); requestAnimationFrame(() => ST.refresh()); };
import("./admin.js?v=84").then(m => { m.initContent(rerender); m.mountAdmin(rerender); }).catch(e => console.warn("[admin] disabled:", e));

/* ════════════ MOTION ════════════ */
addEventListener("load", () => {
  const tl = gsap.timeline();
  tl.to("#loader", { yPercent: -100, duration: reduced ? 0 : 0.9, ease: "power4.inOut", delay: reduced ? 0 : 0.4 }).set("#loader", { display: "none" })
    .from(".hero-art img", { scale: 1.06, duration: 1.6, ease: "power2.out" }, "<")
    .from(".hero-kicker", { y: 18, opacity: 0 }, "<0.1")
    .from(".hero-title .line", { yPercent: 115, stagger: 0.1, duration: 1.1 }, "<0.05")
    .from(".hero-sub", { y: 18, opacity: 0 }, "<0.4")
    .from(".hero-cta-row", { y: 18, opacity: 0 }, "<0.15")
    .from(".navbar", { y: -24, opacity: 0 }, "<");
});
$$(".reveal").forEach(e => gsap.from(e, { y: reduced ? 0 : 40, opacity: 0, duration: 1.0, scrollTrigger: { trigger: e, start: "top 88%" } }));

// hero video: self-removes until vid/hero.mp4 ships (the still stays underneath)
const heroVid = $(".hero-vid");
if (heroVid) {
  if (reduced) heroVid.remove();
  else heroVid.addEventListener("error", () => heroVid.remove(), { once: true });
}
if (!reduced) gsap.to(".hero-art img, .hero-vid", { yPercent: 10, ease: "none", scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: 0.4 } });

/* ── journey vertical timeline: the fill tip tracks the 62%-viewport line exactly,
   so it stays in sync with the scroll; dots light when the tip passes them ── */
function wireJourney() {
  const fill = $("#jrnyFill"), track = $("#jrny"); if (!fill || !track) return;
  const dots = $$("#journey .jrny-dot");
  if (reduced) { fill.style.height = "100%"; dots.forEach(d => d.classList.add("on")); return; }
  journeyST?.kill();
  journeyST = ST.create({
    trigger: track, start: "top 62%", end: "bottom 62%", scrub: true,
    onUpdate: s => {
      const px = s.progress * track.clientHeight;
      fill.style.height = px.toFixed(1) + "px";
      dots.forEach(d => d.classList.toggle("on", d.closest(".jrny-item").offsetTop + 14 <= px));
    },
    onRefresh: s => { fill.style.height = (s.progress * track.clientHeight).toFixed(1) + "px"; },
  });
}
wireJourney();

/* ── photo rows: real horizontal scrolling ──
   These used to be transform-driven: a scrub-linked GSAP tween slid `x` as the
   section passed the viewport. Three things were wrong with that. The travel was
   computed from the row's overflow but capped by however much page scroll the
   section happened to occupy, so the last cards were simply unreachable; a
   transform is not scroll, so there was nothing to swipe; and once the rows moved
   into a collapsed panel the measurement ran against zero height.
   Now each row is its own scroll container — native wheel, trackpad, touch and
   keyboard all work — with drag-to-pan and arrow buttons on top. */
function wireFlow() {
  $$(".flow-row").forEach(row => {
    // `rev` starts at the far end so the two rows sit visually offset, the way the
    // opposing drift used to look.
    if (row.classList.contains("rev") && !row.__seeded && row.scrollWidth > row.clientWidth) {
      row.__seeded = true;
      row.scrollLeft = document.documentElement.dir === "rtl" ? -row.scrollWidth : row.scrollWidth;
    }
    const lane = row.closest(".flow-lane");
    const sync = () => {
      if (!lane) return;
      // RTL scrollLeft runs negative in Chrome, so compare against the extremes
      const max = row.scrollWidth - row.clientWidth;
      const at = Math.abs(row.scrollLeft);
      lane.classList.toggle("at-start", at < 4);
      lane.classList.toggle("at-end", at > max - 4);
      lane.classList.toggle("no-scroll", max < 4);
    };
    if (!row.__wired) {
      row.__wired = true;
      let down = false, sx = 0, sl = 0, moved = 0;
      row.addEventListener("pointerdown", e => {
        if (e.button) return;
        down = true; sx = e.clientX; sl = row.scrollLeft; moved = 0;
      });
      row.addEventListener("pointermove", e => {
        if (!down) return;
        const dx = e.clientX - sx;
        if (Math.abs(dx) > 4) { moved = Math.abs(dx); row.scrollLeft = sl - dx; row.classList.add("dragging"); }
      });
      const up = () => { down = false; row.classList.remove("dragging"); };
      row.addEventListener("pointerup", up);
      row.addEventListener("pointercancel", up);
      row.addEventListener("pointerleave", up);
      // A drag that ends over a card must not also open the lightbox.
      row.addEventListener("click", e => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);
      row.addEventListener("scroll", sync, { passive: true });
      lane?.querySelectorAll(".flow-arrow").forEach(btn =>
        btn.addEventListener("click", () => {
          const step = (row.querySelector(".flow-card")?.getBoundingClientRect().width || 300) + 16;
          row.scrollBy({ left: btn.classList.contains("prev") ? -step * 2 : step * 2, behavior: reduced ? "instant" : "smooth" });
        }));
    }
    sync();
  });
}

/* ── project panel + lightbox ── */
const panel = $("#projPanel");
function openProject(p) { $("#ppImg").src = IMG(p.cover || p.id, "w1600"); $("#ppImg").alt = pick(p, "title"); $("#ppKind").textContent = [pick(p, "kind"), p.year].filter(Boolean).join(" · "); $("#ppTitle").textContent = pick(p, "title"); $("#ppBlurb").textContent = pick(p, "blurb"); curProject = p; renderProjectJourney(p); panel.classList.add("active"); document.body.style.overflow = "hidden"; lenis?.stop(); }
function closePanel() { if (location.hash.startsWith("#projects/")) history.replaceState(null, "", "#projects"); panel.classList.remove("active"); panel.classList.remove("has-journey"); $("#ppJourney").querySelectorAll("video").forEach(v => v.pause()); document.body.style.overflow = ""; lenis?.start(); }

/* ── the project's engineering journey (17 Nov 2026): the same 17 stages for every
   project; a stage the files hold nothing for is drawn as such, never dropped ── */
function renderProjectJourney(p) {
  const host = $("#ppJourney"), J = PROJECT_JOURNEYS[p.id];
  panel.classList.toggle("has-journey", !!J);
  $("#ppScroll").scrollTop = 0;
  if (!J) { host.hidden = true; host.innerHTML = ""; return; }
  const t = T(), esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const recLabel = { full: t.j_full, part: t.j_part, none: t.j_none };
  const counts = { full: 0, part: 0, none: 0 };
  JOURNEY_STAGES.forEach(s => { const st = J.stages[s.k]; counts[st ? st.rec : "none"]++; });
  host.innerHTML = `<header class="pj-head"><span class="pj-eb">${t.j_eb}</span><h4>${t.j_title}</h4>
      <p class="pj-lead">${esc(pick(J, "lead"))}</p><p class="pj-role">${esc(pick(J, "role"))}</p>
      <ul class="pj-legend"><li class="rec-full">${recLabel.full} · ${counts.full}</li><li class="rec-part">${recLabel.part} · ${counts.part}</li><li class="rec-none">${recLabel.none} · ${counts.none}</li></ul>
      <nav class="pj-index">${JOURNEY_STAGES.map((s, i) => `<a href="#pj-${s.k}" class="rec-${(J.stages[s.k] || { rec: "none" }).rec}" data-k="${s.k}">${i + 1}</a>`).join("")}</nav></header>
    <ol class="pj-stages">${JOURNEY_STAGES.map((s, i) => {
      const st = J.stages[s.k] || { rec: "none", d: t.j_norec, d_ar: t.j_norec };
      const media = (st.media || []).map((m, mi) => m.vid
        ? `<figure class="pj-media pj-vid"><video src="${m.vid}" poster="${IMG(m.poster, "w960")}" controls muted playsinline preload="none"></video><figcaption>${esc(pick(m, "cap"))}</figcaption></figure>`
        : `<figure class="pj-media${m.wide ? " pj-wide" : ""}" data-mi="${mi}"><img src="${IMG(m.id, m.wide ? "w1600" : "w480")}" alt="${esc(pick(m, "cap"))}" loading="lazy"><figcaption>${esc(pick(m, "cap"))}</figcaption></figure>`).join("");
      return `<li class="pj-stage rec-${st.rec}" id="pj-${s.k}" data-k="${s.k}">
        <div class="pj-num">${i + 1}</div>
        <div class="pj-body"><div class="pj-top"><h5>${esc(pick(s, "t"))}</h5><span class="pj-rec">${recLabel[st.rec]}</span>${st.when ? `<span class="pj-when">${esc(pick(st, "when"))}</span>` : ""}</div>
          <p>${esc(pick(st, "d"))}</p>${media ? `<div class="pj-gallery">${media}</div>` : ""}</div></li>`;
    }).join("")}</ol>`;
  host.hidden = false;
  host.querySelectorAll(".pj-index a").forEach(a => a.addEventListener("click", e => {
    e.preventDefault(); host.querySelector("#pj-" + a.dataset.k)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }));
  host.querySelectorAll(".pj-stage").forEach(li => {
    const imgs = (J.stages[li.dataset.k]?.media || []).filter(m => !m.vid);
    li.querySelectorAll(".pj-media[data-mi]").forEach(f => f.addEventListener("click", () => {
      const m = (J.stages[li.dataset.k].media)[+f.dataset.mi];
      openLightbox(imgs, imgs.indexOf(m));
    }));
  });
}
$("#ppClose").addEventListener("click", closePanel); panel.addEventListener("click", e => { if (e.target === panel) closePanel(); });

let lbItems = [], lbIdx = 0; const lb = $("#lightbox");
function openLightbox(items, idx) { lbItems = items; lbIdx = idx; renderLb(); lb.classList.add("active"); document.body.style.overflow = "hidden"; lenis?.stop(); }
// `src` lets a caller put an exact file in the lightbox (the mind-map SVGs);
// everything else still resolves a responsive webp tier from the item id.
function renderLb() { const it = lbItems[lbIdx]; $("#lbImg").src = it.src || IMG(it.id, "w1600"); $("#lbImg").alt = pick(it, "cap") || pick(it, "name") || ""; $("#lbCap").textContent = pick(it, "cap") || pick(it, "name") || ""; $("#lbCount").textContent = `${lbIdx + 1} / ${lbItems.length}`; }
function closeLb() { lb.classList.remove("active"); if (panel.classList.contains("active") || $("#paperCard")?.classList.contains("active")) return; document.body.style.overflow = ""; lenis?.start(); }
const step = d => { lbIdx = (lbIdx + d + lbItems.length) % lbItems.length; renderLb(); };
$(".lb-close").addEventListener("click", closeLb); lb.addEventListener("click", e => { if (e.target === lb) closeLb(); });
$(".lb-prev").addEventListener("click", e => { e.stopPropagation(); step(-1); }); $(".lb-next").addEventListener("click", e => { e.stopPropagation(); step(1); });
addEventListener("keydown", e => { if (lb.classList.contains("active")) { if (e.key === "Escape") closeLb(); if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); } else if (panel.classList.contains("active") && e.key === "Escape") closePanel(); });

/* ── navbar ── */
function closeMenu() { $("#hamburger").classList.remove("active"); $("#navMenu").classList.remove("active"); }
addEventListener("scroll", () => $(".navbar").classList.toggle("scrolled", scrollY > 40), { passive: true });
$("#hamburger").addEventListener("click", () => { $("#hamburger").classList.toggle("active"); $("#navMenu").classList.toggle("active"); });

/* ── initial route (no curtain on first load — the loader already covers) ──
   Deep links (6 Dec 2026, for the portfolio deck): #page/target opens a page and then
   something on it. #projects/<id> opens a project's panel (PROJECTS or ACTIVE_PROJECTS);
   #projects/patents, #quals/msc, #quals/bsc, #quals/certs, #quals/programs and
   #quals/awards scroll to that section; #gallery/photos, #gallery/events and
   #gallery/awards open that showcase and scroll to it. An unknown target just opens the page. */
const ROUTE_PAGES = ["research", "projects", "gallery", "teaching", "affil", "quals", "articles"];
const DEEP_SECTIONS = { projects: { patents: "#patents-sec" },
  quals: { msc: "#q-msc", bsc: "#q-bsc", certs: "#qCertsH", programs: "#qProgramsH", awards: "#qAwardsH" } };
function routeDeep(hash) {
  const [page, target] = hash.replace(/^#/, "").split("/");
  if (!ROUTE_PAGES.includes(page)) return false;
  if (!target) { switchPage(page); return true; }
  const proj = page === "projects" && [...PROJECTS, ...ACTIVE_PROJECTS].find(p => p.id === target);
  const show = page === "gallery" && ["photos", "events", "awards"].includes(target) ? target : null;
  const sel = show ? `#em${show[0].toUpperCase()}${show.slice(1)}` : DEEP_SECTIONS[page]?.[target];
  if (proj || sel) { sectionJump = true; setTimeout(() => { sectionJump = false; }, 3500); }
  switchPage(page);
  // a timer, not requestAnimationFrame: a link opened in a background tab still lands
  if (proj) setTimeout(() => { openProject(proj); history.replaceState(null, "", "#projects/" + proj.id); }, 120);
  else if (sel) {
    const want = "#" + page + "/" + target;
    // measured from the layout, not the box on screen: a heading still in its reveal
    // animation sits 40 px low, and landing on that would leave it under the navbar
    const at = t => { let y = 0; for (let e = t; e; e = e.offsetParent) y += e.offsetTop; return Math.max(0, y - 70); };
    let moved = false;                // the visitor scrolled: stop landing
    ["wheel", "touchstart", "keydown"].forEach(ev => addEventListener(ev, () => { moved = true; }, { once: true, passive: true }));
    const land = () => { const t = $(sel); if (!moved && t && location.hash === want && Math.abs(scrollY - at(t)) > 24) jumpTo(at(t)); };
    // the page can be sent back after landing: on a first load when the loader lifts, after
    // every image has loaded, and on a page switch by the ScrollTrigger refresh that follows
    // it (about 0.9 s later). Keep landing for at least 3 s, until the loader is gone and the
    // section has held for two checks (at most about 9 s)
    const lifted = () => { const l = $("#loader"); return !l || getComputedStyle(l).display === "none"; };
    setTimeout(() => {
      history.replaceState(null, "", want);
      if (show && openEmblem !== show) toggleShowcase(show);   // a closed showcase has no height to land on
      let held = 0, n = 0;
      const id = setInterval(() => { n++; land(); const t = $(sel);
        held = lifted() && t && Math.abs(scrollY - at(t)) <= 24 ? held + 1 : 0;
        if ((held >= 2 && n >= 10) || moved || n > 30 || location.hash !== want) clearInterval(id); }, 300);
    }, 120);
  }
  return true;
}
routeDeep(location.hash);
// a link to the site followed while it is open changes only the hash: route it too
addEventListener("hashchange", () => routeDeep(location.hash));
