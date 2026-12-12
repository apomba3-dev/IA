// Registro do Service Worker para uso offline
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Menu lateral e modal do criador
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
    html: '<p><strong>Artur Jambapomba</strong> desenvolveu o Artur IA Studio para criação automática de vídeos e músicas a partir de texto, com BPM, ritmos, melodia e narração por voz.</p>'
  },
  others: {
    title: 'Outros Projetos',
    html: '<ul><li><strong>Estúdio de Texto para Vídeo e Música</strong></li><li><strong>Montagem Sequencial de Vídeos Longos</strong></li><li><strong>Ferramentas Offline & Mobilidade</strong></li></ul>'
  },
  controls: {
    title: 'Controlo de BPM & Volumes',
    html: '<p>Ajuste o <strong>BPM</strong> (60–160) para controlar a velocidade da batida/melodia e ajuste separadamente o <strong>Volume da Melodia</strong> e o <strong>Volume da Voz</strong>.</p>'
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

let mode = 'video';
let style = 'melodic';
let scenes = ['Artur Jambapomba • IA Studio'];
let dur = 30;
let elapsed = 0;
let playing = false;
let lastTime = null;
let raf = null;

const styleConfigs = {
  melodic: {
    label: 'MELÓDICO',
    defaultBpm: 105,
    wave: 'triangle',
    notes: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25],
    kickSteps: [0, 4],
    snareSteps: [2, 6],
    hatSteps: [1, 3, 5, 7],
    bgStart: '#0f172a',
    bgEnd: '#2e1065'
  },
  afro: {
    label: 'AFRO-RITMO',
    defaultBpm: 122,
    wave: 'triangle',
    notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00],
    kickSteps: [0, 3, 4],
    snareSteps: [2, 6],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7],
    bgStart: '#1f1206',
    bgEnd: '#4c1d07'
  },
  upbeat: {
    label: 'ANIMADO',
    defaultBpm: 128,
    wave: 'sawtooth',
    notes: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25],
    kickSteps: [0, 2, 4, 6],
    snareSteps: [2, 6],
    hatSteps: [1, 3, 5, 7],
    bgStart: '#180933',
    bgEnd: '#082747'
  },
  electronic: {
    label: 'ELETRÓNICO',
    defaultBpm: 132,
    wave: 'sawtooth',
    notes: [246.94, 293.66, 369.99, 440.00, 493.88, 587.33],
    kickSteps: [0, 2, 4, 6],
    snareSteps: [4],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7],
    bgStart: '#071b26',
    bgEnd: '#1e1b4b'
  },
  chill: {
    label: 'CALMO / LOUNGE',
    defaultBpm: 82,
    wave: 'sine',
    notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00],
    kickSteps: [0],
    snareSteps: [4],
    hatSteps: [2, 6],
    bgStart: '#07222b',
    bgEnd: '#102a43'
  },
  dramatic: {
    label: 'ÉPICO / DRAMA',
    defaultBpm: 96,
    wave: 'sawtooth',
    notes: [196.00, 233.08, 293.66, 349.23, 392.00, 466.16],
    kickSteps: [0, 3, 6],
    snareSteps: [2, 5],
    hatSteps: [1, 4, 7],
    bgStart: '#09090b',
    bgEnd: '#3b0764'
  }
};

function getMusicGainValue() {
  return (parseInt(musicVolRange.value, 10) || 0) / 100 * 0.55;
}

function getVoiceVolumeValue() {
  return (parseInt(voiceVolRange.value, 10) || 0) / 100;
}

function syncBadgeText() {
  const cfg = styleConfigs[style] || styleConfigs.melodic;
  document.getElementById('styleBadge').innerText = `Estilo: ${cfg.label} • ${bpmRange.value} BPM`;
}

