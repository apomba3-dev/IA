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
    html: '<p><strong>Artur Jambapomba</strong> criou o Artur IA Studio para editar vídeos, remover fundo, manter a personagem em movimento e transformar o seu texto em fala visível e audível.</p>'
  },
  hd: {
    title: 'Edição Automática & Remoção de Fundo',
    html: '<p>Ao carregar um vídeo, o estúdio remove o fundo automaticamente, mantém a pessoa e os movimentos dela e exibe o que você escreve como se ela estivesse a falar.</p>'
  },
  voice: {
    title: 'Voz Direta do Texto',
    html: '<p>Lê diretamente o texto que você digita ao clicar para criar ou testar, com controlo de volume da voz e da música.</p>'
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

let currentVideoUrl = null;
let currentAudioUrl = null;

const previewWrapper = document.getElementById('threeContainer');
const fallbackCanvas = document.getElementById('canvas');
const fallbackCtx = fallbackCanvas.getContext('2d');

// Canvas interno de processamento para remover o fundo e deixar a pessoa em movimento
const workCanvas = document.createElement('canvas');
const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });

// Canvas de saída visível no monitor (pessoa recortada + legenda de fala sincronizada)
const stageCanvas = document.createElement('canvas');
const stageCtx = stageCanvas.getContext('2d');
stageCanvas.id = 'stageCanvas';
stageCanvas.className = 'hd-video-player';
stageCanvas.width = 1280;
stageCanvas.height = 720;
stageCanvas.style.position = 'relative';
stageCanvas.style.zIndex = '2';

if (previewWrapper && !document.getElementById('stageCanvas')) {
  previewWrapper.appendChild(stageCanvas);
}

const has3D = window.Artur3DEngine && window.Artur3DEngine.init(previewWrapper, fallbackCanvas);

window.addEventListener('resize', () => {
  if (has3D) window.Artur3DEngine.resize(previewWrapper);
});

let bgSnapshot = null;
let autoEditPersonActive = true;

function showStageMode(usePersonStage) {
  const threeCanvas = (window.Artur3DEngine && window.Artur3DEngine.getCanvas())
    ? window.Artur3DEngine.getCanvas()
    : null;

  if (liveVideo) liveVideo.style.display = 'none';

  if (usePersonStage) {
    stageCanvas.style.display = 'block';
    fallbackCanvas.style.display = 'none';
    if (threeCanvas) threeCanvas.style.display = 'none';
  } else {
    stageCanvas.style.display = 'none';
    if (has3D && window.Artur3DEngine.isReady()) {
      if (threeCanvas) threeCanvas.style.display = 'block';
      fallbackCanvas.style.display = 'none';
    } else {
      fallbackCanvas.style.display = 'block';
    }
  }
}

function resetBackgroundSnapshot() {
  bgSnapshot = null;
}

