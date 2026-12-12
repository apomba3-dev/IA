if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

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
    html: '<p><strong>Artur Jambapomba</strong> criou o Artur IA Studio para juntar vídeo, música, leitura do texto escrito e cenas.</p>'
  },
  voice: {
    title: 'Voz do Texto',
    html: '<p>Lê diretamente o texto que você escreve usando a voz do aparelho (<code>speechSynthesis</code>) quando clicas em Criar ou Testar Voz.</p>'
  },
  video: {
    title: 'Vídeo & Duração',
    html: '<p>Permite carregar um vídeo do dispositivo, definir a duração, ver o texto na tela e exportar o resultado.</p>'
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

const liveVideo = document.getElementById('liveVideo');
const ha = document.getElementById('ha');
const textInput = document.getElementById('textInput');
const statusBar = document.getElementById('statusBar');
const previewWrapper = document.getElementById('threeContainer');
const fallbackCanvas = document.getElementById('canvas');
const fallbackCtx = fallbackCanvas.getContext('2d');

const has3D = window.Artur3DEngine && window.Artur3DEngine.init(previewWrapper, fallbackCanvas);

window.addEventListener('resize', () => {
  if (has3D) window.Artur3DEngine.resize(previewWrapper);
});

let currentVideoUrl = null;
let currentAudioUrl = null;

function setDisplayTarget(modeName) {
  const threeCanvas = (window.Artur3DEngine && window.Artur3DEngine.getCanvas())
    ? window.Artur3DEngine.getCanvas()
    : null;

  if (modeName === '3d' && has3D && window.Artur3DEngine.isReady() && threeCanvas) {
    threeCanvas.style.display = 'block';
    fallbackCanvas.style.display = 'none';
  } else {
    if (threeCanvas) threeCanvas.style.display = 'none';
    fallbackCanvas.style.display = 'block';
  }
}

function startFreshProjectWithVideo(file) {
  stopNow(true);
  if (currentVideoUrl) {
    URL.revokeObjectURL(currentVideoUrl);
    currentVideoUrl = null;
  }
  currentVideoUrl = URL.createObjectURL(file);
  liveVideo.src = currentVideoUrl;
  liveVideo.muted = true;
  liveVideo.loop = true;
  liveVideo.load();

  if (window.Artur3DEngine && window.Artur3DEngine.resetScene) {
    window.Artur3DEngine.resetScene();
  }

  textInput.value = '';
  textInput.placeholder = `Novo projeto com "${file.name}" — escreva o que quiser...`;
  textInput.focus();

  document.getElementById('vLbl').innerText = `🎬 ${file.name}`;
  document.getElementById('modeTag').innerText = '🎬 Vídeo Pronto';
  statusBar.innerText = `Novo projeto com "${file.name}". Escreva o texto e clique em Criar Vídeo.`;
  draw(0);
}

document.getElementById('vidPick').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  startFreshProjectWithVideo(file);
};

document.getElementById('audPick').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }
  currentAudioUrl = URL.createObjectURL(file);
  ha.src = currentAudioUrl;
  ha.load();
  document.getElementById('aLbl').innerText = `🎵 ${file.name}`;
  statusBar.innerText = `Música "${file.name}" carregada.`;
};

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
let themeName = 'ESTÚDIO';
let scenes = [];
let sceneWorlds = [];
let dur = 30;
let elapsed = 0;
let playing = false;
let lastTime = null;
let raf = null;

