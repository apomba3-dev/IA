// Motor 3D Real baseado em Three.js para o Artur IA Studio
window.Artur3DEngine = (function () {
  let scene = null;
  let camera = null;
  let renderer = null;
  let group = null;
  let activeKey = '';
  let ready = false;

  const presets = {
    cosmos: { key: 'cosmos', label: 'COSMOS 3D', style: 'electronic', bg: '#040614' },
    ocean: { key: 'ocean', label: 'OCEANO 3D', style: 'chill', bg: '#06283d' },
    city: { key: 'city', label: 'CIDADE 3D', style: 'electronic', bg: '#090d1e' },
    nature: { key: 'nature', label: 'NATUREZA 3D', style: 'chill', bg: '#072419' },
    celebration: { key: 'celebration', label: 'RITMO 3D', style: 'afro', bg: '#140929' }
  };

  function analyzeChunk(chunk) {
    const t = (chunk || '').toLowerCase();
    if (/universo|cosmos|espaço|espaco|planeta|galáxia|galaxia|estrela|órbita|orbita|foguete/.test(t)) return presets.cosmos;
    if (/mar|oceano|praia|onda|água|agua|rio|lago|barco|navio/.test(t)) return presets.ocean;
    if (/cidade|prédio|predio|edifício|edificio|rua|estrada|carro|tecnologia/.test(t)) return presets.city;
    if (/floresta|árvore|arvore|montanha|vale|campo|natureza|terra|verde/.test(t)) return presets.nature;
    return presets.celebration;
  }

  function clearGroup() {
    if (!group) return;
    while (group.children.length > 0) {
      const obj = group.children[0];
      group.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    }
  }

  function buildObjects(key) {
    if (!ready || !group || !scene) return;
    clearGroup();

    const p = presets[key] || presets.celebration;
    scene.background = new THREE.Color(p.bg);

    if (key === 'cosmos') {
      const planet = new THREE.Mesh(
        new THREE.SphereGeometry(1.3, 32, 32),
        new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.35, metalness: 0.25 })
      );
      planet.position.set(0, 1.0, 0);
      group.add(planet);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.08, 16, 64),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.25, metalness: 0.6 })
      );
      ring.position.set(0, 1.0, 0);
      ring.rotation.x = Math.PI / 2.6;
      group.add(ring);
    } else if (key === 'ocean') {
      for (let i = -2; i <= 2; i++) {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 0.45, 1.05),
          new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.3 })
        );
        block.position.set(i * 1.4, 0.2, 0);
        group.add(block);
      }
    } else if (key === 'city') {
      const heights = [1.4, 2.3, 1.8, 2.7, 1.5];
      heights.forEach((h, idx) => {
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, h, 0.95),
          new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.4 })
        );
        tower.position.set((idx - 2) * 1.45, h / 2 - 1.1, 0);
        group.add(tower);
      });
    } else if (key === 'nature') {
      for (let i = -2; i <= 2; i++) {
        const peak = new THREE.Mesh(
          new THREE.ConeGeometry(0.95, 2.1, 6),
          new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.7 })
        );
        peak.position.set(i * 1.5, 0.0, 0);
        group.add(peak);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 1.2 + i * 0.25, 0.75),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? '#ec4899' : '#f59e0b',
            roughness: 0.35,
            metalness: 0.25
          })
        );
        bar.position.set((i - 2) * 1.35, 0.4, 0);
        group.add(bar);
      }
    }
  }

  function init(containerEl, fallbackCanvas) {
    if (typeof THREE === 'undefined' || !containerEl) return false;
    try {
      scene = new THREE.Scene();
      scene.background = new THREE.Color('#070b16');

      const w = containerEl.clientWidth || 1280;
      const h = containerEl.clientHeight || 720;

      camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
      camera.position.set(0, 2.2, 7.5);
      camera.lookAt(0, 0.8, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';

      if (fallbackCanvas) fallbackCanvas.style.display = 'none';
      containerEl.appendChild(renderer.domElement);

      const amb = new THREE.AmbientLight('#ffffff', 0.75);
      scene.add(amb);

      const dir = new THREE.DirectionalLight('#38bdf8', 1.5);
      dir.position.set(4, 7, 5);
      scene.add(dir);

      const grid = new THREE.GridHelper(18, 18, '#38bdf8', '#1e293b');
      grid.position.y = -1.2;
      scene.add(grid);

      group = new THREE.Group();
      scene.add(group);

      ready = true;
      activeKey = 'cosmos';
      buildObjects('cosmos');
      return true;
    } catch (_) {
      ready = false;
      return false;
    }
  }

  function resize(containerEl) {
    if (!ready || !renderer || !camera || !containerEl) return;
    const w = containerEl.clientWidth || 1280;
    const h = containerEl.clientHeight || 720;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function render(sec, presetKey, energy) {
    if (!ready || !scene || !camera || !renderer) return;
    if (activeKey !== presetKey) {
      activeKey = presetKey;
      buildObjects(presetKey);
    }
    if (group) {
      group.rotation.y = sec * 0.65;
      group.children.forEach((child, idx) => {
        if (child.geometry && child.geometry.type === 'BoxGeometry') {
          child.scale.y = 0.8 + Math.abs(Math.sin(sec * 3 + idx)) * 0.7 + (energy || 0) * 0.4;
        }
      });
    }
    camera.position.x = Math.sin(sec * 0.45) * 1.6;
    camera.lookAt(0, 0.8, 0);
    renderer.render(scene, camera);
  }

  function getCanvas() {
    return renderer ? renderer.domElement : null;
  }

  return {
    presets,
    analyzeChunk,
    init,
    resize,
    render,
    getCanvas,
    isReady: () => ready
  };
})();
