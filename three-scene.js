const host = document.getElementById("uiu-3d-accent");

if (host) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let scene;
  let camera;
  let renderer;
  let cap;
  let orbit;
  let resizeObserver;
  let intersectionObserver;
  let frameId = 0;
  let lastFrameTime = 0;
  let inView = false;
  let initialized = false;
  let disposed = false;

  const render = () => {
    if (!renderer || disposed) return;
    renderer.render(scene, camera);
  };

  const stop = () => {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrameTime = 0;
  };

  const animate = time => {
    frameId = 0;
    if (disposed || !inView || document.hidden || reducedMotion.matches) return;

    // Keep the motion gentle while drawing smoothly at the display refresh rate.
    if (time - lastFrameTime >= 1000 / 60) {
      lastFrameTime = time;
      cap.rotation.y = -0.32 + Math.sin(time * 0.00042) * 0.13;
      cap.rotation.x = -0.26 + Math.sin(time * 0.00057) * 0.045;
      cap.position.y = Math.sin(time * 0.00075) * 0.07;
      orbit.rotation.z = time * 0.000085;
      orbit.rotation.x = 0.16 + Math.sin(time * 0.0002) * 0.06;
      render();
    }
    frameId = window.requestAnimationFrame(animate);
  };

  const start = () => {
    if (!initialized || disposed || !inView || document.hidden) return;
    if (reducedMotion.matches) {
      render();
      return;
    }
    if (!frameId) frameId = window.requestAnimationFrame(animate);
  };

  const sizeRenderer = () => {
    if (!renderer || disposed) return;
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  };

  const initialize = async () => {
    if (initialized || disposed) return;
    initialized = true;

    try {
      // Load Three.js only after the intro is near the viewport and the browser is idle.
      const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
      if (disposed) return;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
      camera.position.set(0, 0, 7);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        powerPreference: "low-power"
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.prepend(renderer.domElement);
      host.querySelector(".accent-fallback")?.remove();

      scene.add(new THREE.HemisphereLight(0xffffff, 0xf1d1bd, 1.8));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
      keyLight.position.set(-3, 4, 5);
      scene.add(keyLight);

      // A softly orbiting ring-and-spark backdrop frames the small graduation cap.
      orbit = new THREE.Group();
      scene.add(orbit);
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: 0xef6a24,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
      });
      const goldRingMaterial = new THREE.MeshBasicMaterial({
        color: 0xf2b66e,
        transparent: true,
        opacity: 0.24,
        depthWrite: false
      });
      const ringGeometry = new THREE.TorusGeometry(1.72, 0.012, 5, 72);
      const ringA = new THREE.Mesh(ringGeometry, ringMaterial);
      ringA.rotation.set(0.94, 0.18, -0.22);
      orbit.add(ringA);
      const ringB = new THREE.Mesh(ringGeometry, goldRingMaterial);
      ringB.rotation.set(1.15, -0.7, 0.4);
      ringB.scale.set(0.82, 1.04, 0.9);
      orbit.add(ringB);

      const sparkGeometry = new THREE.OctahedronGeometry(0.045, 0);
      const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xf17632 });
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const spark = new THREE.Mesh(sparkGeometry, sparkMaterial);
        spark.position.set(Math.cos(angle) * 1.68, Math.sin(angle) * 1.68, (i % 3 - 1) * 0.1);
        spark.scale.setScalar(i % 2 ? 0.75 : 1.2);
        orbit.add(spark);
      }

      cap = new THREE.Group();
      scene.add(cap);
      const boardShape = new THREE.Shape();
      boardShape.moveTo(0, 1.45);
      boardShape.lineTo(1.45, 0);
      boardShape.lineTo(0, -1.45);
      boardShape.lineTo(-1.45, 0);
      boardShape.closePath();
      cap.add(new THREE.Mesh(
        new THREE.ShapeGeometry(boardShape),
        new THREE.MeshStandardMaterial({ color: 0xf16b27, roughness: 0.42, metalness: 0.08, side: THREE.DoubleSide })
      ));

      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.84, 0.55, 4, 1),
        new THREE.MeshStandardMaterial({ color: 0x292522, roughness: 0.55, metalness: 0.04 })
      );
      crown.rotation.y = Math.PI / 4;
      crown.rotation.x = Math.PI / 2;
      crown.position.z = -0.32;
      cap.add(crown);

      const tasselCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.2, 0, 0.05),
        new THREE.Vector3(1.28, -0.42, 0.12),
        new THREE.Vector3(1.2, -0.85, 0.1),
        new THREE.Vector3(1.25, -1.12, 0.1)
      ]);
      cap.add(new THREE.Mesh(
        new THREE.TubeGeometry(tasselCurve, 16, 0.035, 6, false),
        new THREE.MeshStandardMaterial({ color: 0xe9a12b, roughness: 0.6 })
      ));
      const tasselEnd = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xe9a12b, roughness: 0.6 })
      );
      tasselEnd.position.set(1.25, -1.15, 0.1);
      cap.add(tasselEnd);

      cap.rotation.set(-0.26, -0.32, -0.08);
      sizeRenderer();
      resizeObserver = new ResizeObserver(sizeRenderer);
      resizeObserver.observe(host);
      start();
    } catch (error) {
      initialized = false;
      console.warn("Three.js accent is unavailable.", error);
    }
  };

  const scheduleInitialize = () => {
    if (!inView || initialized || disposed) return;
    if ("requestIdleCallback" in window) window.requestIdleCallback(initialize, { timeout: 1200 });
    else window.setTimeout(initialize, 120);
  };

  if ("IntersectionObserver" in window) {
    intersectionObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) scheduleInitialize();
      else stop();
    }, { rootMargin: "160px" });
    intersectionObserver.observe(host);
  } else {
    inView = true;
    scheduleInitialize();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });
  reducedMotion.addEventListener?.("change", () => {
    stop();
    if (!reducedMotion.matches) start();
  });
  window.addEventListener("pagehide", () => {
    disposed = true;
    stop();
    intersectionObserver?.disconnect();
    resizeObserver?.disconnect();
    if (renderer) {
      scene.traverse(object => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
        else object.material?.dispose();
      });
      renderer.dispose();
    }
  }, { once: true });
}
