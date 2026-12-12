// Registro do Service Worker para uso offline
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Menu lateral e modal
const drawer = document.getElementById('drawer');
const overlay = document.getElementById('drawerOverlay');

const toggleMenu = (open) => {
  drawer.classList.toggle('open', open);
  overlay.classList.toggle('active', open);
};

document.getElementById('openMenuBtn').onclick = () => toggleMenu(true);
document.getElementById('closeMenuBtn').onclick = () => toggleMenu(false);
overlay.onclick = () => toggleMenu(false);

const infoMap = {
  creator: {
    title: 'Criador: Artur Jambapomba',
    html: '<p><strong>Artur Jambapomba</strong> criou o Artur IA Studio para gerar cenários, objetos 3D, personagens, voz e música automaticamente a partir de qualquer texto.</p>'
  },
  smart: {
    title: 'Gerador Universal 3D & Cenas de Diálogo',
    html: '<p>Escreva qualquer história, piada, cenário do mundo ou do universo: o estúdio adapta o cenário 3D, a duração para textos grandes e a animação das personagens.</p>'
  },
  controls: {
    title: 'Controlo de BPM & Volumes',
    html: '<p>Ajuste o BPM para o ritmo da cena e controle separadamente o volume da voz e do fundo musical.</p>'
  }
};

function openInfo(key) {
  toggleMenu(false);
  document.getElementById('modalTitle').innerText = infoMap[key].title;
  document.getElementById('modalBody').innerHTML = infoMap[key].html;
  document.getElementById('infoModal').classList.add('active');
}

function closeInfo() {
  document.getElementById('infoModal').classList.remove('active');
}

// Ficheiros locais opcionais
const hv = document.getElementById('hv');
const ha = document.getElementById('ha');

document.getElementById('vidPick').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  document.getElementById('vLbl').innerText = `🎬 ${file.name}`;
  hv.src = URL.createObjectURL(file);
  hv.load();
};

document.getElementById('audPick').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  document.getElementById('aLbl').innerText = `🎵 ${file.name}`;
  ha.src = URL.createObjectURL(file);
  ha.load();
};

// Elementos de BPM e Volumes
const bpmRange = document.getElementById('bpmRange');
const bpmValue = document.getElementById('bpmValue');
const musicVolRange = document.getElementById('musicVolRange');
const musicVolValue = document.getElementById('musicVolValue');
const voiceVolRange = document.getElementById('voiceVolRange');
const voiceVolValue = document.getElementById('voiceVolValue');

let audioCtx;
let masterGain;
let analyser;
let freqData;
let recDest;
let seqInterval = null;
let speechTimer = null;

let mode = 'video';
let style = 'melodic';
let themeName = 'UNIVERSO & MUNDO 3D';
let scenes = ['Eu tenho a minha, a que o povo cuida e a que os outros inventam.'];
let sceneWorlds = [];
let dur = 25;
let elapsed = 0;
let playing = false;
let isSpeakingNow = false;
let lastTime = null;
let raf = null;

