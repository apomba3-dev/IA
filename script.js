// Garante que o texto escrito aparece no ecrã do vídeo e é lido em voz alta
function getActiveScreenText(fallbackPhrase = '') {
  const typed = (textInput && textInput.value) ? textInput.value.trim() : '';
  return typed || (fallbackPhrase || '').trim();
}

function speakScreenText(textToSpeak) {
  const clean = (textToSpeak || '').trim();
  const enabledEl = document.getElementById('voiceEnabled');

  if (!clean) {
    statusBar.innerText = 'Escreva um texto para aparecer no ecrã e ser falado.';
    return;
  }

  if (enabledEl && !enabledEl.checked) {
    statusBar.innerText = 'Ative "Voz do Texto" para ouvir o que está no ecrã.';
    return;
  }

  if (!('speechSynthesis' in window)) {
    statusBar.innerText = 'Este navegador não suporta fala por texto.';
    return;
  }

  updateVoicesList();
  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.cancel();
  } catch (_) {}

  const utter = new SpeechSynthesisUtterance(clean);
  const ptVoice =
    availableVoices.find((v) => /^pt[-_]/i.test(v.lang)) ||
    availableVoices.find((v) => /pt/i.test(v.lang)) ||
    availableVoices[0] ||
    null;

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
    statusBar.innerText = `🗣️ A falar o texto do ecrã: "${clean.slice(0, 50)}${clean.length > 50 ? '...' : ''}"`;
  };

  utter.onerror = (ev) => {
    statusBar.innerText = `⚠️ Sem voz ativa no navegador (${ev.error || 'verifique TTS'}). Vozes: ${availableVoices.length}`;
  };

  try {
    window.speechSynthesis.speak(utter);
  } catch (err) {
    statusBar.innerText = `⚠️ Erro ao falar: ${err.message || err}`;
  }
}