function editVideoRemoveBackgroundAndDrawSpeech(sec, spokenLine) {
  const w = stageCanvas.width;
  const h = stageCanvas.height;

  stageCtx.clearRect(0, 0, w, h);

  // Fundo limpo do estúdio para destacar a pessoa e o movimento
  const bgGrad = stageCtx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#070c1a');
  bgGrad.addColorStop(1, '#111b33');
  stageCtx.fillStyle = bgGrad;
  stageCtx.fillRect(0, 0, w, h);

  if (currentVideoUrl && liveVideo && liveVideo.readyState >= 2) {
    const pw = 640;
    const ph = 360;
    if (workCanvas.width !== pw || workCanvas.height !== ph) {
      workCanvas.width = pw;
      workCanvas.height = ph;
    }

    workCtx.filter = 'contrast(1.08) saturate(1.12) brightness(1.03)';
    workCtx.drawImage(liveVideo, 0, 0, pw, ph);
    workCtx.filter = 'none';

    if (autoEditPersonActive) {
      if (!bgSnapshot) {
        const firstFrame = workCtx.getImageData(0, 0, pw, ph);
        bgSnapshot = new Uint8ClampedArray(firstFrame.data);
      }

      const img = workCtx.getImageData(0, 0, pw, ph);
      const px = img.data;
      const ref = bgSnapshot;
      const threshold = 32;

      for (let i = 0; i < px.length; i += 4) {
        const diff = (
          Math.abs(px[i] - ref[i]) +
          Math.abs(px[i + 1] - ref[i + 1]) +
          Math.abs(px[i + 2] - ref[i + 2])
        ) / 3;

        if (diff < threshold) {
          px[i + 3] = 0;
        } else {
          px[i + 3] = Math.round(Math.min(255, ((diff - threshold) / 26) * 255));
        }
      }
      workCtx.putImageData(img, 0, 0);
    }

    // Desenha a pessoa e os movimentos no centro com escala limpa 16:9
    const scale = Math.min(w / pw, h / ph);
    const dw = pw * scale;
    const dh = ph * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;

    const cutCanvas = document.createElement('canvas');
    cutCanvas.width = pw;
    cutCanvas.height = ph;
    cutCanvas.getContext('2d').putImageData(workCtx.getImageData(0, 0, pw, ph), 0, 0);
    stageCtx.drawImage(cutCanvas, dx, dy, dw, dh);
  }

  // Texto que o utilizador escreveu exibido como fala da pessoa na tela
  const phrase = (spokenLine || textInput.value || '').trim();
  if (phrase) {
    const words = phrase.split(/\s+/);
    const activeWordCount = Math.max(
      1,
      Math.min(words.length, Math.floor((sec * 2.6) % (words.length + 2)) + 1)
    );
    const visibleText = words.slice(0, activeWordCount).join(' ');

    const boxHeight = 112;
    const boxY = h - boxHeight - 26;

    stageCtx.fillStyle = 'rgba(5, 9, 20, 0.82)';
    stageCtx.fillRect(64, boxY, w - 128, boxHeight);

    stageCtx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
    stageCtx.lineWidth = 2;
    stageCtx.strokeRect(64, boxY, w - 128, boxHeight);

    stageCtx.fillStyle = '#00e5ff';
    stageCtx.font = '700 18px "Segoe UI", Arial, sans-serif';
    stageCtx.textAlign = 'left';
    stageCtx.fillText('🗣️ FALA DO TEXTO:', 88, boxY + 32);

    stageCtx.fillStyle = '#f8fafc';
    stageCtx.font = '600 26px "Segoe UI", Arial, sans-serif';
    stageCtx.fillText(visibleText.slice(0, 78), 88, boxY + 74);
  }
}

