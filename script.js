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
    html: '<p><strong>Artur Jambapomba</strong> desenvolveu o Artur IA Studio para criação rápida de vídeos e músicas a partir de texto, com melodia e leitura por voz.</p>'
  },
  others: {
    title: 'Outros Projetos',
    html: '<ul><li><strong>Estúdio de Texto para Vídeo e Música</strong></li><li><strong>Montagem Sequencial de Vídeos Longos</strong></li><li><strong>Ferramentas Offline & Mobilidade</strong></li></ul>'
  },
  voice: {
    title: 'Voz + Melodia',
    html: '<p>Ao ativar <strong>Voz do Texto</strong>, o navegador lê o seu texto em voz alta sincronizado com a melodia e as cenas visuais.</p>'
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

// Motor de áudio, cenas e animação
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

const notesMap = {
  melodic: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25],
  upbeat: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25],
  chill: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00],
  dramatic: [196.00, 233.08, 293.66, 349.23, 392.00, 466.16]
};

function detectStyle(txt, sel) {
  if (sel !== 'auto') return sel;
  const lower = txt.toLowerCase();
  if (lower.includes('festa') || lower.includes('dança') || lower.includes('ritmo')) return 'upbeat';
  if (lower.includes('paz') || lower.includes('calma') || lower.includes('noite')) return 'chill';
  if (lower.includes('épico') || lower.includes('história') || lower.includes('drama')) return 'dramatic';
  return 'melodic';
}

function setupAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.35;
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    recDest = audioCtx.createMediaStreamDestination();
    masterGain.connect(analyser);
    analyser.connect(audioCtx.destination);
    analyser.connect(recDest);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function tone(freq, d, type = 'triangle', vol = 0.18) {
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
  osc.frequency.setValueAtTime(135, now);
  osc.frequency.exponentialRampToValueAtTime(40, now + 0.13);
  gain.gain.setValueAtTime(0.4, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.15);
}

function startMelody(txt) {
  stopMelody();
  if (ha.src) {
    ha.play().catch(() => {});
    return;
  }
  const scale = notesMap[style] || notesMap.melodic;
  const stepMs = style === 'upbeat' ? 230 : (style === 'chill' ? 420 : 310);
  const base = txt || 'Artur Jambapomba';
  let step = 0;

  seqInterval = setInterval(() => {
    if (!playing) return;
    const freq = scale[(base.charCodeAt(step % base.length) + step) % scale.length];
    tone(freq, (stepMs / 1000) * 0.9, style === 'upbeat' ? 'sawtooth' : 'triangle', 0.17);
    if (step % 4 === 0) tone(freq * 0.5, (stepMs / 1000) * 3.5, 'sine', 0.2);
    if (style !== 'chill' && step % 2 === 0) kick();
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
  utter.rate = style === 'upbeat' ? 1.1 : (style === 'chill' ? 0.9 : 1.0);
  window.speechSynthesis.speak(utter);
}

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

function draw(sec) {
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, mode === 'music' ? '#261406' : '#0f172a');
  grad.addColorStop(1, mode === 'music' ? '#452008' : '#2e1065');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (hv.src && hv.readyState >= 2) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.drawImage(hv, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  if (analyser && playing) {
    analyser.getByteFrequencyData(freqData);
    const bars = 32;
    const barWidth = (canvas.width - 140) / bars;
    for (let i = 0; i < bars; i++) {
      const h = Math.max(8, ((freqData[i % freqData.length] || 0) / 255) * 160);
      ctx.fillStyle = mode === 'music' ? 'rgba(245,158,11,0.75)' : 'rgba(0,229,255,0.75)';
      ctx.fillRect(70 + i * barWidth, canvas.height - h - 35, barWidth - 5, h);
    }
  }

  const idx = Math.floor(sec / Math.max(2.5, dur / scenes.length)) % scenes.length;
  const line = mode === 'music' ? `🎵 ${scenes[0]}` : `🎬 ${scenes[idx]}`;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(80, canvas.height / 2 - 75, canvas.width - 160, 140);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(line.slice(0, 65), canvas.width / 2, canvas.height / 2 + 8);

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
  mode = selectedMode;
  style = detectStyle(raw, document.getElementById('styleSelect').value);
  dur = parseInt(document.getElementById('durationSelect').value, 10) || 30;
  const parts = raw.split(/[\n.!?]+/).map((s) => s.trim()).filter(Boolean);
  scenes = parts.length ? parts : [raw];

  document.getElementById('styleBadge').innerText = `Estilo: ${style.toUpperCase()}`;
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
    ? 'Música gerada e a tocar automaticamente com melodia e voz!'
    : 'Vídeo gerado e em reprodução automática com cenas, melodia e voz!';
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