// Pré-carregar vozes disponíveis no navegador/dispositivo
let cachedVoices = [];
function loadVoices() {
  if ('speechSynthesis' in window) {
    cachedVoices = window.speechSynthesis.getVoices() || [];
  }
}
loadVoices();
if ('speechSynthesis' in window && typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function pickBestVoice(preferFemale) {
  loadVoices();
  if (!cachedVoices.length) return null;

  const ptVoices = cachedVoices.filter((v) => /pt/i.test(v.lang));
  const pool = ptVoices.length ? ptVoices : cachedVoices;

  if (preferFemale) {
    const female = pool.find((v) => /female|maria|fernanda|camila|luciana|ines|inês|sofia|vitória|vitoria/i.test(v.name));
    if (female) return female;
  } else {
    const male = pool.find((v) => /male|antónio|antonio|ricardo|felipe|daniel|jorge|bruno/i.test(v.name));
    if (male) return male;
  }
  return pool[0];
}

const avatarProfiles = {
  youngMan: {
    name: 'Jovem Criador',
    skin: '#8d5524',
    skinShadow: '#633815',
    skinHighlight: '#a86b38',
    hair: '#111827',
    hairStyle: 'shortFade',
    shirt: '#0284c7',
    accent: '#38bdf8',
    glasses: false,
    beard: false,
    pitch: 1.0,
    femaleVoice: false
  },
  womanExec: {
    name: 'Apresentadora',
    skin: '#c68642',
    skinShadow: '#9a6128',
    skinHighlight: '#dfa05c',
    hair: '#1f1209',
    hairStyle: 'bun',
    shirt: '#be185d',
    accent: '#f472b6',
    glasses: false,
    beard: false,
    pitch: 1.2,
    femaleVoice: true
  },
  classicMan: {
    name: 'Narrador Sénior',
    skin: '#6f4222',
    skinShadow: '#4a2a13',
    skinHighlight: '#8b5630',
    hair: '#e2e8f0',
    hairStyle: 'classic',
    shirt: '#1e293b',
    accent: '#10b981',
    glasses: true,
    beard: true,
    pitch: 0.9,
    femaleVoice: false
  },
  cyberAi: {
    name: 'Assistente IA',
    skin: '#cbd5e1',
    skinShadow: '#94a3b8',
    skinHighlight: '#f1f5f9',
    hair: '#00e5ff',
    hairStyle: 'visor',
    shirt: '#1e1b4b',
    accent: '#00e5ff',
    glasses: true,
    beard: false,
    pitch: 1.1,
    femaleVoice: true
  }
};

const profileKeys = ['youngMan', 'womanExec', 'classicMan', 'cyberAi'];

const worldPresets = {
  comedyGarage: {
    label: 'DUPLA CÓMICA & OFICINA 3D',
    skyTop: '#1e293b',
    skyBottom: '#334155',
    groundTop: '#27272a',
    groundBottom: '#09090b',
    style: 'upbeat',
    profile: 'youngMan',
    duoComedy: true,
    hasGarageCar: true
  },
  cosmos: {
    label: 'COSMOS & UNIVERSO 3D',
    skyTop: '#02020a',
    skyBottom: '#19133b',
    groundTop: '#08061a',
    groundBottom: '#010105',
    style: 'electronic',
    profile: 'cyberAi',
    hasStars: true,
    hasPlanet: true,
    hasRings: true
  },
  ocean: {
    label: 'MAR & OCEANOS 3D',
    skyTop: '#0369a1',
    skyBottom: '#bae6fd',
    groundTop: '#0284c7',
    groundBottom: '#082f49',
    style: 'chill',
    profile: 'classicMan',
    hasWaves: true,
    hasSun: true,
    hasBoat: true
  },
  storm: {
    label: 'CLIMA & TEMPESTADE 3D',
    skyTop: '#1e293b',
    skyBottom: '#475569',
    groundTop: '#0f172a',
    groundBottom: '#020617',
    style: 'dramatic',
    profile: 'classicMan',
    hasClouds: true,
    hasRain: true
  },
  desertOrSun: {
    label: 'SOL, CALOR & DESERTO 3D',
    skyTop: '#b45309',
    skyBottom: '#fde68a',
    groundTop: '#d97706',
    groundBottom: '#78350f',
    style: 'melodic',
    profile: 'youngMan',
    hasSun: true,
    hasDunes: true
  },
  nature: {
    label: 'NATUREZA & TERRA 3D',
    skyTop: '#0f766e',
    skyBottom: '#99f6e4',
    groundTop: '#15803d',
    groundBottom: '#052e16',
    style: 'chill',
    profile: 'youngMan',
    hasMountains: true,
    hasTrees: true
  },
  cityOrTech: {
    label: 'CIDADES, HISTÓRIA & CIÊNCIA 3D',
    skyTop: '#090d1e',
    skyBottom: '#1e1b4b',
    groundTop: '#111827',
    groundBottom: '#030712',
    style: 'electronic',
    profile: 'cyberAi',
    hasBuildings: true,
    hasRoad: true
  },
  nightDream: {
    label: 'NOITE, SONHOS & MISTÉRIO 3D',
    skyTop: '#040714',
    skyBottom: '#2e1065',
    groundTop: '#0c1024',
    groundBottom: '#03040a',
    style: 'melodic',
    profile: 'womanExec',
    hasStars: true,
    hasMoon: true
  },
  historyDrama: {
    label: 'HISTÓRIA, ÉPICO & DRAMA 3D',
    skyTop: '#18101c',
    skyBottom: '#4c1d24',
    groundTop: '#241418',
    groundBottom: '#0b0608',
    style: 'dramatic',
    profile: 'classicMan',
    hasPillars: true,
    hasEmbers: true
  },
  celebration: {
    label: 'CULTURA, FESTA & VIDA 3D',
    skyTop: '#311068',
    skyBottom: '#be185d',
    groundTop: '#1b0938',
    groundBottom: '#090314',
    style: 'afro',
    profile: 'youngMan',
    hasStageBlocks: true
  }
};

function analyzeWorldForChunk(chunk) {
  const t = chunk.toLowerCase();

  if (/piada|engraçad|engracad|ris|rir|bebé|bebe|criança|crianca|oficina|mecânico|mecanico|ferramenta|chave|pano|inventam|povo cuida/.test(t)) {
    return worldPresets.comedyGarage;
  }
  if (/universo|cosmos|espaço|espaco|planeta|galáxia|galaxia|estrela|órbita|orbita|satélite|satelite|buraco negro|foguete|astronauta|sistema solar|marte|júpiter|jupiter|saturno|nebulosa/.test(t)) {
    return worldPresets.cosmos;
  }
  if (/mar|oceano|praia|onda|água|agua|rio|lago|barco|navio|pesca|submarino|corrente/.test(t)) {
    return worldPresets.ocean;
  }
  if (/chuva|tempestade|trovão|trovao|relâmpago|relampago|furacão|furacao|vento|neve|gelo|inverno|frio|nuvem/.test(t)) {
    return worldPresets.storm;
  }
  if (/deserto|areia|sol|calor|seca|verão|verao|duna|fogo|chama|vulcão|vulcao|ouro/.test(t)) {
    return worldPresets.desertOrSun;
  }
  if (/floresta|árvore|arvore|montanha|vale|campo|planta|animal|selva|natureza|terra|verde|colina/.test(t)) {
    return worldPresets.nature;
  }
  if (/cidade|prédio|predio|edifício|edificio|rua|estrada|carro|comboio|avião|aviao|tecnologia|ciência|ciencia|máquina|maquina|futuro|fábrica|fabrica|porto/.test(t)) {
    return worldPresets.cityOrTech;
  }
  if (/noite|lua|madrugada|sonho|mistério|misterio|sombra|silêncio|silencio|escuro/.test(t)) {
    return worldPresets.nightDream;
  }
  if (/história|historia|antigo|rei|império|imperio|guerra|batalha|luta|herói|heroi|dor|triste|drama|destino|passado|tradição|tradicao/.test(t)) {
    return worldPresets.historyDrama;
  }
  if (/festa|dança|danca|música|musica|alegria|celebração|celebracao|vitória|vitoria|conquista|amor|vida|energia/.test(t)) {
    return worldPresets.celebration;
  }

  const hash = t.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const keys = Object.keys(worldPresets);
  return worldPresets[keys[hash % keys.length]];
}

function splitLongTextIntoScenes(rawText) {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return ['Escreva qualquer assunto do mundo ou do universo para gerar o cenário 3D.'];

  const sentences = clean
    .split(/(?<=[.!?…\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  for (const s of sentences) {
    if (s.length <= 135) {
      chunks.push(s);
    } else {
      const words = s.split(' ');
      let current = '';
      for (const w of words) {
        if ((current + ' ' + w).trim().length > 120) {
          if (current.trim()) chunks.push(current.trim());
          current = w;
        } else {
          current = (current + ' ' + w).trim();
        }
      }
      if (current.trim()) chunks.push(current.trim());
    }
  }
  return chunks.length ? chunks : [clean];
}

function calculateAutoDuration(text, sceneCount) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const estimated = Math.round(words * 0.55 + sceneCount * 2.5);
  return Math.max(18, Math.min(180, estimated));
}

const styleConfigs = {
  melodic: {
    label: 'MELÓDICO',
    defaultBpm: 105,
    wave: 'triangle',
    notes: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25],
    kickSteps: [0, 4],
    snareSteps: [2, 6],
    hatSteps: [1, 3, 5, 7]
  },
  afro: {
    label: 'AFRO-RITMO',
    defaultBpm: 122,
    wave: 'triangle',
    notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00],
    kickSteps: [0, 3, 4],
    snareSteps: [2, 6],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7]
  },
  upbeat: {
    label: 'ANIMADO',
    defaultBpm: 128,
    wave: 'sawtooth',
    notes: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25],
    kickSteps: [0, 2, 4, 6],
    snareSteps: [2, 6],
    hatSteps: [1, 3, 5, 7]
  },
  electronic: {
    label: 'ELETRÓNICO',
    defaultBpm: 132,
    wave: 'sawtooth',
    notes: [246.94, 293.66, 369.99, 440.00, 493.88, 587.33],
    kickSteps: [0, 2, 4, 6],
    snareSteps: [4],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7]
  },
  chill: {
    label: 'CALMO / LOUNGE',
    defaultBpm: 82,
    wave: 'sine',
    notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00],
    kickSteps: [0],
    snareSteps: [4],
    hatSteps: [2, 6]
  },
  dramatic: {
    label: 'ÉPICO / DRAMA',
    defaultBpm: 96,
    wave: 'sawtooth',
    notes: [196.00, 233.08, 293.66, 349.23, 392.00, 466.16],
    kickSteps: [0, 3, 6],
    snareSteps: [2, 5],
    hatSteps: [1, 4, 7]
  }
};