function startFreshProjectWithVideo(file) {
  stopNow(true);
  resetBackgroundSnapshot();

  if (currentVideoUrl) {
    URL.revokeObjectURL(currentVideoUrl);
    currentVideoUrl = null;
  }

  currentVideoUrl = URL.createObjectURL(file);
  if (liveVideo) {
    liveVideo.src = currentVideoUrl;
    liveVideo.muted = false;
    liveVideo.load();
  }

  if (window.Artur3DEngine && window.Artur3DEngine.resetScene) {
    window.Artur3DEngine.resetScene();
  }

  textInput.value = '';
  textInput.placeholder = `Escreva aqui o que a pessoa de "${file.name}" vai falar...`;
  textInput.focus();

  document.getElementById('vLbl').innerText = `🎬 ${file.name}`;
  document.getElementById('timeLabel').innerText = '00:00 / 00:00';
  document.getElementById('modeTag').innerText = '🧍 Fundo Removido • Pessoa Ativa';
  document.getElementById('statusBar').innerText = `Vídeo "${file.name}" editado automaticamente: fundo removido e pronto para falar o que você escrever.`;

  showStageMode(true);
  editVideoRemoveBackgroundAndDrawSpeech(0, '');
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
  document.getElementById('statusBar').innerText = `Áudio "${file.name}" carregado.`;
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
let themeName = 'ESTÚDIO PRO';
let scenes = [];
let sceneWorlds = [];
let dur = 25;
let elapsed = 0;
let playing = false;
let isSpeakingNow = false;
let lastTime = null;
let raf = null;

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

const styleConfigs = {
  melodic: { label: 'MELÓDICO', defaultBpm: 105, wave: 'triangle', notes: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25], kickSteps: [0, 4], snareSteps: [2, 6], hatSteps: [1, 3, 5, 7] },
  afro: { label: 'AFRO-RITMO', defaultBpm: 122, wave: 'triangle', notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00], kickSteps: [0, 3, 4], snareSteps: [2, 6], hatSteps: [0, 1, 2, 3, 4, 5, 6, 7] },
  upbeat: { label: 'ANIMADO', defaultBpm: 128, wave: 'sawtooth', notes: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25], kickSteps: [0, 2, 4, 6], snareSteps: [2, 6], hatSteps: [1, 3, 5, 7] },
  electronic: { label: 'ELETRÓNICO', defaultBpm: 132, wave: 'sawtooth', notes: [246.94, 293.66, 369.99, 440.00, 493.88, 587.33], kickSteps: [0, 2, 4, 6], snareSteps: [4], hatSteps: [0, 1, 2, 3, 4, 5, 6, 7] },
  chill: { label: 'CALMO', defaultBpm: 82, wave: 'sine', notes: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00], kickSteps: [0], snareSteps: [4], hatSteps: [2, 6] },
  dramatic: { label: 'ÉPICO', defaultBpm: 96, wave: 'sawtooth', notes: [196.00, 233.08, 293.66, 349.23, 392.00, 466.16], kickSteps: [0, 3, 6], snareSteps: [2, 5], hatSteps: [1, 4, 7] }
};

function getMusicGainValue() {
  return ((parseInt(musicVolRange.value, 10) || 0) / 100) * 0.45;
}

function getVoiceVolumeValue() {
  return Math.max(0.1, Math.min(1, (parseInt(voiceVolRange.value, 10) || 100) / 100));
}

function syncBadgeText() {
  document.getElementById('styleBadge').innerText = `${themeName} • ${bpmRange.value} BPM`;
}

