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
    html: '<p><strong>Artur Jambapomba</strong> criou o Artur IA Studio para gerar cenas 3D, ritmo e áudio a partir do texto.</p>'
  },
  three: {
    title: 'Motor 3D Real (scenes3d.js)',
    html: '<p>O ficheiro <strong>scenes3d.js</strong> separa a cena tridimensional em Three.js com luzes, profundidade e objetos 3D que mudam conforme o tema.</p>'
  },
  voice: {
    title: 'Voz & Som do Texto',
    html: '<p>Tenta reproduzir a fala nativa do dispositivo (<code>speechSynthesis</code>) e, se o aparelho não tiver voz TTS disponível, gera um pulso de narração audível sincronizado na Web Audio API.</p>'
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
let fallbackVoiceInterval = null;

let mode = 'video';
let style = 'melodic';
let themeName = 'COSMOS 3D';
let scenes = ['O universo expande-se em três dimensões enquanto o som ganha ritmo.'];
let sceneWorlds = [];
let dur = 25;
let elapsed = 0;
let playing = false;
let isSpeakingNow = false;
let lastTime = null;
let raf = null;

const previewWrapper = document.getElementById('threeContainer');
const fallbackCanvas = document.getElementById('canvas');
const fallbackCtx = fallbackCanvas.getContext('2d');

const has3D = window.Artur3DEngine && window.Artur3DEngine.init(previewWrapper, fallbackCanvas);

window.addEventListener('resize', () => {
  if (has3D) window.Artur3DEngine.resize(previewWrapper);
});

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

function getVoiceGainValue() {
  return ((parseInt(voiceVolRange.value, 10) || 0) / 100) * 0.25;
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

function tone(freq, d, type = 'triangle', vol = 0.14, targetGain = masterGain) {
  if (!audioCtx || !targetGain) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + d);
  osc.connect(gain);
  gain.connect(targetGain);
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

function startFallbackSpeechPulse(text) {
  stopFallbackSpeechPulse();
  if (!document.getElementById('voiceEnabled').checked || !audioCtx) return;

  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  let idx = 0;
  isSpeakingNow = true;

  fallbackVoiceInterval = setInterval(() => {
    if (!playing || idx >= Math.max(4, words.length)) {
      stopFallbackSpeechPulse();
      return;
    }
    const word = words[idx % words.length] || 'som';
    const pitch = 150 + (word.charCodeAt(0) % 90);
    const vGain = getVoiceGainValue();
    if (vGain > 0.005) {
      tone(pitch, 0.14, 'sine', vGain, audioCtx.destination);
      if (recDest) tone(pitch, 0.14, 'sine', vGain, recDest);
    }
    idx++;
  }, 240);
}

function stopFallbackSpeechPulse() {
  if (fallbackVoiceInterval) {
    clearInterval(fallbackVoiceInterval);
    fallbackVoiceInterval = null;
  }
  isSpeakingNow = false;
}

function speakTextNow(text, useFallbackIfSilent = true) {
  if (!document.getElementById('voiceEnabled').checked) {
    stopFallbackSpeechPulse();
    return;
  }

  if (!('speechSynthesis' in window)) {
    document.getElementById('statusBar').innerText = 'Sem TTS nativo: a usar pulso de narração audível.';
    if (useFallbackIfSilent) startFallbackSpeechPulse(text);
    return;
  }

  const voices = window.speechSynthesis.getVoices() || [];
  const utter = new SpeechSynthesisUtterance(text);
  const ptVoice = voices.find((v) => /pt/i.test(v.lang)) || voices[0];
  if (ptVoice) {
    utter.voice = ptVoice;
    utter.lang = ptVoice.lang;
  } else {
    utter.lang = 'pt-PT';
  }
  utter.volume = Math.max(0.2, Math.min(1, (parseInt(voiceVolRange.value, 10) || 100) / 100));
  utter.rate = 1.0;

  let started = false;
  utter.onstart = () => {
    started = true;
    isSpeakingNow = true;
    document.getElementById('statusBar').innerText = '🗣️ A narrar texto com voz do dispositivo...';
  };
  utter.onend = () => {
    isSpeakingNow = false;
  };
  utter.onerror = () => {
    if (!started && useFallbackIfSilent) {
      document.getElementById('statusBar').innerText = 'TTS sem voz ativa no aparelho: pulso audível ativado.';
      startFallbackSpeechPulse(text);
    }
  };

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();

    setTimeout(() => {
      if (playing && !started && useFallbackIfSilent) {
        document.getElementById('statusBar').innerText = 'Sem resposta da voz do sistema: pulso audível ativado.';
        startFallbackSpeechPulse(text);
      }
    }, 650);
  } catch (_) {
    if (useFallbackIfSilent) startFallbackSpeechPulse(text);
  }
}

document.getElementById('testVoiceBtn').onclick = () => {
  setupAudio();
  const sample = document.getElementById('textInput').value.trim() || 'Teste de voz do Artur IA Studio.';
  speakTextNow(sample, true);
};

function splitLongTextIntoScenes(rawText) {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return ['O universo expande-se em três dimensões enquanto o som ganha ritmo.'];
  const parts = clean.split(/(?<=[.!?…\n])\s+/).map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts : [clean];
}

function calculateAutoDuration(text, sceneCount) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(15, Math.min(180, Math.round(words * 0.6 + sceneCount * 2)));
}