function getMusicGainValue() {
  return ((parseInt(musicVolRange.value, 10) || 0) / 100) * 0.45;
}

function getVoiceVolumeValue() {
  return Math.max(0, Math.min(1, (parseInt(voiceVolRange.value, 10) || 0) / 100));
}

function syncBadgeText() {
  document.getElementById('styleBadge').innerText = `${themeName} • ${bpmRange.value} BPM`;
}

bpmRange.oninput = () => {
  bpmValue.innerText = `${bpmRange.value} BPM`;
  syncBadgeText();
  if (playing && !ha.src) {
    startMelody(document.getElementById('textInput').value.trim() || 'Artur');
  }
};

musicVolRange.oninput = () => {
  musicVolValue.innerText = `${musicVolRange.value}%`;
  const val = getMusicGainValue();
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(val, audioCtx.currentTime, 0.03);
  }
  if (ha.src) {
    ha.volume = Math.min(1, parseInt(musicVolRange.value, 10) / 100);
  }
};

voiceVolRange.oninput = () => {
  voiceVolValue.innerText = `${voiceVolRange.value}%`;
};

function setupAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = getMusicGainValue();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    recDest = audioCtx.createMediaStreamDestination();
    masterGain.connect(analyser);
    analyser.connect(audioCtx.destination);
    analyser.connect(recDest);
  } else {
    masterGain.gain.value = getMusicGainValue();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function tone(freq, d, type = 'triangle', vol = 0.14) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(vol, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + d);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + d + 0.03);
}