bpmRange.oninput = () => {
  bpmValue.innerText = `${bpmRange.value} BPM`;
  syncBadgeText();
  if (playing && !ha.src) {
    startMelody(textInput.value.trim() || 'Artur');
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

// Disparo direto da voz do texto digitado (como no primeiro funcionamento)
function speakActiveText(text) {
  if (!text || !document.getElementById('voiceEnabled').checked) {
    isSpeakingNow = false;
    return;
  }
  if (!('speechSynthesis' in window)) {
    isSpeakingNow = false;
    return;
  }

  loadVoices();
  const utter = new SpeechSynthesisUtterance(text);
  const ptVoice = cachedVoices.find((v) => /pt/i.test(v.lang)) || cachedVoices[0];
  if (ptVoice) {
    utter.voice = ptVoice;
    utter.lang = ptVoice.lang;
  } else {
    utter.lang = 'pt-PT';
  }
  utter.volume = getVoiceVolumeValue();
  utter.rate = 1.0;
  utter.pitch = 1.0;

  utter.onstart = () => {
    isSpeakingNow = true;
    document.getElementById('statusBar').innerText = '🗣️ A falar o que você escreveu...';
  };
  utter.onend = () => {
    isSpeakingNow = false;
  };
  utter.onerror = () => {
    isSpeakingNow = false;
  };

  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.speak(utter);
  } catch (_) {}
}

document.getElementById('testVoiceBtn').onclick = () => {
  const sample = textInput.value.trim() || 'Olá, estou a falar o que você escreveu no Artur IA Studio.';
  speakActiveText(sample);
};

function splitLongTextIntoScenes(rawText) {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const parts = clean.split(/(?<=[.!?…\n])\s+/).map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts : [clean];
}

function calculateAutoDuration(text, sceneCount) {
  if (currentVideoUrl && liveVideo && liveVideo.duration && isFinite(liveVideo.duration) && liveVideo.duration > 1) {
    return Math.min(180, Math.round(liveVideo.duration));
  }
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(15, Math.min(180, Math.round(words * 0.6 + sceneCount * 2)));
}

function draw(sec) {
  const hasUploadedVideo = Boolean(currentVideoUrl && liveVideo);
  const sceneSpan = Math.max(2.5, dur / Math.max(1, scenes.length));
  const sceneIdx = scenes.length ? (Math.floor(sec / sceneSpan) % scenes.length) : 0;
  const activePhrase = scenes[sceneIdx] || textInput.value.trim();
  const w = sceneWorlds[sceneIdx] || (window.Artur3DEngine ? window.Artur3DEngine.presets.celebration : { key: 'celebration', label: 'ESTÚDIO PRO' });

  let energy = 0;
  if (analyser && playing) {
    analyser.getByteFrequencyData(freqData);
    energy = (freqData[1] || 0) / 255;
  }

  if (hasUploadedVideo) {
    showStageMode(true);
    editVideoRemoveBackgroundAndDrawSpeech(sec, activePhrase);
    document.getElementById('modeTag').innerText = '🧍 Pessoa & Movimento • Fala Ativa';
  } else {
    showStageMode(false);
    if (has3D && window.Artur3DEngine.isReady()) {
      window.Artur3DEngine.render(sec, w.key, energy);
    } else {
      fallbackCtx.fillStyle = '#050816';
      fallbackCtx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
    }
    document.getElementById('modeTag').innerText = mode === 'music' ? `🎵 ${w.label}` : `🧊 ${w.label}`;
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
    return;
  }
  draw(elapsed);
  raf = requestAnimationFrame(tick);
}

function autoCreate(selectedMode) {
  const raw = textInput.value.trim();
  const selectedStyle = document.getElementById('styleSelect').value;
  const selectedDur = document.getElementById('durationSelect').value;

  mode = selectedMode;
  scenes = splitLongTextIntoScenes(raw);
  sceneWorlds = scenes.map((s) => (window.Artur3DEngine ? window.Artur3DEngine.analyzeChunk(s) : { key: 'celebration', label: 'ESTÚDIO PRO', style: 'afro' }));

  const firstWorld = sceneWorlds[0] || { key: 'celebration', label: 'ESTÚDIO PRO', style: 'afro' };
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
  document.getElementById('monitorTitle').innerText = currentVideoUrl ? 'Vídeo Editado • Pessoa em Movimento' : 'Monitor Profissional';

  setupAudio();
  stopNow(false);
  elapsed = 0;
  lastTime = null;
  playing = true;

  if (currentVideoUrl && liveVideo) {
    liveVideo.currentTime = 0;
    liveVideo.play().catch(() => {});
  }
  startMelody(raw || 'Artur');
  if (raw) speakActiveText(raw);
  draw(0);
  raf = requestAnimationFrame(tick);
}

function stopNow(reset) {
  playing = false;
  isSpeakingNow = false;
  stopMelody();
  if (liveVideo) liveVideo.pause();
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
  if (raf) cancelAnimationFrame(raf);
  if (reset) {
    elapsed = 0;
    if (currentVideoUrl && liveVideo) {
      liveVideo.currentTime = 0;
    }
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
    if (currentVideoUrl && liveVideo) liveVideo.play().catch(() => {});
    const txt = textInput.value.trim();
    startMelody(txt || 'Artur');
    if (txt) speakActiveText(txt);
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
  const sourceCanvas = currentVideoUrl
    ? stageCanvas
    : ((has3D && window.Artur3DEngine.getCanvas()) ? window.Artur3DEngine.getCanvas() : fallbackCanvas);

  const tracks = [
    ...sourceCanvas.captureStream(30).getVideoTracks(),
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
  document.getElementById('statusBar').innerText = 'A gravar vídeo editado...';
};

draw(0);
