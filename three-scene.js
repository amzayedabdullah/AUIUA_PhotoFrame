import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const host = document.getElementById("uiu-3d-accent");
if (host) {
  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0, 7);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.prepend(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xf1d1bd, 2.2));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(-3, 4, 5);
    scene.add(keyLight);

    const cap = new THREE.Group();
    scene.add(cap);

    const boardShape = new THREE.Shape();
    boardShape.moveTo(0, 1.45);
    boardShape.lineTo(1.45, 0);
    boardShape.lineTo(0, -1.45);
    boardShape.lineTo(-1.45, 0);
    boardShape.closePath();
    const board = new THREE.Mesh(
      new THREE.ShapeGeometry(boardShape),
      new THREE.MeshStandardMaterial({ color: 0xf16b27, roughness: 0.42, metalness: 0.08, side: THREE.DoubleSide })
    );
    cap.add(board);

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
    const tassel = new THREE.Mesh(
      new THREE.TubeGeometry(tasselCurve, 20, 0.035, 8, false),
      new THREE.MeshStandardMaterial({ color: 0xe9a12b, roughness: 0.6 })
    );
    cap.add(tassel);
    const tasselEnd = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xe9a12b, roughness: 0.6 })
    );
    tasselEnd.position.set(1.25, -1.15, 0.1);
    cap.add(tasselEnd);

    cap.rotation.set(-0.26, -0.32, -0.08);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frameId;
    const draw = (time = 0) => {
      if (!reducedMotion) {
        cap.rotation.y = -0.32 + Math.sin(time * 0.00055) * 0.11;
        cap.rotation.x = -0.26 + Math.sin(time * 0.00075) * 0.045;
        cap.position.y = Math.sin(time * 0.0012) * 0.08;
      }
      renderer.render(scene, camera);
      if (!reducedMotion) frameId = window.requestAnimationFrame(draw);
    };

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    };
    new ResizeObserver(resize).observe(host);
    draw();

    window.addEventListener("pagehide", () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      renderer.dispose();
    }, { once: true });
  } catch (error) {
    console.warn("Three.js accent is unavailable.", error);
  }
}
