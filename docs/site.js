(() => {
  "use strict";
  const root = document.documentElement;
  const site = document.getElementById("site");
  const mastBar = site.querySelector(".mast-bar");
  const arrival = document.getElementById("arrival");
  const anchor = arrival.querySelector(".arrival-anchor");
  const flyer = arrival.querySelector(".arrival-flyer");
  const brandIcon = document.getElementById("brand-icon");
  const skip = document.getElementById("skip-arrival");
  const replay = document.querySelector("[data-replay-intro]");
  const replayFace = document.createElement("span");
  replayFace.className = "replay-face";
  replayFace.setAttribute("aria-hidden", "true");
  replayFace.append(...Array.from(replay.childNodes, node => node.cloneNode(true)));
  skip.append(replayFace);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const q = selector => arrival.querySelector(selector);

  // Continuous timeline (ms):
  // 0 → 3400: bird approaches from the distant ridge with decelerating wingbeats
  // 3250 → 4100: tile & ripples bloom around the bird, morphing seamlessly into the app icon
  // 4450 → 6150: icon glides slowly to the top-left brand slot while the static hills dissolve
  // 5350 → ... : content cascades downward from header → hero → demo → sections without any pause
  const approachEnd = 3400;
  const morphStart = 3250, morphEnd = 4100;
  const dockStart = 4450, dockEnd = 6150;
  const revealLead = 5350;
  let active = null;
  let landscapeReady;
  // Start reveal via Web Animations timeline so it stays synchronized with the flight in both real time and virtual time.
  function scheduleSyncedReveal(run, origin) {
    const cue = arrival.animate([{opacity: 1}, {opacity: 1}], {duration: revealLead, fill: "none"});
    cue.id = "lingque-reveal-cue";
    if (origin !== null) cue.startTime = origin;
    run.animations.push(cue);
    cue.finished.then(() => { if (active === run) startReveal(0, 84); }, () => {});
  }

  clearTimeout(window.revealTimeout);

  for (const type of ["copy", "cut", "contextmenu", "dragstart"]) {
    document.addEventListener(type, event => {
      if (event.target.closest?.('textarea, input:not([type="radio"]), [contenteditable="true"]')) return;
      event.preventDefault();
    });
  }

  /* ---------- Sticky header subtle elevation on scroll ---------- */
  if (mastBar) {
    const syncScroll = () => mastBar.classList.toggle("is-scrolled", window.scrollY > 10);
    syncScroll();
    window.addEventListener("scroll", syncScroll, {passive: true});
  }

  /* ---------- Content reveal: top-to-bottom cascade, then scroll ---------- */
  const revealTargets = Array.from(document.querySelectorAll([
    ".mast .brand span", ".mast nav a", ".hero h1",
    ".hero-copy > p:first-child", ".hero-copy .actions", ".hero-copy .compat", ".folio",
    ".product-copy > h2", ".product-copy > .lede", ".index-list > div", ".phone-figure",
    ".guide > div:first-child", ".questions details", ".footer"
  ].join(",")));
  let revealStarted = false;
  let scrollObserver = null;
  let revealAnims = [];

  function show(el, delay) {
    el.classList.add("in");
    if (el.animate) {
      const y = parseFloat(getComputedStyle(el).getPropertyValue("--rv-y")) || -18;
      const blur = parseFloat(getComputedStyle(el).getPropertyValue("--rv-blur"));
      const b = Number.isFinite(blur) ? blur : 4;
      const anim = el.animate([
        {opacity: 0, transform: "translate3d(0," + y + "px,0)", filter: b ? "blur(" + b + "px)" : "none"},
        {opacity: 1, transform: "translate3d(0,0,0)", filter: b ? "blur(0px)" : "none"}
      ], {duration: 880, delay: Math.round(delay), easing: "cubic-bezier(.22,.61,.36,1)", fill: "backwards"});
      if (document.timeline && document.timeline.currentTime !== null) {
        anim.startTime = document.timeline.currentTime;
      }
      revealAnims.push(anim);
    }
    if (el.classList.contains("folio")) setTimeout(playDemo, delay + 420);
  }

  function startReveal(base = 0, step = 82) {
    if (revealStarted) return;
    revealStarted = true;
    if (!root.classList.contains("rv")) return;
    const fold = window.innerHeight * .98;
    const later = [];
    // Group elements that share roughly the same vertical row so nav links ripple smoothly
    // without delaying the hero beneath them.
    const sorted = revealTargets
      .map(el => [el, el.getBoundingClientRect().top])
      .sort((a, b) => a[1] - b[1]);
    let row = -1, lastTop = -1e9, sub = 0;
    sorted.forEach(([el, top]) => {
      if (top < fold) {
        if (top - lastTop > 18) { row++; sub = 0; lastTop = top; }
        else { sub++; }
        const delay = base + row * step + sub * 36;
        show(el, delay);
      } else {
        later.push(el);
      }
    });
    if (!later.length) return;
    scrollObserver?.disconnect();
    scrollObserver = new IntersectionObserver(entries => {
      entries.filter(entry => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        .forEach((entry, k) => {
          scrollObserver.unobserve(entry.target);
          show(entry.target, k * 78);
        });
    }, {rootMargin: "0px 0px -6% 0px", threshold: .06});
    later.forEach(el => scrollObserver.observe(el));
  }

  /* ---------- Arrival ---------- */
  function loadLandscape() {
    if (!landscapeReady) {
      const image = q(".arrival-landscape img");
      const portrait = q(".arrival-landscape source");
      portrait.srcset = portrait.dataset.srcset;
      image.src = image.dataset.src;
      const icon = q(".arrival-icon");
      landscapeReady = Promise.all([image, icon].map(img => img.decode ? img.decode().catch(() => {}) : Promise.resolve()));
    }
    return landscapeReady;
  }

  function cleanArrival(focusContent = false, reveal = true) {
    const moveFocus = focusContent || arrival.contains(document.activeElement);
    if (active) {
      const previous = active;
      active = null;
      clearTimeout(previous.timeout);
      clearTimeout(previous.revealTimer);
      clearTimeout(previous.assetTimeout);
      cancelAnimationFrame(previous.resizeFrame);
      previous.observer?.disconnect();
      previous.animations.forEach(animation => animation.cancel());
    }
    root.classList.remove("arrival-pending", "arrival-playing", "arrival-landed");
    root.style.removeProperty("--arrival-gutter");
    site.removeAttribute("inert");
    if (reveal) startReveal(40, 76);
    if (moveFocus) {
      const main = document.getElementById("main");
      main.tabIndex = -1;
      main.focus({preventScroll: true});
    }
  }

  const smoother = t => t * t * t * (10 + t * (6 * t - 15));
  function cubic(a, b, c, d, t) {
    const s = 1 - t;
    return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
  }
  const samples = (count, make) => Array.from({length: count + 1}, (_, i) => make(i / count));
  const fixed = n => n.toFixed(3);

  // One continuous transform track: perspective approach → brief poise as icon → smooth arc into top-left brand slot.
  function flightFrames() {
    const stage = arrival.getBoundingClientRect();
    const home = brandIcon.getBoundingClientRect();
    const center = anchor.getBoundingClientRect();
    const dx = home.left + home.width / 2 - center.left - center.width / 2;
    const dy = home.top + home.height / 2 - center.top - center.height / 2;
    const dockScale = home.width / center.width;
    const w = stage.width, h = stage.height;
    const far = Math.max(.032, 9 / center.width);
    const path = [[-.27 * w, -.04 * h], [-.2 * w, -.19 * h], [-.04 * w, -.14 * h], [0, 0]];
    const at = e => [
      cubic(path[0][0], path[1][0], path[2][0], path[3][0], e),
      cubic(path[0][1], path[1][1], path[2][1], path[3][1], e)
    ];
    const pose = (offset, x, y, size, degrees) => ({
      offset,
      transform: "translate3d(" + fixed(x) + "px," + fixed(y) + "px,0) rotate(" + fixed(degrees) + "deg) scale(" + size.toFixed(4) + ")"
    });
    const approach = samples(110, t => {
      const e = 1 - Math.pow(1 - t, 1.72);
      const [x, y] = at(e);
      const [nx, ny] = at(Math.min(1, e + .015));
      const heading = Math.atan2(ny - y, nx - x || .001) * 180 / Math.PI;
      const size = Math.pow(far, 1 - e);
      return pose(t * approachEnd / dockEnd, x, y, size, heading * .42 * (1 - e * e * e));
    });
    // Gentle breathing hover while morphing so motion never freezes dead between approach and dock.
    const hover = samples(16, t => {
      const s = Math.sin(Math.PI * t);
      return pose((approachEnd + t * (dockStart - approachEnd)) / dockEnd, 0, -3.5 * s, 1 + .018 * s, 0);
    }).slice(1, -1);
    const dock = samples(84, t => {
      const p = smoother(t);
      const x = cubic(0, .1 * dx, .74 * dx, dx, p);
      const y = cubic(0, .56 * dy, 1.02 * dy, dy, p);
      const size = Math.exp(Math.log(dockScale) * p);
      return pose((dockStart + t * (dockEnd - dockStart)) / dockEnd, x, y, size, -4.2 * Math.sin(Math.PI * p));
    });
    return approach.concat(hover, dock);
  }

  function skipFrames() {
    const from = skip.parentElement.getBoundingClientRect();
    const to = replay.getBoundingClientRect();
    const dx = to.left + to.width / 2 - from.left - from.width / 2;
    const dy = to.top + to.height / 2 - from.top - from.height / 2;
    return [
      {transform: "translate3d(0,0,0)"},
      {transform: "translate3d(" + dx + "px," + dy + "px,0)"}
    ];
  }

  function animateArrival(run) {
    root.classList.remove("arrival-pending");
    root.classList.add("arrival-playing");
    const origin = document.timeline.currentTime;
    function play(id, element, frames, duration, delay = 0, easing = "linear") {
      const motion = element.animate(frames, {duration, delay, easing, fill: "both"});
      motion.id = "lingque-" + id;
      if (origin !== null) motion.startTime = origin;
      run.animations.push(motion);
      return motion;
    }

    const depart = play("flight", flyer, flightFrames(), dockEnd);
    run.skipMotion = play("skip-handoff", skip, skipFrames(), 1400, dockEnd - 1400, "cubic-bezier(.42,0,.24,1)");
    play("skip-face", skip.querySelector(".skip-face"), [
      {opacity: 1, transform: "scale(1)"},
      {opacity: 0, transform: "scale(.65)"}
    ], 840, dockEnd - 1220, "ease-in-out");
    play("replay-handoff", replayFace, [
      {opacity: 0, transform: "scale(.78)"},
      {opacity: 1, transform: "scale(1)"}
    ], 880, dockEnd - 970, "ease-in-out");

    // Distance haze: far away the bird emerges softly from mountain mist, then sharpens.
    play("haze", q(".arrival-bird"), [
      {opacity: 0, filter: "blur(1.2px) saturate(.3) brightness(1.55)"},
      {opacity: .82, filter: "blur(.75px) saturate(.48) brightness(1.32)", offset: .22},
      {opacity: 1, filter: "blur(0px) saturate(1) brightness(1)"}
    ], 2500, 0, "ease-out");

    // Wingbeats decelerate into a calm glide and finish cleanly on the exact icon silhouette.
    const beats = 6.5;
    const phase = t => 2 * Math.PI * beats * t * (2 - t);
    const stroke = t => (1 - Math.cos(phase(t))) / 2 * (1 - .3 * t);
    // Keep the original six and a half beats. Finish the last upstroke as the tile forms,
    // then hold the icon's neutral wing pose before the raster artwork takes over.
    const wingsAtRest = morphEnd - 80;
    function wingFrames(pose) {
      const frames = samples(140, t => ({offset: t * approachEnd / wingsAtRest, ...pose(stroke(t))}));
      frames[frames.length - 1].easing = "cubic-bezier(.38,0,.28,1)";
      frames.push({offset: 1, ...pose(0)});
      return frames;
    }
    play("wing", q(".arrival-wing"), wingFrames(d => ({
      transform: "rotate(" + fixed(-34 * d) + "deg) scaleY(" + fixed(1 - .78 * d) + ")"
    })), wingsAtRest);
    play("far-wing", q(".arrival-farwing"), wingFrames(d => ({
      opacity: Math.min(1, d * 1.7), transform: "rotate(" + fixed(10 * d) + "deg) scale(.9," + fixed(-.02 - .72 * d) + ")"
    })), wingsAtRest);
    play("bob", q(".arrival-body"), samples(140, t => {
      const lift = -Math.sin(phase(t)) * 3.2 * (1 - t);
      return {offset: t, transform: "translateY(" + fixed(lift) + "px)"};
    }), approachEnd);
    play("paper", q(".arrival-sheet"), samples(84, t => {
      const swing = -5.8 * Math.sin(phase(t) - .6) * Math.pow(1 - t, 1.4);
      return {offset: t, transform: "rotate(" + fixed(swing) + "deg)"};
    }), approachEnd);

    // Seamless morph into the rounded app icon + twin ink ripples.
    play("mark-fit", q(".arrival-bird"), [{transform: "scale(1)"}, {transform: "scale(.855)"}], morphEnd - morphStart, morphStart, "cubic-bezier(.45,0,.2,1)");
    play("paper-edge", q(".arrival-sheet path"), [{strokeOpacity: 1}, {strokeOpacity: 0}], 580, morphStart);
    play("plate", q(".arrival-plate"), [
      {opacity: 1, clipPath: "circle(0% at 47% 46%)", transform: "scale(.92)"},
      {opacity: 1, clipPath: "circle(76% at 47% 46%)", transform: "scale(1)"}
    ], 860, morphStart + 70, "cubic-bezier(.55,0,.2,1)");
    arrival.querySelectorAll(".arrival-ripple").forEach((ring, i) => {
      play("ripple-" + i, ring, [
        {opacity: 0, transform: "scale(.94)"},
        {opacity: .68, transform: "scale(1.02)", offset: .1},
        {opacity: 0, transform: "scale(" + (1.72 + .34 * i) + ")"}
      ], 1500, morphStart + 440 + i * 260, "cubic-bezier(.2,.6,.35,1)");
    });
    const shadowFrom = morphStart + 220, shadowTo = dockStart + 750, span = shadowTo - shadowFrom;
    play("shadow", q(".arrival-shadow"), [
      {opacity: 0},
      {opacity: 1, offset: 520 / span},
      {opacity: 1, offset: (dockStart - shadowFrom) / span},
      {opacity: 0}
    ], span, shadowFrom);
    play("icon", q(".arrival-icon"), [{opacity: 0}, {opacity: 1}], 300, morphEnd, "ease-in-out");
    play("transfer", q(".arrival-drawing"), [{opacity: 1}, {opacity: 0}], 140, morphEnd + 260);
    play("glint", q(".arrival-glint"), [
      {opacity: 0, transform: "translateX(-120%) skewX(-18deg)"},
      {opacity: 1, offset: .3},
      {opacity: 0, transform: "translateX(120%) skewX(-18deg)"}
    ], 820, morphEnd + 180, "cubic-bezier(.4,0,.3,1)");

    // Static mountain backdrop stays completely motionless and dissolves smoothly into the page,
    // allowing the top-down content cascade to begin *during* the final glide for seamless continuity.
    play("landscape", q(".arrival-landscape"), [{opacity: 1}, {opacity: 0}], 1300, dockStart + 80, "cubic-bezier(.38,0,.32,1)");

    run.flight = depart;
    scheduleSyncedReveal(run, origin);
    run.revealTimer = setTimeout(() => { if (active === run) startReveal(0, 84); }, revealLead + 80);

    if (window.ResizeObserver) {
      run.observer = new ResizeObserver(scheduleRetarget);
      for (const item of [anchor, brandIcon, site.querySelector(".mast"), replay]) run.observer.observe(item);
    }
    depart.finished.then(() => {
      if (active !== run) return;
      run.observer?.disconnect();
      root.classList.add("arrival-landed");
      site.removeAttribute("inert");
      startReveal(0, 84);
      if (arrival.contains(document.activeElement)) site.querySelector(".brand").focus({preventScroll: true});
    }, () => {});
    run.timeout = setTimeout(() => { if (active === run) cleanArrival(); }, dockEnd + 2200);

    const freezeAt = localReview && new URLSearchParams(location.search).get("intro-at");
    if (freezeAt !== null && freezeAt !== false && freezeAt !== "") {
      const at = +freezeAt;
      clearTimeout(run.revealTimer);
      clearTimeout(run.timeout);
      run.animations.forEach(animation => { animation.pause(); animation.currentTime = at; });
      if (at >= revealLead) startReveal(0, 84);
    }
  }

  function scheduleRetarget() {
    const run = active;
    if (!run?.flight || run.resizeFrame || root.classList.contains("arrival-landed")) return;
    run.resizeFrame = requestAnimationFrame(() => {
      run.resizeFrame = 0;
      if (active === run && !root.classList.contains("arrival-landed")) {
        run.flight.effect.setKeyframes(flightFrames());
        run.skipMotion.effect.setKeyframes(skipFrames());
      }
    });
  }

  async function beginArrival(replay) {
    if (document.hidden || !flyer.animate) { cleanArrival(); return; }
    cleanArrival(false, false);
    if (replay) {
      scrollObserver?.disconnect();
      revealAnims.forEach(anim => anim.cancel());
      revealAnims = [];
      revealStarted = false;
      revealTargets.forEach(el => el.classList.remove("in"));
    }
    const run = {animations: [], resizeFrame: 0};
    active = run;
    const scrollbar = Math.max(0, window.innerWidth - site.getBoundingClientRect().width);
    root.style.setProperty("--arrival-gutter", scrollbar + "px");
    root.classList.add("arrival-pending");
    site.setAttribute("inert", "");
    if (replay) {
      skip.focus({preventScroll:true});
      const old = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
      root.style.scrollBehavior = old;
    }
    try {
      const fallback = new Promise(resolve => { run.assetTimeout = setTimeout(resolve, 1000); });
      await Promise.race([loadLandscape(), fallback]);
      clearTimeout(run.assetTimeout);
      if (active === run) animateArrival(run);
    } catch (_) {
      if (active === run) cleanArrival();
    }
  }

  skip.addEventListener("click", () => cleanArrival(true));
  const localReview = root.hasAttribute("data-local-preview") || location.protocol === "file:" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (flyer.animate) {
    replay.hidden = false;
    replay.addEventListener("click", () => beginArrival(true));
  }
  document.addEventListener("keydown", event => {
    if (!active || root.classList.contains("arrival-landed")) return;
    if (event.key === "Escape") { event.preventDefault(); cleanArrival(true); }
    if (event.key === "Tab" && !("inert" in site)) {
      event.preventDefault(); skip.focus();
    }
  });
  const preferenceChanged = () => { if (reduce.matches) cleanArrival(); };
  if (reduce.addEventListener) reduce.addEventListener("change", preferenceChanged);
  else reduce.addListener(preferenceChanged);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (active) cleanArrival(); }
    else if (root.classList.contains("arrival-pending") && !active) beginArrival(false);
  });
  window.addEventListener("resize", scheduleRetarget);
  window.visualViewport?.addEventListener("resize", scheduleRetarget);
  window.addEventListener("pagehide", () => cleanArrival());
  window.addEventListener("pageshow", event => { if (event.persisted) cleanArrival(); });
  window.addEventListener("hashchange", () => cleanArrival());
  root.classList.add("enhanced");

  /* ---------- Demo ---------- */
  const choices = document.querySelectorAll(".demo-choice");
  const status = document.getElementById("demo-status");
  let demoTimer;
  function playDemo() {
    if (reduce.matches) return;
    const panel = document.getElementById(document.querySelector(".demo-choice:checked").getAttribute("aria-controls"));
    if (!panel) return;
    document.querySelectorAll(".delivery.is-entering").forEach(item => item.classList.remove("is-entering"));
    void panel.offsetWidth;
    panel.classList.add("is-entering");
    clearTimeout(demoTimer);
    demoTimer = setTimeout(() => panel.classList.remove("is-entering"), 1700);
  }
  choices.forEach(choice => choice.addEventListener("change", () => {
    status.textContent = "";
    playDemo();
  }));
  document.querySelectorAll(".complete").forEach(button => {
    const ticket = button.closest(".ticket");
    const name = ticket.querySelector("h3").textContent;
    button.addEventListener("click", () => {
      const done = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(done));
      button.setAttribute("aria-label", (done ? "撤销完成：" : "标记完成：") + name);
      button.querySelector("span").textContent = done ? "撤销完成" : "标记完成";
      ticket.classList.toggle("is-done", done);
      ticket.querySelector(".ticket-state").textContent = done ? "已完成" : "待办";
      status.textContent = name + (done ? "，已完成。" : "，已恢复待办。");
    });
  });

  /* ---------- Start ---------- */
  if (root.classList.contains("arrival-pending")) {
    if (!document.hidden) beginArrival(false);
  } else {
    requestAnimationFrame(() => requestAnimationFrame(() => startReveal(30, 72)));
  }
})();
