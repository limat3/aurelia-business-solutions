(function () {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Pass 2: Dev-only 12-Column Grid Overlay (Toggle with G key)
  const isDev = ["localhost", "127.0.0.1", ""].includes(location.hostname) || location.protocol === "file:";
  if (isDev) {
    const overlay = document.createElement("div");
    overlay.className = "grid-overlay";
    overlay.setAttribute("aria-hidden", "true");
    const inner = document.createElement("div");
    inner.className = "grid";
    for (let i = 0; i < 12; i++) inner.appendChild(document.createElement("span"));
    overlay.appendChild(inner);
    document.body.appendChild(overlay);
    window.addEventListener("keydown", (e) => {
      if ((e.key === "g" || e.key === "G") && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) {
        overlay.classList.toggle("is-on");
      }
    });
  }

  // 2. Pass 6: Staggered Letter Reveal on First Screen Headline (~1.15s total)
  const hero = document.querySelector(".hero");
  const h1 = hero ? hero.querySelector("h1") : null;
  if (hero && h1 && !reduced) {
    const fullText = h1.textContent.replace(/\s+/g, " ").trim();
    h1.setAttribute("aria-label", fullText);

    let charIdx = 0;
    const splitNode = (node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        const tokens = (node.nodeValue || "").split(/(\s+)/);
        for (const tok of tokens) {
          if (!tok) continue;
          if (/^\s+$/.test(tok)) {
            frag.appendChild(document.createTextNode(" "));
          } else {
            const word = document.createElement("span");
            word.className = "word";
            for (const ch of tok) {
              const s = document.createElement("span");
              s.className = "char";
              s.setAttribute("aria-hidden", "true");
              s.textContent = ch;
              s.style.transitionDelay = `${Math.min(charIdx * 16, 620)}ms`;
              charIdx++;
              word.appendChild(s);
            }
            frag.appendChild(word);
          }
        }
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        if (node.tagName === "EM") node.setAttribute("aria-hidden", "true");
        Array.from(node.childNodes).forEach(splitNode);
      }
    };

    hero.classList.add("is-animating");
    splitNode(h1);
    requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add("is-revealed")));
    // Safety fallback so text is guaranteed visible even if frame stalls
    setTimeout(() => hero.classList.add("is-revealed"), 1400);
  }

  // 3. Pass 7: Scroll-Linked Motion (Single rAF loop: transform & opacity only)
  const dayVeil = document.querySelector(".day-veil");
  const heroCopy = document.querySelector(".hero-copy");
  const heroStage = document.querySelector(".hero-stage");
  const howSection = document.getElementById("how");
  const stepItems = howSection ? Array.from(howSection.querySelectorAll(".steps li")) : [];
  const meterBars = howSection ? Array.from(howSection.querySelectorAll(".how-meter span")) : [];
  const hasScrollZones = !!(dayVeil && document.getElementById("services"));

  if (hasScrollZones) document.body.classList.add("has-scroll-day");

  if (!reduced && (hasScrollZones || heroCopy || stepItems.length)) {
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      const y = window.scrollY || 0;
      const vh = window.innerHeight || 800;

      // Dark-to-light scroll transition across the bottom of hero into #services
      if (hasScrollZones && hero) {
        const start = Math.max(40, hero.offsetHeight * 0.42);
        const span = Math.max(200, vh * 0.48);
        const raw = Math.max(0, Math.min(1, (y - start) / span));
        // Steepened ease-in-out curve avoids lingering in mid-luminance
        const eased = raw * raw * (3 - 2 * raw);
        dayVeil.style.opacity = eased.toFixed(3);
        document.body.classList.toggle("day-ink", eased >= 0.48);
      }

      // Parallax depth on first screen (bg slow, copy normal, 3D stage faster)
      if (heroCopy && heroStage && y < vh * 1.4) {
        heroCopy.style.transform = `translate3d(0, ${(y * -0.06).toFixed(1)}px, 0)`;
        heroStage.style.transform = `translate3d(0, ${(y * -0.14).toFixed(1)}px, 0)`;
      }

      // Pinned #how step progression synced to scroll position
      if (stepItems.length) {
        const anchor = y + vh * 0.46;
        let active = 0;
        for (let i = 0; i < stepItems.length; i++) {
          const top = stepItems[i].getBoundingClientRect().top + y;
          if (top <= anchor) active = i;
        }
        stepItems.forEach((li, i) => li.classList.toggle("is-active", i === active));
        meterBars.forEach((bar, i) => bar.classList.toggle("is-on", i === active));
      }
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    tick();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
  } else if (stepItems.length) {
    stepItems[0].classList.add("is-active");
    if (meterBars[0]) meterBars[0].classList.add("is-on");
  }
})();