function kick() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
  gain.gain.setValueAtTime(0.35, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.16);
}

function snare() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.11);
}

function hihat() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(6200, now);
  gain.gain.setValueAtTime(0.03, now);
  gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.04);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.05);
}

function startMelody(txt) {
  stopMelody();
  if (ha.src) {
    ha.volume = Math.min(1, parseInt(musicVolRange.value, 10) / 100);
    ha.play().catch(() => {});
    return;
  }

  const cfg = styleConfigs[style] || styleConfigs.melodic;
  const bpm = Math.max(60, Math.min(160, parseInt(bpmRange.value, 10) || 110));
  const stepMs = Math.round(60000 / bpm / 2);
  const base = txt || 'Artur';
  let step = 0;

  seqInterval = setInterval(() => {
    if (!playing) return;
    const barStep = step % 8;
    const freq = cfg.notes[(base.charCodeAt(step % base.length) + step) % cfg.notes.length];

    tone(freq, (stepMs / 1000) * 0.9, cfg.wave, 0.13);
    if (step % 4 === 0) {
      tone(freq * 0.5, (stepMs / 1000) * 3.5, 'sine', 0.17);
    }
    if (cfg.kickSteps.includes(barStep)) kick();
    if (cfg.snareSteps.includes(barStep)) snare();
    if (cfg.hatSteps.includes(barStep)) hihat();

    step++;
  }, stepMs);
}

function stopMelody() {
  if (seqInterval) {
    clearInterval(seqInterval);
    seqInterval = null;
  }
  ha.pause();
}

function getProfileForScene(sceneIndex) {
  const chosen = document.getElementById('avatarSelect').value;
  const autoSwitch = document.getElementById('autoSwitchProfile').checked;
  const w = sceneWorlds[sceneIndex] || worldPresets.cosmos;

  if (chosen === 'auto') {
    if (!autoSwitch) return avatarProfiles[w.profile];
    return avatarProfiles[profileKeys[sceneIndex % profileKeys.length]];
  }
  if (!autoSwitch) return avatarProfiles[chosen];
  const startIdx = Math.max(0, profileKeys.indexOf(chosen));
  return avatarProfiles[profileKeys[(startIdx + sceneIndex) % profileKeys.length]];
}

