import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { gsap } from "gsap";

const TILT_RANGE_X = 0.20;
const TILT_RANGE_Y = 0.60;
const TILT_EASE = 0.095;
const CARD_TRAVEL_PX = 6;
const CARD_TILT_DEG = 3;

const hero = document.querySelector("[data-home-v2]");
if (hero) {
  const stage = hero.querySelector("[data-home-v2-stage]");
  const canvas = hero.querySelector("[data-home-v2-canvas]");
  const headline = hero.querySelector("[data-home-v2-headline]");
  const subheading = hero.querySelector("[data-home-v2-subheading]");
  const actions = hero.querySelector("[data-home-v2-actions]");
  const cards = [
    { element: hero.querySelector(".home-v2-panel-one"), depth: 0.7 },
    { element: hero.querySelector(".home-v2-panel-two"), depth: 1 }
  ].filter((card) => card.element);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const deviceMemory = Number(navigator.deviceMemory) || 0;
  const cores = Number(navigator.hardwareConcurrency) || 0;
  const lowPower = (deviceMemory > 0 && deviceMemory <= 4) || (cores > 0 && cores <= 4) || Boolean(connection && connection.saveData);
  let introTimeline = null;
  reducedMotion.addEventListener?.("change", (event) => {
    if (event.matches && introTimeline) {
      introTimeline.progress(1).kill();
      hero.classList.remove("home-v2-intro-running");
      introTimeline = null;
      // The intro tweens the header items; never leave an inline transform
      // on them (even identity) or they become containing blocks that trap
      // the absolutely-positioned dropdown panels inside the nav item.
      document.querySelectorAll(".site-header .mm-item, .site-header .mm-list, .site-header .button").forEach((el) => {
        gsap.set(el, { clearProps: "transform" });
      });
    }
  });
  const motionTokens = Object.freeze({
    intro: { duration: 1.62, ease: "power3.out", wordStagger: 0.055, lineStagger: 0.13 },
    emphasis: { duration: 0.48, ease: "power2.out" },
    pixelRatio: 1
  });

  const supportsWebGL = () => {
    try {
      return Boolean(document.createElement("canvas").getContext("webgl2"));
    } catch (error) {
      return false;
    }
  };

  function playIntro() {
    if (reducedMotion.matches) return;
    const header = document.querySelector(".site-header");
    const brand = header?.querySelector(".brand");
    const navItems = header ? header.querySelectorAll(".site-nav > *, .site-nav .mm-item, .site-header .button") : [];
    const lines = headline ? [...headline.querySelectorAll(".home-v2-title-line")] : [];
    const words = lines.map((line) => [...line.querySelectorAll(".home-v2-title-word")]);
    const accentLines = lines.filter((line) => line.classList.contains("home-v2-title-accent"));
    const tl = gsap.timeline({ defaults: { ease: motionTokens.intro.ease }, onComplete: () => {
      hero.classList.remove("home-v2-intro-running");
      // Belt and braces with the tween clearProps below: no inline transform
      // may survive on header items (see the reduced-motion handler above).
      if (navItems.length) gsap.set(navItems, { clearProps: "transform" });
    } });
    introTimeline = tl;
    hero.classList.add("home-v2-intro-running");

    if (brand) tl.fromTo(brand, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.24 }, 0);
    // clearProps: GSAP otherwise leaves transform: translate(0px, 0px) inline
    // forever, and any transform (even identity) on .mm-item/.mm-list makes
    // it the containing block for .mm-panel, crushing the mega menu into a
    // narrow strip under its trigger.
    if (navItems.length) tl.fromTo(navItems, { autoAlpha: 0, y: 5 }, { autoAlpha: 1, y: 0, duration: 0.28, stagger: 0.025, clearProps: "transform" }, 0.05);

    lines.forEach((line, lineIndex) => {
      const lineWords = words[lineIndex];
      const start = 0.17 + lineIndex * motionTokens.intro.lineStagger;
      tl.fromTo(lineWords, { yPercent: 112, autoAlpha: 0 }, {
        yPercent: 0,
        autoAlpha: 1,
        duration: 0.42,
        stagger: motionTokens.intro.wordStagger,
        ease: "power3.out"
      }, start);
    });
    if (accentLines.length) {
      tl.fromTo(accentLines, { textShadow: "0 0 0 transparent" }, {
        textShadow: "0 0 18px color-mix(in srgb, var(--teal-bright) 30%, transparent)",
        duration: 0.42,
        ease: motionTokens.emphasis.ease,
        yoyo: true,
        repeat: 1
      }, 0.75);
    }
    if (subheading) tl.fromTo(subheading, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.34 }, 0.98);
    if (actions) tl.fromTo(actions.children, { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.34, stagger: 0.08 }, 1.13);
    return tl;
  }

  if (stage && canvas && !lowPower && supportsWebGL()) {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
    } catch (error) {
      renderer = null;
    }

    if (renderer) {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 1000);
      camera.position.set(0, 0, 250);
      // Neutral white light so the extruded mark keeps the exact fills of
      // static/assets/brand/logo/blowhorn-icon.svg (coral, yellow, slate,
      // teal, white, near-black) instead of picking up a coloured cast.
      scene.add(new THREE.AmbientLight("#FFFFFF", 0.82));
      const keyLight = new THREE.DirectionalLight("#FFFFFF", 0.24);
      keyLight.position.set(-42, 65, 95);
      scene.add(keyLight);

      const tiltGroup = new THREE.Group();
      const markGroup = new THREE.Group();
      tiltGroup.add(markGroup);
      scene.add(tiltGroup);
      let resizeTimer = 0;
      const resize = () => {
        const bounds = stage.getBoundingClientRect();
        const width = Math.max(1, bounds.width);
        const height = Math.max(1, bounds.height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, motionTokens.pixelRatio));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      const scheduleResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 120);
      };
      const resizeObserver = new ResizeObserver(scheduleResize);
      window.addEventListener("resize", scheduleResize, { passive: true });
      resize();
      resizeObserver.observe(stage);

      const loader = new SVGLoader();
      // Async so the geometry build can yield between paths (below) instead
      // of one long task that blocks first paint and input on slower CPUs.
      loader.load(hero.dataset.logoSrc, async (svg) => {
        // ExtrudeGeometry is the expensive part of init. Build it in
        // time-budgeted chunks: once a chunk passes ~25 ms of main-thread
        // work, yield (scheduler.yield where available, else a macrotask)
        // so no single task approaches the 50 ms long-task threshold on
        // slow CPUs. The finished scene is identical.
        const yieldChunk = () => (window.scheduler && window.scheduler.yield
          ? window.scheduler.yield()
          : new Promise((resolve) => setTimeout(resolve, 0)));
        let chunkStart = performance.now();
        for (let pathIndex = 0; pathIndex < svg.paths.length; pathIndex++) {
          const path = svg.paths[pathIndex];
          // Use the fill exactly as authored in the SVG (SVGLoader resolves
          // inherited fills from the parent <g>), so the 3D mark matches the
          // static logo and its inline poster colour for colour.
          const sourceFill = (path.userData.style.fill || "#00B39F").trim().toUpperCase();
          const fill = /^#[0-9A-F]{6}$/.test(sourceFill) ? sourceFill : "#00B39F";
          const part = new THREE.Group();
          part.position.z = pathIndex * 0.08;
          for (const shape of path.toShapes()) {
            const geometry = new THREE.ExtrudeGeometry(shape, {
              depth: 4,
              bevelEnabled: true,
              bevelSegments: 2,
              steps: 1,
              bevelSize: 1.2,
              bevelThickness: 1.2
            });
            geometry.computeVertexNormals();
            // Basic shading keeps every face at its authored SVG fill. The
            // extruded silhouette still gives the mark depth without lights
            // darkening teal/coral or shifting the yellow ring.
            const material = new THREE.MeshBasicMaterial({ color: fill, side: THREE.DoubleSide });
            part.add(new THREE.Mesh(geometry, material));
            if (performance.now() - chunkStart > 25) {
              await yieldChunk();
              chunkStart = performance.now();
            }
          }
          markGroup.add(part);
        }

        if (!markGroup.children.length) return;
        const bounds = new THREE.Box3().setFromObject(markGroup);
        const center = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const scale = 100 / Math.max(size.x, size.y);
        markGroup.scale.set(scale, -scale, scale);
        markGroup.position.set(-center.x * scale, center.y * scale, 0);
        const intro = playIntro();
        if (intro) {
          intro.fromTo(tiltGroup.position, { y: -18 }, { y: 0, duration: 0.46, ease: "power3.out" }, 0.55);
          intro.fromTo(markGroup.scale, { x: scale * 0.94, y: -scale * 0.94, z: scale * 0.94 }, {
            x: scale, y: -scale, z: scale, duration: 0.62, ease: "power3.out"
          }, 0.55);
        }
        startMotion();
      }, undefined, () => {
        // The SVG fallback remains visible if the local logo cannot be loaded.
      });

      const target = { x: 0, y: 0 };
      const current = { x: 0, y: 0 };
      let visible = true;
      let pageVisible = true;
      let motionReduced = reducedMotion.matches;
      let contextLost = false;
      let pointerFine = false;
      let onPointerMove;
      let onPointerLeave;
      let onVisibilityChange;
      let onMotionChange;
      let onContextLost;
      let onContextRestored;

      function startMotion() {
        const pointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
        pointerFine = pointerQuery.matches;
        onPointerMove = (event) => {
          const bounds = stage.getBoundingClientRect();
          const pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
          const pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
          target.x = pointerY * -TILT_RANGE_X;
          target.y = pointerX * TILT_RANGE_Y;
        };
        onPointerLeave = () => { target.x = 0; target.y = 0; };
        if (pointerFine) {
          stage.addEventListener("pointermove", onPointerMove, { passive: true });
          stage.addEventListener("pointerleave", onPointerLeave, { passive: true });
        }

        const drawFrame = () => {
          if (motionReduced || document.hidden || !pageVisible) return;
          renderer.render(scene, camera);
        };
        const render = () => {
          if (motionReduced || document.hidden || !pageVisible) return;
          current.x += (target.x - current.x) * TILT_EASE;
          current.y += (target.y - current.y) * TILT_EASE;
          tiltGroup.rotation.x = current.x;
          tiltGroup.rotation.y = current.y;
          const pointerX = THREE.MathUtils.clamp(current.y / TILT_RANGE_Y, -1, 1);
          const pointerY = THREE.MathUtils.clamp(current.x / -TILT_RANGE_X, -1, 1);
          cards.forEach(({ element, depth }) => {
            const translateX = pointerX * CARD_TRAVEL_PX * depth;
            const translateY = pointerY * CARD_TRAVEL_PX * depth;
            const rotateX = pointerY * CARD_TILT_DEG * depth;
            const rotateY = pointerX * CARD_TILT_DEG * depth;
            element.style.transform = `translate3d(${translateX.toFixed(2)}px, ${translateY.toFixed(2)}px, 0) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
          });
          drawFrame();
        };
        const updateLoop = () => renderer.setAnimationLoop(!contextLost && !motionReduced && pageVisible && visible ? render : null);
        onContextLost = (event) => {
          event.preventDefault();
          contextLost = true;
          renderer.setAnimationLoop(null);
          stage.classList.remove("is-live");
        };
        onContextRestored = () => {
          contextLost = false;
          if (!motionReduced) stage.classList.add("is-live");
          updateLoop();
        };
        canvas.addEventListener("webglcontextlost", onContextLost);
        canvas.addEventListener("webglcontextrestored", onContextRestored);
        function syncMotion(shouldReduce = reducedMotion.matches) {
          motionReduced = shouldReduce;
          if (motionReduced) {
            renderer.setAnimationLoop(null);
            stage.classList.remove("is-live");
            target.x = target.y = current.x = current.y = 0;
            tiltGroup.rotation.set(0, 0, 0);
            cards.forEach(({ element }) => { element.style.transform = ""; });
            return;
          }

          if (!contextLost) stage.classList.add("is-live");
          updateLoop();
        }

        const observer = new IntersectionObserver((entries) => {
          visible = entries.some((entry) => entry.isIntersecting);
          updateLoop();
        }, { threshold: 0.01 });
        observer.observe(hero);
        onVisibilityChange = () => {
          pageVisible = !document.hidden;
          updateLoop();
        };
        document.addEventListener("visibilitychange", onVisibilityChange);
        onMotionChange = (event) => syncMotion(event.matches);
        reducedMotion.addEventListener?.("change", onMotionChange);
        syncMotion();

        // Lifecycle: a persisted pagehide only parks the page in the back/
        // forward cache - the same JS objects are restored on pageshow, so
        // nothing may be destroyed there (the loop and observer are paused
        // and resumed instead). Full teardown runs only on a real unload.
        let tornDown = false;
        const teardown = () => {
          if (tornDown) return;
          tornDown = true;
          renderer.setAnimationLoop(null);
          resizeObserver.disconnect();
          window.removeEventListener("resize", scheduleResize);
          clearTimeout(resizeTimer);
          observer.disconnect();
          canvas.removeEventListener("webglcontextlost", onContextLost);
          canvas.removeEventListener("webglcontextrestored", onContextRestored);
          reducedMotion.removeEventListener?.("change", onMotionChange);
          document.removeEventListener("visibilitychange", onVisibilityChange);
          if (pointerFine) {
            stage.removeEventListener("pointermove", onPointerMove);
            stage.removeEventListener("pointerleave", onPointerLeave);
          }
        };
        window.addEventListener("pagehide", (event) => {
          if (event.persisted) {
            renderer.setAnimationLoop(null);
            return;
          }
          teardown();
        });
        window.addEventListener("pageshow", (event) => {
          if (!event.persisted || tornDown) return;
          resize();
          syncMotion();
        });
      }
    }
  } else {
    playIntro();
  }
}