function draw(sec) {
  const sceneSpan = Math.max(2.5, dur / Math.max(1, scenes.length));
  const sceneIdx = Math.floor(sec / sceneSpan) % Math.max(1, scenes.length);
  const w = sceneWorlds[sceneIdx] || (window.Artur3DEngine ? window.Artur3DEngine.presets.celebration : { key: 'celebration', label: 'RITMO 3D' });

  let energy = 0;
  if (analyser && playing) {
    analyser.getByteFrequencyData(freqData);
    energy = (freqData[1] || 0) / 255;
  }

  if (has3D && window.Artur3DEngine.isReady()) {
    window.Artur3DEngine.render(sec, w.key, energy);
  } else {
    fallbackCtx.fillStyle = '#070b16';
    fallbackCtx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
  }

  document.getElementById('modeTag').innerText = mode === 'music' ? `🎵 ${w.label}` : `🧊 ${w.label}`;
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
  const raw = document.getElementById('textInput').value.trim()
    || 'O universo expande-se em três dimensões enquanto o som ganha ritmo.';
  const selectedStyle = document.getElementById('styleSelect').value;
  const selectedDur = document.getElementById('durationSelect').value;

  mode = selectedMode;
  scenes = splitLongTextIntoScenes(raw);
  sceneWorlds = scenes.map((s) => (window.Artur3DEngine ? window.Artur3DEngine.analyzeChunk(s) : { key: 'celebration', label: 'RITMO 3D', style: 'afro' }));

  const firstWorld = sceneWorlds[0] || { key: 'celebration', label: 'RITMO 3D', style: 'afro' };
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
  document.getElementById('monitorTitle').innerText = mode === 'music' ? 'Monitor de Música 3D' : 'Monitor 3D Real';

  setupAudio();
  stopNow(false);
  elapsed = 0;
  lastTime = null;
  playing = true;

  if (hv.src) hv.play().catch(() => {});
  startMelody(raw);
  speakTextNow(raw, true);
  draw(0);
  raf = requestAnimationFrame(tick);
}

function stopNow(reset) {
  playing = false;
  stopFallbackSpeechPulse();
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
    const txt = document.getElementById('textInput').value.trim() || 'Artur';
    startMelody(txt);
    speakTextNow(txt, true);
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
  const sourceCanvas = (has3D && window.Artur3DEngine.getCanvas()) ? window.Artur3DEngine.getCanvas() : fallbackCanvas;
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
    a.download = `Artur_IA_3D_${mode}_${Date.now()}.webm`;
    a.click();
    stopNow(true);
  };
  recorder.start(1000);
  document.getElementById('statusBar').innerText = 'A gravar vídeo 3D...';
};

draw(0);