function speakScenes(sceneList) {
  if (speechTimer) {
    clearTimeout(speechTimer);
    speechTimer = null;
  }
  if (!document.getElementById('voiceEnabled').checked) {
    isSpeakingNow = false;
    return;
  }
  if (!('speechSynthesis' in window)) {
    isSpeakingNow = true;
    document.getElementById('statusBar').innerText = 'Este navegador não suporta voz nativa, mas a animação está ativa.';
    return;
  }

  try {
    window.speechSynthesis.cancel();
  } catch (_) {}

  let idx = 0;

  const speakNext = () => {
    if (!playing || idx >= sceneList.length) {
      isSpeakingNow = false;
      return;
    }

    const textToSpeak = sceneList[idx];
    const profile = getProfileForScene(idx);
    const utter = new SpeechSynthesisUtterance(textToSpeak);
    const chosenVoice = pickBestVoice(profile.femaleVoice);

    if (chosenVoice) {
      utter.voice = chosenVoice;
      utter.lang = chosenVoice.lang || 'pt-PT';
    } else {
      utter.lang = 'pt-PT';
    }

    utter.volume = Math.max(0.1, getVoiceVolumeValue());
    utter.pitch = profile.pitch;
    utter.rate = 1.0;

    let finished = false;
    const advance = () => {
      if (finished) return;
      finished = true;
      isSpeakingNow = false;
      idx++;
      if (playing && idx < sceneList.length) {
        speechTimer = setTimeout(speakNext, 180);
      }
    };

    utter.onstart = () => {
      isSpeakingNow = true;
      document.getElementById('statusBar').innerText = `🗣️ A falar: "${textToSpeak.slice(0, 65)}${textToSpeak.length > 65 ? '...' : ''}"`;
    };
    utter.onend = advance;
    utter.onerror = advance;

    try {
      isSpeakingNow = true;
      window.speechSynthesis.speak(utter);
      // Em alguns aparelhos Android o resume ajuda a desbloquear a fila de voz
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      // Segurança caso o navegador não dispare onend em frases longas
      const safetyMs = Math.max(3000, textToSpeak.length * 95);
      speechTimer = setTimeout(() => {
        if (playing && !finished) advance();
      }, safetyMs);
    } catch (_) {
      advance();
    }
  };

  // Pequeno intervalo após cancel() para evitar bloqueio no Android/Chrome
  speechTimer = setTimeout(speakNext, 90);
}

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

function draw3DBox(x, y, w, h, d, frontColor, topColor, sideColor) {
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + d * 0.6, y - d * 0.45);
  ctx.lineTo(x + w + d * 0.6, y - d * 0.45);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = sideColor;
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w + d * 0.6, y - d * 0.45);
  ctx.lineTo(x + w + d * 0.6, y + h - d * 0.45);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = frontColor;
  ctx.fillRect(x, y, w, h);
}