let voices = [];
function loadVoices() {
  if ('speechSynthesis' in window) {
    voices = window.speechSynthesis.getVoices() || [];
  }
}
loadVoices();
if ('speechSynthesis' in window && 'onvoiceschanged' in window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

const styleConfigs = {
  melodic: { label: 'MELÓDICO', defaultBpm: 105, wave: 'triangle', notes: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25], kickSteps: [0, 4], snareSteps: [2, 6], hatSteps: [1, 3, 5, 7] },
  afro: { label: 'AFRO-RITMO', defaultBpm: 122, wave: 'triangle', notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00], kickSteps: [0, 3, 4], snareSteps: [2, 6], hatSteps: [0, 1, 2, 3, 4, 5, 6, 7] },
  upbeat: { label: 'ANIMADO', defaultBpm: 128, wave: 'sawtooth', notes: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25], kickSteps: [0, 2, 4, 6], snareSteps: [2, 6], hatSteps: [1, 3, 5, 7] },
  electronic: { label: 'ELETRÓNICO', defaultBpm: 132, wave: 'sawtooth', notes: [246.94, 293.66, 369.99, 440.00, 493.88, 587.33], kickSteps: [0, 2, 4, 6], snareSteps: [4], hatSteps: [0, 1, 2, 3, 4, 5, 6, 7] },
  chill: { label: 'CALMO', defaultBpm: 82, wave: 'sine', notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00], kickSteps: [0], snareSteps: [4], hatSteps: [2, 6] },
  dramatic: { label: 'ÉPICO', defaultBpm: 96, wave: 'sawtooth', notes: [196.00, 233.08, 293.66, 349.23, 392.00, 466.16], kickSteps: [0, 3, 6], snareSteps: [2, 5], hatSteps: [1, 4, 7] }
};

function getMusicGain() {
  return ((parseInt(musicVolRange.value, 10) || 0) / 100) * 0.45;
}

function getVoiceVol() {
  return Math.max(0.15, Math.min(1, (parseInt(voiceVolRange.value, 10) || 83) / 100));
}

function syncBadge() {
  document.getElementById('styleBadge').innerText = `${themeName} • ${bpmRange.value} BPM • ${dur}s`;
}

bpmRange.oninput = () => {
  bpmValue.innerText = `${bpmRange.value} BPM`;
  syncBadge();
  if (playing && !ha.src) {
    startMelody(textInput.value.trim() || 'Artur');
  }
};

musicVolRange.oninput = () => {
  musicVolValue.innerText = `${musicVolRange.value}%`;
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(getMusicGain(), audioCtx.currentTime, 0.03);
  }
  if (ha.src) {
    ha.volume = Math.min(1, (parseInt(musicVolRange.value, 10) || 0) / 100);
  }
};

voiceVolRange.oninput = () => {
  voiceVolValue.innerText = `${voiceVolRange.value}%`;
};

function setupAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = getMusicGain();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    recDest = audioCtx.createMediaStreamDestination();
    masterGain.connect(analyser);
    analyser.connect(audioCtx.destination);
    analyser.connect(recDest);
  } else {
    masterGain.gain.value = getMusicGain();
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
    ha.volume = Math.min(1, (parseInt(musicVolRange.value, 10) || 0) / 100);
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

function speakText(rawText) {
  const clean = (rawText || '').trim();
  if (!clean) return;
  if (!document.getElementById('voiceEnabled').checked) return;
  if (!('speechSynthesis' in window)) {
    statusBar.innerText = 'Este navegador não suporta leitura por voz.';
    return;
  }

  loadVoices();
  try {
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    window.speechSynthesis.cancel();
  } catch (_) {}

  const utter = new SpeechSynthesisUtterance(clean);
  const ptVoice = voices.find((v) => /^pt/i.test(v.lang)) || voices[0] || null;
  if (ptVoice) {
    utter.voice = ptVoice;
    utter.lang = ptVoice.lang;
  } else {
    utter.lang = 'pt-PT';
  }
  utter.volume = getVoiceVol();
  utter.rate = 1.0;

  utter.onstart = () => {
    statusBar.innerText = `🗣️ A falar: "${clean.slice(0, 48)}${clean.length > 48 ? '...' : ''}"`;
  };
  utter.onerror = (ev) => {
    statusBar.innerText = `⚠️ Sem voz ativa no aparelho (${ev.error || 'verifique TTS'}).`;
  };

  try {
    window.speechSynthesis.speak(utter);
  } catch (_) {}
}

document.getElementById('testVoiceBtn').onclick = () => {
  const txt = textInput.value.trim() || 'Olá, este é o teste de voz do Artur IA Studio.';
  speakText(txt);
};

function splitScenes(rawText) {
  const clean = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const parts = clean.split(/(?<=[.!?…\n])\s+/).map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts : [clean];
}

function calcDuration(text, sceneCount) {
  const sel = document.getElementById('durationSelect').value;
  if (sel !== 'auto') {
    return Math.max(5, parseInt(sel, 10) || 30);
  }
  if (currentVideoUrl && liveVideo.duration && isFinite(liveVideo.duration) && liveVideo.duration > 1) {
    return Math.min(180, Math.round(liveVideo.duration));
  }
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(15, Math.min(180, Math.round(words * 0.6 + sceneCount * 2)));
}

function draw2DStage(sec, phrase, energy) {
  const w = fallbackCanvas.width;
  const h = fallbackCanvas.height;

  const grad = fallbackCtx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0b132b');
  grad.addColorStop(1, '#1c2541');
  fallbackCtx.fillStyle = grad;
  fallbackCtx.fillRect(0, 0, w, h);

  if (currentVideoUrl && liveVideo.readyState >= 2) {
    fallbackCtx.save();
    fallbackCtx.filter = 'contrast(1.1) saturate(1.15)';
    const vw = liveVideo.videoWidth || w;
    const vh = liveVideo.videoHeight || h;
    const scale = Math.min(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    fallbackCtx.drawImage(liveVideo, dx, dy, dw, dh);
    fallbackCtx.restore();
  }

  // Barras visuais simples na base
  const bars = 24;
  const barW = (w - 120) / bars;
  for (let i = 0; i < bars; i++) {
    const val = freqData ? (freqData[i % freqData.length] / 255) : 0.25;
    const bh = Math.max(10, (val * 0.7 + energy * 0.3) * 90);
    fallbackCtx.fillStyle = '#06b6d4';
    fallbackCtx.fillRect(60 + i * barW, h - 135 - bh, barW - 4, bh);
  }

  const textToShow = (phrase || textInput.value || '').trim();
  if (textToShow) {
    fallbackCtx.fillStyle = 'rgba(7, 11, 22, 0.85)';
    fallbackCtx.fillRect(56, h - 115, w - 112, 86);
    fallbackCtx.strokeStyle = '#06b6d4';
    fallbackCtx.lineWidth = 2;
    fallbackCtx.strokeRect(56, h - 115, w - 112, 86);

    fallbackCtx.fillStyle = '#ffffff';
    fallbackCtx.font = '600 24px Arial, sans-serif';
    fallbackCtx.textAlign = 'left';
    fallbackCtx.fillText(textToShow.slice(0, 84), 76, h - 63);
  }
}

function draw(sec) {
  const span = Math.max(2.5, dur / Math.max(1, scenes.length));
  const idx = scenes.length ? (Math.floor(sec / span) % scenes.length) : 0;
  const activePhrase = scenes[idx] || textInput.value.trim();
  const wPreset = sceneWorlds[idx] || (window.Artur3DEngine ? window.Artur3DEngine.presets.celebration : { key: 'celebration', label: 'ESTÚDIO' });

  let energy = 0;
  if (analyser && playing) {
    analyser.getByteFrequencyData(freqData);
    energy = (freqData[1] || 0) / 255;
  }

  if (currentVideoUrl) {
    setDisplayTarget('2d');
    draw2DStage(sec, activePhrase, energy);
    document.getElementById('modeTag').innerText = `🎬 Vídeo (${dur}s)`;
  } else if (has3D && window.Artur3DEngine.isReady() && !activePhrase) {
    setDisplayTarget('3d');
    window.Artur3DEngine.render(sec, wPreset.key, energy);
    document.getElementById('modeTag').innerText = mode === 'music' ? `🎵 ${wPreset.label}` : `🧊 ${wPreset.label}`;
  } else {
    setDisplayTarget('2d');
    draw2DStage(sec, activePhrase, energy);
    document.getElementById('modeTag').innerText = mode === 'music' ? `🎵 ${wPreset.label}` : `🎬 ${wPreset.label}`;
  }

  const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  document.getElementById('timeLabel').innerText = `${fmt(Math.min(sec, dur))} / ${fmt(dur)}`;
}

function tick(ts) {
  if (!playing) return;
  if (!lastTime) lastTime = ts;
  elapsed += Math.min(0.1, (ts - lastTime) / 1000);
  lastTime = ts;
  if (elapsed >= dur) {
    stopNow(true);
    statusBar.innerText = `✅ Concluído (${dur}s).`;
    return;
  }
  draw(elapsed);
  raf = requestAnimationFrame(tick);
}

function autoCreate(selectedMode) {
  const raw = textInput.value.trim();
  const selectedStyle = document.getElementById('styleSelect').value;

  mode = selectedMode;
  scenes = splitScenes(raw);
  sceneWorlds = scenes.map((s) => (window.Artur3DEngine ? window.Artur3DEngine.analyzeChunk(s) : { key: 'celebration', label: 'ESTÚDIO', style: 'afro' }));

  const first = sceneWorlds[0] || { key: 'celebration', label: 'ESTÚDIO', style: 'afro' };
  themeName = first.label;
  style = selectedStyle === 'auto' ? first.style : selectedStyle;
  dur = calcDuration(raw, scenes.length);

  const cfg = styleConfigs[style] || styleConfigs.melodic;
  if (selectedStyle === 'auto') {
    bpmRange.value = cfg.defaultBpm;
    bpmValue.innerText = `${cfg.defaultBpm} BPM`;
  }
  syncBadge();
  document.getElementById('monitorTitle').innerText = mode === 'music' ? 'Monitor de Música IA' : 'Monitor de Vídeo IA';

  setupAudio();
  stopNow(false);
  elapsed = 0;
  lastTime = null;
  playing = true;

  if (currentVideoUrl) {
    liveVideo.currentTime = 0;
    liveVideo.play().catch(() => {});
  }
  startMelody(raw || 'Artur');
  if (raw) speakText(raw);
  draw(0);
  raf = requestAnimationFrame(tick);
}

function stopNow(reset) {
  playing = false;
  stopMelody();
  liveVideo.pause();
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
  if (raf) cancelAnimationFrame(raf);
  if (reset) {
    elapsed = 0;
    if (currentVideoUrl) liveVideo.currentTime = 0;
    draw(0);
  }
}

document.getElementById('btnCreateVideo').onclick = () => autoCreate('video');
document.getElementById('btnCreateMusic').onclick = () => autoCreate('music');

document.getElementById('durationSelect').onchange = () => {
  dur = calcDuration(textInput.value.trim(), Math.max(1, scenes.length));
  syncBadge();
  draw(elapsed);
  statusBar.innerText = `Duração alterada para ${dur}s.`;
};

document.getElementById('pauseBtn').onclick = () => {
  if (playing) {
    stopNow(false);
    statusBar.innerText = '⏸ Pausado.';
  } else {
    setupAudio();
    playing = true;
    lastTime = null;
    if (currentVideoUrl) liveVideo.play().catch(() => {});
    const txt = textInput.value.trim();
    startMelody(txt || 'Artur');
    if (txt) speakText(txt);
    raf = requestAnimationFrame(tick);
    statusBar.innerText = '▶ A reproduzir...';
  }
};

document.getElementById('stopBtn').onclick = () => {
  stopNow(true);
  statusBar.innerText = '⏹ Parado.';
};

let recorder;
let chunks = [];

function getSupportedMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  const list = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  for (const m of list) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

document.getElementById('exportBtn').onclick = () => {
  if (recorder && recorder.state === 'recording') {
    recorder.stop();
    return;
  }
  if (typeof MediaRecorder === 'undefined') {
    statusBar.innerText = '⚠️ Gravação não suportada neste navegador.';
    return;
  }

  autoCreate(mode);
  chunks = [];

  const activeCanvas = (fallbackCanvas.style.display !== 'none')
    ? fallbackCanvas
    : ((has3D && window.Artur3DEngine.getCanvas()) ? window.Artur3DEngine.getCanvas() : fallbackCanvas);

  const vStream = activeCanvas.captureStream(25);
  const aTracks = (recDest && recDest.stream) ? recDest.stream.getAudioTracks() : [];
  const stream = new MediaStream([...vStream.getVideoTracks(), ...aTracks]);

  const mime = getSupportedMime();
  try {
    recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  } catch (_) {
    recorder = new MediaRecorder(stream);
  }

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = () => {
    stopNow(true);
    if (!chunks.length) {
      statusBar.innerText = '⚠️ Nenhum dado gravado.';
      return;
    }
    const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Artur_IA_${dur}s_${Date.now()}.webm`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
    statusBar.innerText = '⬇️ Ficheiro exportado com sucesso.';
  };

  recorder.start(500);
  statusBar.innerText = `⏺ A gravar (${dur}s)... clique em Baixar novamente para guardar.`;
};

draw(0);