bpmRange.oninput = () => {
  bpmValue.innerText = `${bpmRange.value} BPM`;
  syncBadgeText();
  if (playing && !ha.src) {
    startMelody(document.getElementById('textInput').value.trim() || 'Artur Jambapomba');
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

function detectStyle(txt, sel) {
  if (sel !== 'auto') return sel;
  const lower = txt.toLowerCase();
  if (lower.includes('afro') || lower.includes('batida') || lower.includes('kuduro') || lower.includes('quente')) return 'afro';
  if (lower.includes('festa') || lower.includes('dança') || lower.includes('animado')) return 'upbeat';
  if (lower.includes('synth') || lower.includes('eletrónico') || lower.includes('futuro')) return 'electronic';
  if (lower.includes('paz') || lower.includes('calma') || lower.includes('noite') || lower.includes('suave')) return 'chill';
  if (lower.includes('épico') || lower.includes('história') || lower.includes('drama')) return 'dramatic';
  return 'melodic';
}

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

function tone(freq, d, type = 'triangle', vol = 0.16) {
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
  gain.gain.setValueAtTime(0.42, now);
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
  gain.gain.setValueAtTime(0.2, now);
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
  gain.gain.setValueAtTime(0.04, now);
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
  // Cada passo corresponde a meio tempo (colcheia)
  const stepMs = Math.round(60000 / bpm / 2);
  const base = txt || 'Artur Jambapomba';
  let step = 0;

  seqInterval = setInterval(() => {
    if (!playing) return;
    const barStep = step % 8;
    const freq = cfg.notes[(base.charCodeAt(step % base.length) + step) % cfg.notes.length];

    tone(freq, (stepMs / 1000) * 0.9, cfg.wave, 0.15);
    if (step % 4 === 0) {
      tone(freq * 0.5, (stepMs / 1000) * 3.5, 'sine', 0.2);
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

function speakText(txt) {
  if (!document.getElementById('voiceEnabled').checked || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(txt);
  utter.lang = 'pt-PT';
  utter.volume = getVoiceVolumeValue();
  utter.rate = (style === 'upbeat' || style === 'afro' || style === 'electronic') ? 1.08 : (style === 'chill' ? 0.9 : 1.0);
  window.speechSynthesis.speak(utter);
}

// Animações visuais avançadas no Canvas
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const orbs = Array.from({ length: 24 }, (_, i) => ({
  x: ((i * 137) % 1160) + 60,
  y: ((i * 83) % 600) + 60,
  r: 4 + (i % 7),
  vel: 0.4 + (i % 5) * 0.2
}));

function draw(sec) {
  const cfg = styleConfigs[style] || styleConfigs.melodic;
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, cfg.bgStart);
  grad.addColorStop(1, cfg.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (hv.src && hv.readyState >= 2) {
    ctx.save();
    ctx.globalAlpha = 0.52;
    ctx.drawImage(hv, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  let energy = 0;
  if (analyser && playing) {
    analyser.getByteFrequencyData(freqData);
    energy = (freqData[1] || 0) / 255;
  }

  orbs.forEach((orb, i) => {
    const oy = ((orb.y + Math.sin(sec * orb.vel + i) * 42) % (canvas.height - 80)) + 40;
    const ox = ((orb.x + Math.cos(sec * orb.vel * 0.7 + i) * 35) % (canvas.width - 80)) + 40;
    ctx.beginPath();
    ctx.arc(ox, oy, orb.r + energy * 5, 0, Math.PI * 2);
    ctx.fillStyle = mode === 'music' ? 'rgba(245, 158, 11, 0.35)' : 'rgba(0, 229, 255, 0.35)';
    ctx.fill();
  });

  const bpmFactor = (parseInt(bpmRange.value, 10) || 110) / 18;
  const ringRadius = 110 + Math.sin(sec * bpmFactor) * 14 + energy * 45;
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2 - 20, ringRadius, 0, Math.PI * 2);
  ctx.strokeStyle = mode === 'music' ? 'rgba(251, 191, 36, 0.55)' : 'rgba(0, 229, 255, 0.45)';
  ctx.lineWidth = 5;
  ctx.stroke();

  if (analyser && playing) {
    const bars = 36;
    const barWidth = (canvas.width - 140) / bars;
    for (let i = 0; i < bars; i++) {
      const val = (freqData[i % freqData.length] || 0) / 255;
      const h = Math.max(10, val * 165);
      ctx.fillStyle = mode === 'music'
        ? `rgba(245, 158, 11, ${0.4 + val * 0.55})`
        : `rgba(0, 229, 255, ${0.4 + val * 0.55})`;
      ctx.fillRect(70 + i * barWidth, canvas.height - h - 32, barWidth - 5, h);
    }
  }

  const sceneSpan = Math.max(2.5, dur / scenes.length);
  const idx = Math.floor(sec / sceneSpan) % scenes.length;
  const line = mode === 'music' ? `🎵 ${scenes[0]}` : `🎬 ${scenes[idx]}`;
  const textFloatY = Math.sin(sec * 3) * 8;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.fillRect(80, canvas.height / 2 - 78 + textFloatY, canvas.width - 160, 145);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(line.slice(0, 65), canvas.width / 2, canvas.height / 2 + 8 + textFloatY);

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
  const raw = document.getElementById('textInput').value.trim() || 'Criação automática por Artur Jambapomba';
  const selectedStyle = document.getElementById('styleSelect').value;
  mode = selectedMode;
  style = detectStyle(raw, selectedStyle);
  dur = parseInt(document.getElementById('durationSelect').value, 10) || 30;
  const parts = raw.split(/[\n.!?]+/).map((s) => s.trim()).filter(Boolean);
  scenes = parts.length ? parts : [raw];

  const cfg = styleConfigs[style] || styleConfigs.melodic;
  if (selectedStyle === 'auto') {
    bpmRange.value = cfg.defaultBpm;
    bpmValue.innerText = `${cfg.defaultBpm} BPM`;
  }
  syncBadgeText();

  document.getElementById('modeTag').innerText = mode === 'music' ? '🎵 Música IA Ativa' : '🎬 Vídeo IA Ativo';
  document.getElementById('monitorTitle').innerText = mode === 'music' ? 'Monitor de Música IA' : 'Monitor de Vídeo IA';

  setupAudio();
  stopNow(false);
  elapsed = 0;
  lastTime = null;
  playing = true;

  if (hv.src) hv.play().catch(() => {});
  startMelody(raw);
  speakText(raw);
  raf = requestAnimationFrame(tick);

  document.getElementById('statusBar').innerText = mode === 'music'
    ? `Música criada (${cfg.label} • ${bpmRange.value} BPM) com melodia, ritmos e voz!`
    : `Vídeo criado (${cfg.label} • ${bpmRange.value} BPM) com animações, melodia, ritmos e voz!`;
}

function stopNow(reset) {
  playing = false;
  stopMelody();
  hv.pause();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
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
    a.download = `Artur_IA_${mode}_${Date.now()}.webm`;
    a.click();
    stopNow(true);
  };
  recorder.start(1000);
  document.getElementById('statusBar').innerText = 'A gravar criação automática...';
};

draw(0);