function drawComedyDuoCharacter(sec, x, y, skin, capColor, shirtColor, isRight, speaking, propType) {
  const laughPulse = speaking ? Math.abs(Math.sin(sec * 16)) * 5 : Math.sin(sec * 3) * 2;
  const tilt = speaking ? Math.sin(sec * 6) * (isRight ? -0.06 : 0.06) : 0;

  ctx.save();
  ctx.translate(x, y + laughPulse);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 155, 85, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  draw3DBox(-55, 58, 110, 92, 34, shirtColor, '#64748b', '#1e293b');

  const propBob = Math.sin(sec * 10) * 6;
  if (propType === 'cloth') {
    draw3DBox(isRight ? -85 : 58, 72 + propBob, 34, 42, 14, '#e2e8f0', '#f8fafc', '#94a3b8');
  } else {
    draw3DBox(isRight ? -78 : 62, 62 + propBob, 12, 48, 12, '#cbd5e1', '#f1f5f9', '#475569');
  }

  ctx.save();
  ctx.translate(0, -16);
  ctx.rotate(tilt);

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, 0, 68, 76, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = capColor;
  ctx.beginPath();
  ctx.ellipse(0, -48, 70, 34, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(isRight ? -76 : 12, -52, 64, 12);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-24, -6, 11, 0, Math.PI * 2);
  ctx.arc(24, -6, 11, 0, Math.PI * 2);
  ctx.fill();

  const lookOffset = isRight ? -3 : 3;
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(-24 + lookOffset, -6, 5, 0, Math.PI * 2);
  ctx.arc(24 + lookOffset, -6, 5, 0, Math.PI * 2);
  ctx.fill();

  const openH = speaking ? 6 + Math.abs(Math.sin(sec * 20)) * 12 : 7;
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.ellipse(0, 30, 22, openH, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawUniversal3DWorld(sec, w, energy, profile) {
  const horizonY = canvas.height * 0.56;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, w.skyTop);
  skyGrad.addColorStop(1, w.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvas.width, horizonY);

  const groundGrad = ctx.createLinearGradient(0, horizonY, 0, canvas.height);
  groundGrad.addColorStop(0, w.groundTop);
  groundGrad.addColorStop(1, w.groundBottom);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, canvas.width, canvas.height - horizonY);

  if (w.hasGarageCar) {
    draw3DBox(420, 230, 440, 145, 95, '#334155', '#64748b', '#0f172a');
    draw3DBox(455, 165, 370, 68, 70, '#1e293b', '#475569', '#090d16');
    draw3DBox(450, 110, 380, 18, 85, '#475569', '#94a3b8', '#1e293b');
  }

  if (w.hasStars) {
    for (let i = 0; i < 65; i++) {
      const sx = (i * 173) % canvas.width;
      const sy = (i * 89) % (canvas.height * 0.72);
      const r = 1.4 + ((i + Math.floor(sec * 3)) % 3);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (w.hasSun || w.hasMoon) {
    const orbX = 980;
    const orbY = 145;
    const orbGrad = ctx.createRadialGradient(orbX, orbY, 12, orbX, orbY, 95);
    orbGrad.addColorStop(0, w.hasMoon ? '#f8fafc' : '#fef08a');
    orbGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 95, 0, Math.PI * 2);
    ctx.fill();
  }

  if (w.hasPlanet) {
    const px = 960;
    const py = 185;
    const pGrad = ctx.createRadialGradient(px - 20, py - 20, 12, px, py, 78);
    pGrad.addColorStop(0, '#38bdf8');
    pGrad.addColorStop(0.6, '#1d4ed8');
    pGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(px, py, 78, 0, Math.PI * 2);
    ctx.fill();

    if (w.hasRings) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(px, py, 130, 26, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (w.hasWaves) {
    for (let row = 0; row < 5; row++) {
      const y = horizonY + 25 + row * 56;
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.18 + row * 0.08})`;
      ctx.lineWidth = 3 + row;
      ctx.beginPath();
      for (let x = 0; x <= canvas.width; x += 40) {
        const wy = y + Math.sin(sec * 2.5 + x * 0.015 + row) * (8 + row * 2);
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }

  if (w.hasBoat) {
    const bx = 860 + Math.sin(sec * 1.2) * 32;
    const by = horizonY + 55 + Math.cos(sec * 2.5) * 7;
    draw3DBox(bx, by, 115, 24, 44, '#9a3412', '#ea580c', '#431407');
  }

  if (w.hasClouds) {
    draw3DBox(140, 95, 220, 56, 65, '#334155', '#64748b', '#1e293b');
    draw3DBox(870, 105, 235, 60, 68, '#334155', '#64748b', '#1e293b');
  }

  if (w.hasRain) {
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 97 + sec * 180) % (canvas.width + 100)) - 50;
      const ry = ((i * 61 + sec * 560) % canvas.height);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 22);
      ctx.stroke();
    }
  }

  if (w.hasDunes) {
    ctx.fillStyle = 'rgba(254, 243, 199, 0.16)';
    ctx.beginPath();
    ctx.ellipse(320, horizonY + 120, 460, 85, 0, 0, Math.PI * 2);
    ctx.ellipse(980, horizonY + 165, 520, 95, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (w.hasMountains) {
    ctx.fillStyle = 'rgba(20, 83, 45, 0.65)';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(240, horizonY - 140);
    ctx.lineTo(520, horizonY);
    ctx.lineTo(840, horizonY - 165);
    ctx.lineTo(canvas.width, horizonY);
    ctx.closePath();
    ctx.fill();
  }

  if (w.hasTrees) {
    [130, 260, 980, 1120].forEach((tx, idx) => {
      const sway = Math.sin(sec * 2 + idx) * 4;
      draw3DBox(tx, horizonY - 35, 22, 85, 18, '#78350f', '#92400e', '#451a03');
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(tx + 11 + sway, horizonY - 60, 48, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  if (w.hasBuildings) {
    const bList = [
      { x: 95, y: 175, w: 105, h: 230, d: 44, c: '#1e293b' },
      { x: 220, y: 125, w: 115, h: 280, d: 48, c: '#0f172a' },
      { x: 940, y: 145, w: 110, h: 260, d: 46, c: '#1e293b' },
      { x: 1070, y: 195, w: 105, h: 210, d: 40, c: '#0f172a' }
    ];
    bList.forEach((b) => {
      draw3DBox(b.x, b.y, b.w, b.h, b.d, b.c, '#334155', '#090d16');
      ctx.fillStyle = '#fde04788';
      for (let wy = b.y + 22; wy < b.y + b.h - 24; wy += 36) {
        for (let wx = b.x + 18; wx < b.x + b.w - 22; wx += 28) {
          ctx.fillRect(wx, wy, 11, 15);
        }
      }
    });
  }

  if (w.hasPillars) {
    [150, 280, 960, 1090].forEach((px) => {
      draw3DBox(px, 210, 48, 230, 36, '#57534e', '#a8a29e', '#292524');
    });
  }

  if (w.hasStageBlocks || w.hasEmbers) {
    for (let i = 0; i < 6; i++) {
      const h = 42 + ((i * 29 + Math.floor(sec * 10)) % 85) + energy * 40;
      const bx = 120 + i * 175;
      const col = w.hasEmbers ? '#f97316' : '#ec4899';
      draw3DBox(bx, horizonY + 85 - h, 48, h, 36, col, '#fde047', '#701a75');
    }
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  const vx = canvas.width / 2;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(vx + i * 65, horizonY);
    ctx.lineTo(vx + i * 185, canvas.height);
    ctx.stroke();
  }

  if (w.duoComedy) {
    const leftSpeaking = isSpeakingNow && Math.floor(sec * 2) % 2 === 0;
    const rightSpeaking = isSpeakingNow && !leftSpeaking;
    drawComedyDuoCharacter(sec, 480, 470, '#8d5524', '#78350f', '#1e3a8a', false, leftSpeaking, 'cloth');
    drawComedyDuoCharacter(sec, 800, 470, '#e0ac69', '#0f172a', '#1d4ed8', true, rightSpeaking, 'tool');
  } else {
    drawSingle3DCharacter(sec, canvas.width / 2, 465, 1.05, profile, isSpeakingNow);
  }
}

function drawSingle3DCharacter(sec, x, y, scale, profile, speaking) {
  const breathY = Math.sin(sec * 2.5) * 4;
  const headTilt = speaking ? Math.sin(sec * 5.2) * 0.045 : Math.sin(sec * 1.4) * 0.015;
  const bounce = speaking ? Math.abs(Math.sin(sec * 15)) * 4 : 0;

  ctx.save();
  ctx.translate(x, y + breathY);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 175, 95, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  const torsoGrad = ctx.createLinearGradient(-90, 60, 90, 175);
  torsoGrad.addColorStop(0, profile.shirt);
  torsoGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.ellipse(0, 145, 95, 78, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = profile.skinShadow;
  ctx.fillRect(-20, 26, 40, 44);

  ctx.save();
  ctx.translate(0, -24 - bounce);
  ctx.rotate(headTilt);

  if (profile.hairStyle === 'bun') {
    ctx.fillStyle = profile.hair;
    ctx.beginPath();
    ctx.arc(0, -78, 28, 0, Math.PI * 2);
    ctx.ellipse(0, 12, 74, 92, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = profile.skinShadow;
  ctx.beginPath();
  ctx.ellipse(-62, 4, 11, 18, 0, 0, Math.PI * 2);
  ctx.ellipse(62, 4, 11, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const faceGrad = ctx.createRadialGradient(-18, -18, 12, 0, 0, 76);
  faceGrad.addColorStop(0, profile.skinHighlight);
  faceGrad.addColorStop(0.65, profile.skin);
  faceGrad.addColorStop(1, profile.skinShadow);
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 60, 76, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = profile.hair;
  ctx.beginPath();
  ctx.ellipse(0, -48, 62, 34, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  if (profile.beard) {
    ctx.fillStyle = profile.hair;
    ctx.beginPath();
    ctx.arc(0, 22, 50, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.fill();
  }

  ctx.strokeStyle = profile.hair;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, -22);
  ctx.lineTo(-14, -25);
  ctx.moveTo(14, -25);
  ctx.lineTo(36, -22);
  ctx.stroke();

  if ((sec % 3.6) > 3.45) {
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, -8);
    ctx.lineTo(-16, -8);
    ctx.moveTo(16, -8);
    ctx.lineTo(34, -8);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-25, -8, 10, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(25, -8, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = profile.hairStyle === 'visor' ? '#00e5ff' : '#0f172a';
    ctx.beginPath();
    ctx.arc(-25, -8, 4.5, 0, Math.PI * 2);
    ctx.arc(25, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (profile.glasses) {
    ctx.strokeStyle = profile.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(-42, -18, 34, 20);
    ctx.strokeRect(8, -18, 34, 20);
  }

  ctx.strokeStyle = profile.skinShadow;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(-4, 12);
  ctx.lineTo(3, 14);
  ctx.stroke();

  const mouthH = speaking ? 4 + Math.abs(Math.sin(sec * 18)) * 12 : 2;
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.ellipse(0, 32, speaking ? 15 : 12, mouthH, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function draw(sec) {
  const sceneSpan = Math.max(2.5, dur / Math.max(1, scenes.length));
  const sceneIdx = Math.floor(sec / sceneSpan) % Math.max(1, scenes.length);
  const w = sceneWorlds[sceneIdx] || worldPresets.cosmos;
  const profile = getProfileForScene(sceneIdx);

  if (hv.src && hv.readyState >= 2) {
    ctx.drawImage(hv, 0, 0, canvas.width, canvas.height);
    document.getElementById('modeTag').innerText = '🎬 Vídeo Limpo + Voz';
  } else {
    let energy = 0;
    if (analyser && playing) {
      analyser.getByteFrequencyData(freqData);
      energy = (freqData[1] || 0) / 255;
    }

    drawUniversal3DWorld(sec, w, energy, profile);

    document.getElementById('modeTag').innerText = mode === 'music'
      ? `🎵 ${w.label}`
      : `🎬 ${w.label}`;
  }

  if (playing && (isSpeakingNow || mode === 'music')) {
    const bars = 24;
    const totalW = 360;
    const startX = (canvas.width - totalW) / 2;
    const barW = totalW / bars;
    for (let i = 0; i < bars; i++) {
      const wave = isSpeakingNow
        ? Math.abs(Math.sin(sec * 16 + i * 0.6)) * 26 + 5
        : ((freqData ? freqData[i % freqData.length] : 40) / 255) * 32 + 5;
      ctx.fillStyle = 'rgba(0, 229, 255, 0.75)';
      ctx.fillRect(startX + i * barW, canvas.height - wave - 16, barW - 4, wave);
    }
  }

  const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  document.getElementById('timeLabel').innerText = `${fmt(Math.min(sec, dur))} / ${fmt(dur)}`;
}

function tick(ts) {
  if (!playing) return;
  if (!lastTime) lastTime = ts;
  elapsed += (ts - lastTime) / 1000;
  lastTime = ts;
  if (elapsed >= dur) {
    stopNow(true);
    return;
  }
  draw(elapsed);
  raf = requestAnimationFrame(tick);
}

function autoCreate(selectedMode) {
  const raw = document.getElementById('textInput').value.trim()
    || 'Eu tenho a minha, a que o povo cuida e a que os outros inventam.';
  const selectedStyle = document.getElementById('styleSelect').value;
  const selectedDur = document.getElementById('durationSelect').value;

  mode = selectedMode;
  scenes = splitLongTextIntoScenes(raw);
  sceneWorlds = scenes.map((s) => analyzeWorldForChunk(s));

  const firstWorld = sceneWorlds[0] || worldPresets.cosmos;
  themeName = firstWorld.label;
  style = selectedStyle === 'auto' ? firstWorld.style : selectedStyle;

  dur = selectedDur === 'auto'
    ? calculateAutoDuration(raw, scenes.length)
    : (parseInt(selectedDur, 10) || 30);

  const cfg = styleConfigs[style] || styleConfigs.melodic;
  if (selectedStyle === 'auto') {
    bpmRange.value = cfg.defaultBpm;
    bpmValue.innerText = `${cfg.defaultBpm} BPM`;
  }
  syncBadgeText();

  document.getElementById('monitorTitle').innerText = mode === 'music' ? 'Monitor de Música IA' : 'Monitor Universal 3D';

  setupAudio();
  stopNow(false);
  elapsed = 0;
  lastTime = null;
  playing = true;

  if (hv.src) hv.play().catch(() => {});
  startMelody(raw);
  speakScenes(scenes);
  raf = requestAnimationFrame(tick);

  document.getElementById('statusBar').innerText = `Cenário 3D de ${dur}s gerado (${scenes.length} parte(s)) para o seu texto!`;
}

function stopNow(reset) {
  playing = false;
  isSpeakingNow = false;
  if (speechTimer) {
    clearTimeout(speechTimer);
    speechTimer = null;
  }
  stopMelody();
  hv.pause();
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
  if (raf) cancelAnimationFrame(raf);
  if (reset) {
    elapsed = 0;
    draw(0);
  }
}

document.getElementById('btnCreateVideo').onclick = () => autoCreate('video');
document.getElementById('btnCreateMusic').onclick = () => autoCreate('music');

document.getElementById('pauseBtn').onclick = () => {
  if (playing) {
    stopNow(false);
  } else {
    setupAudio();
    playing = true;
    lastTime = null;
    if (hv.src) hv.play().catch(() => {});
    startMelody(document.getElementById('textInput').value.trim() || 'Artur');
    speakScenes(scenes);
    raf = requestAnimationFrame(tick);
  }
};

document.getElementById('stopBtn').onclick = () => stopNow(true);

let recorder;
let chunks = [];

document.getElementById('exportBtn').onclick = () => {
  if (recorder && recorder.state === 'recording') {
    recorder.stop();
    return;
  }
  autoCreate(mode);
  chunks = [];
  const tracks = [
    ...canvas.captureStream(30).getVideoTracks(),
    ...(recDest ? recDest.stream.getAudioTracks() : [])
  ];
  recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: 'video/webm' });
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  recorder.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = `Artur_IA_Universo_${mode}_${Date.now()}.webm`;
    a.click();
    stopNow(true);
  };
  recorder.start(1000);
  document.getElementById('statusBar').innerText = 'A gravar vídeo do cenário 3D...';
};

draw(0);
