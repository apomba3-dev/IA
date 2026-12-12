window.Artur3DEngine = (function () {
  let renderer = null;
  let scene = null;
  let camera = null;
  let heroMesh = null;
  let ringMesh = null;
  let ready = false;

  const presets = {
    celebration: { key: 'celebration', label: 'ESTÚDIO 3D', style: 'afro', color: 0x06b6d4 },
    energy: { key: 'energy', label: 'ENERGIA 3D', style: 'upbeat', color: 0xf59e0b },
    chill: { key: 'chill', label: 'CALMO 3D', style: 'chill', color: 0x38bdf8 },
    epic: { key: 'epic', label: 'ÉPICO 3D', style: 'dramatic', color: 0xa855f7 }
  };

  function init(container, fallbackCanvas) {
    if (!window.THREE || !container) return false;
    try {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 360;

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.domElement.id = 'threeCanvas';
      renderer.domElement.style.display = 'none';

      if (fallbackCanvas) {
        fallbackCanvas.style.display = 'none';
      }
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
      camera.position.z = 5;

      const light = new THREE.PointLight(0xffffff, 2.2, 20);
      light.position.set(2, 3, 4);
      scene.add(light);
      scene.add(new THREE.AmbientLight(0x64748b, 1.1));

      const geo = new THREE.IcosahedronGeometry(1.15, 1);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        roughness: 0.25,
        metalness: 0.4,
        wireframe: false
      });
      heroMesh = new THREE.Mesh(geo, mat);
      scene.add(heroMesh);

      const ringGeo = new THREE.TorusGeometry(1.75, 0.04, 12, 48);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x818cf8 });
      ringMesh = new THREE.Mesh(ringGeo, ringMat);
      scene.add(ringMesh);

      ready = true;
      return true;
    } catch (_) {
      ready = false;
      return false;
    }
  }

  function resize(container) {
    if (!ready || !renderer || !camera || !container) return;
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 360;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function resetScene() {
    if (!ready || !heroMesh || !ringMesh) return;
    heroMesh.rotation.set(0, 0, 0);
    ringMesh.rotation.set(0, 0, 0);
    heroMesh.scale.set(1, 1, 1);
  }

  function analyzeChunk(text) {
    const t = (text || '').toLowerCase();
    if (/calmo|paz|noite|suave|relax/.test(t)) return presets.chill;
    if (/épico|guerra|poder|sombra|drama/.test(t)) return presets.epic;
    if (/festa|dança|energia|rápido|top/.test(t)) return presets.energy;
    return presets.celebration;
  }

  function render(sec, presetKey, energy = 0) {
    if (!ready || !renderer || !scene || !camera) return;
    const p = presets[presetKey] || presets.celebration;

    if (heroMesh) {
      heroMesh.material.color.setHex(p.color);
      heroMesh.rotation.y = sec * 0.7;
      heroMesh.rotation.x = sec * 0.35;
      const s = 1 + energy * 0.25;
      heroMesh.scale.set(s, s, s);
    }
    if (ringMesh) {
      ringMesh.rotation.z = -sec * 0.5;
      ringMesh.rotation.x = Math.sin(sec * 0.8) * 0.4;
    }

    renderer.render(scene, camera);
  }

  function getCanvas() {
    return renderer ? renderer.domElement : null;
  }

  function isReady() {
    return ready;
  }

  return { init, resize, resetScene, analyzeChunk, render, getCanvas, isReady, presets };
})();
