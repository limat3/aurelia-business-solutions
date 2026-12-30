/**
 * Pass 5: Three.js WebGL Hero — 3D Glass Card Fan using real screenshots in assets/work/.
 * - Loaded asynchronously after first paint (text arrives first).
 * - Pixel ratio capped at 2.
 * - Pauses rendering automatically when scrolled off screen or tab hidden.
 * - Falls back cleanly to static screenshot when WebGL is missing or reduced motion is enabled.
 */
(function () {
  const stage = document.getElementById("hero-stage");
  if (!stage) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const glProbe = document.createElement("canvas");
  if (!glProbe.getContext("webgl2") && !glProbe.getContext("webgl")) return;

  const CARDS = [
    { src: "./assets/work/frameshell-night.webp", label: "FrameShell" },
    { src: "./assets/work/aurelia-sidebar.webp", label: "Aurelia Browser" },
    { src: "./assets/work/onedesk.webp", label: "OneDesk 360" },
    { src: "./assets/work/frameshell-search.webp", label: "FrameShell Search" },
    { src: "./assets/work/speedcraft-settings.webp", label: "SpeedCraft" },
  ];

  async function boot() {
    let THREE;
    try {
      THREE = await import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js");
    } catch (_) {
      return; // Fallback static image stays visible cleanly
    }

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, stage.clientWidth / Math.max(1, stage.clientHeight), 0.1, 40);
    camera.position.set(0, 0.05, 6.2);

    // Subtle ember + warm rim lighting
    scene.add(new THREE.AmbientLight(0xfff8f1, 1.35));
    const keyLight = new THREE.DirectionalLight(0xff8a1f, 1.2);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.85);
    fillLight.position.set(-4, -2, 5);
    scene.add(fillLight);

    const group = new THREE.Group();
    scene.add(group);

    function roundedRectShape(w, h, r) {
      const s = new THREE.Shape();
      const x = -w / 2;
      const y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y);
      s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r);
      s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h);
      s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r);
      s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }

    const W = 2.45;
    const H = 1.58;
    const slabGeo = new THREE.ExtrudeGeometry(roundedRectShape(W, H, 0.11), {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    slabGeo.center();

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d130d,
      metalness: 0.08,
      roughness: 0.18,
      transmission: 0.32,
      thickness: 0.25,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });

    const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.02, H + 0.02, 0.055));
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.42 });
    const faceGeo = new THREE.PlaneGeometry(W - 0.12, H - 0.12);

    const loader = new THREE.TextureLoader();
    const fan = [];
    const total = CARDS.length;

    CARDS.forEach((c, idx) => {
      const card = new THREE.Group();
      const slab = new THREE.Mesh(slabGeo, glassMat);
      card.add(slab);

      const rim = new THREE.LineSegments(edgeGeo, edgeMat);
      card.add(rim);

      const tex = loader.load(c.src);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const faceMat = new THREE.MeshBasicMaterial({ map: tex });
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.position.z = 0.032;
      card.add(face);

      const offset = idx - (total - 1) / 2; // -2..2
      const basePos = {
        x: offset * 0.56,
        y: Math.abs(offset) * -0.09 + 0.06,
        z: -Math.abs(offset) * 0.44 + (offset === 0 ? 0.18 : 0),
        rotY: offset * -0.22 - 0.08,
        rotZ: offset * -0.055,
      };
      card.position.set(basePos.x, basePos.y, basePos.z);
      card.rotation.set(0.05, basePos.rotY, basePos.rotZ);
      card.userData = { basePos, offset };
      group.add(card);
      fan.push(card);
    });

    const resize = () => {
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    renderer.domElement.setAttribute("aria-hidden", "true");
    stage.appendChild(renderer.domElement);
    stage.classList.add("has-webgl");

    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;
    let inView = true;
    let activeIdx = 2;
    let raf = 0;

    const caption = stage.querySelector(".hero-caption");
    const updateCaption = () => {
      if (caption && CARDS[activeIdx]) caption.textContent = CARDS[activeIdx].label;
    };
    updateCaption();

    stage.addEventListener("pointermove", (e) => {
      const rect = stage.getBoundingClientRect();
      tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      const hoverIdx = Math.max(0, Math.min(total - 1, Math.floor(((e.clientX - rect.left) / rect.width) * total)));
      if (hoverIdx !== activeIdx) {
        activeIdx = hoverIdx;
        updateCaption();
      }
    });
    stage.addEventListener("pointerleave", () => { tx = 0; ty = 0; });

    const clock = new THREE.Clock();
    const draw = () => {
      if (!inView || document.hidden) {
        raf = 0;
        return;
      }
      const t = clock.getElapsedTime();
      px += (tx - px) * 0.08;
      py += (ty - py) * 0.08;
      group.rotation.y = px * 0.24 + Math.sin(t * 0.55) * 0.06;
      group.rotation.x = py * -0.14 + Math.cos(t * 0.45) * 0.03;

      for (let i = 0; i < fan.length; i++) {
        const card = fan[i];
        const { basePos, offset } = card.userData;
        const focusLift = i === activeIdx ? 0.22 : 0;
        card.position.z += (basePos.z + focusLift - card.position.z) * 0.1;
        card.position.y = basePos.y + Math.sin(t * 0.9 + offset) * 0.025;
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(draw);
    };

    const startDraw = () => { if (!raf && inView && !document.hidden) raf = requestAnimationFrame(draw); };
    new IntersectionObserver((entries) => {
      inView = entries[0].isIntersecting;
      startDraw();
    }, { threshold: 0.02 }).observe(stage);
    document.addEventListener("visibilitychange", startDraw);
    window.addEventListener("resize", resize, { passive: true });
    startDraw();
  }

  // Defer 3D boot until after headline text & layout paint
  if ("requestIdleCallback" in window) {
    requestIdleCallback(boot, { timeout: 600 });
  } else {
    setTimeout(boot, 80);
  }
})();
