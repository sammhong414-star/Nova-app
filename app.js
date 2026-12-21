const fileInput = document.getElementById('audioFile');
const fileName = document.getElementById('fileName');
const processButton = document.getElementById('processButton');
const statusEl = document.getElementById('status');
const playOriginalButton = document.getElementById('playOriginal');
const playProcessedButton = document.getElementById('playProcessed');
const downloadButton = document.getElementById('downloadButton');
const meterFill = document.getElementById('meterFill');
const meterText = document.getElementById('meterText');
const processedLabel = document.getElementById('processedLabel');

let audioContext;
let originalBuffer = null;
let processedBuffer = null;
let selectedMode = 'balanced';
let activeSource = null;
let outputUrl = null;

const profiles = {
  balanced: { targetDb: -21, maxBoostDb: 9, maxCutDb: 10, attackSeconds: 0.06, releaseSeconds: 0.45, peak: 0.88 },
  cinema:   { targetDb: -23, maxBoostDb: 5, maxCutDb: 7, attackSeconds: 0.10, releaseSeconds: 0.65, peak: 0.95 },
  night:    { targetDb: -24, maxBoostDb: 12, maxCutDb: 14, attackSeconds: 0.035, releaseSeconds: 0.75, peak: 0.72 }
};

function setStatus(message) { statusEl.textContent = message; }
function setProgress(value, label) {
  meterFill.style.width = Math.max(0, Math.min(100, value)) + '%';
  meterText.textContent = label;
}
function getContext() {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  return audioContext;
}

fileInput.addEventListener('change', async () => {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  stopPlayback();
  processButton.disabled = true;
  playOriginalButton.disabled = true;
  playProcessedButton.disabled = true;
  downloadButton.disabled = true;
  processedBuffer = null;
  if (outputUrl) URL.revokeObjectURL(outputUrl);
  outputUrl = null;
  fileName.textContent = file.name;
  setProgress(8, 'Loading audio…');
  setStatus('Reading your audio file…');
  try {
    const bytes = await file.arrayBuffer();
    originalBuffer = await getContext().decodeAudioData(bytes);
    processButton.disabled = false;
    playOriginalButton.disabled = false;
    const duration = Math.round(originalBuffer.duration);
    setProgress(15, 'Audio ready · ' + duration + ' sec');
    setStatus('Audio loaded. Choose a listening mode, then analyse it.');
  } catch (error) {
    originalBuffer = null;
    setProgress(0, 'Could not read file');
    setStatus('This file could not be decoded by your browser. Try a WAV or MP3 file.');
  }
});

document.querySelectorAll('.mode').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.mode').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    selectedMode = button.dataset.mode;
    if (originalBuffer) setStatus('Mode changed to ' + button.querySelector('strong').textContent + '. Analyse again to apply it.');
  });
});

processButton.addEventListener('click', async () => {
  if (!originalBuffer) return;
  processButton.disabled = true;
  playProcessedButton.disabled = true;
  downloadButton.disabled = true;
  setStatus('Analysing loudness and regulating audio…');
  setProgress(20, 'Analysing…');
  await new Promise(resolve => setTimeout(resolve, 30));
  try {
    processedBuffer = processAudio(originalBuffer, profiles[selectedMode]);
    setProgress(100, 'Regulation complete');
    processedLabel.textContent = selectedMode[0].toUpperCase() + selectedMode.slice(1) + ' mode';
    setStatus('Done. Compare both versions. You can reprocess using another mode.');
    playProcessedButton.disabled = false;
    downloadButton.disabled = false;
  } catch (error) {
    console.error(error);
    setStatus('Processing failed. Try a shorter audio file or a different format.');
    setProgress(0, 'Processing error');
  } finally {
    processButton.disabled = false;
  }
});

function processAudio(source, profile) {
  const sampleRate = source.sampleRate;
  const channels = source.numberOfChannels;
  const length = source.length;
  const output = getContext().createBuffer(channels, length, sampleRate);
  const windowSize = Math.max(1, Math.floor(sampleRate * 0.05)); // 50 ms RMS analysis
  const channelData = Array.from({ length: channels }, (_, c) => source.getChannelData(c));
  const outData = Array.from({ length: channels }, (_, c) => output.getChannelData(c));

  let currentGain = 1;
  const target = Math.pow(10, profile.targetDb / 20);
  const maxBoost = Math.pow(10, profile.maxBoostDb / 20);
  const minGain = Math.pow(10, -profile.maxCutDb / 20);
  const silenceFloor = Math.pow(10, -90 / 20);
  const peakLimit = profile.peak;

  // Convert attack/release times into per-sample smoothing coefficients.
  // This avoids the old behaviour, where a fixed coefficient was applied
  // on every sample and gain could jump almost immediately.
  const attackAlpha = 1 - Math.exp(-1 / (profile.attackSeconds * sampleRate));
  const releaseAlpha = 1 - Math.exp(-1 / (profile.releaseSeconds * sampleRate));

  for (let start = 0; start < length; start += windowSize) {
    const end = Math.min(length, start + windowSize);
    let sum = 0;
    let count = 0;

    // One linked RMS detector for all channels keeps stereo gain balanced.
    for (let c = 0; c < channels; c++) {
      const data = channelData[c];
      for (let i = start; i < end; i++) {
        const sample = data[i];
        sum += sample * sample;
        count++;
      }
    }

    const rms = Math.sqrt(sum / Math.max(1, count));
    // Do not lift digital silence or extremely quiet background noise.
    const desiredGain = rms < silenceFloor
      ? 1
      : Math.max(minGain, Math.min(maxBoost, target / Math.max(rms, 0.000001)));

    const frameCount = end - start;
    for (let i = 0; i < frameCount; i++) {
      const alpha = desiredGain < currentGain ? attackAlpha : releaseAlpha;
      currentGain += (desiredGain - currentGain) * alpha;
      const index = start + i;

      for (let c = 0; c < channels; c++) {
        let sample = channelData[c][index] * currentGain;
        const magnitude = Math.abs(sample);

        // Gentle soft-knee peak control, followed by a strict safety ceiling.
        if (magnitude > peakLimit) {
          const excess = magnitude - peakLimit;
          sample = Math.sign(sample) * (peakLimit + excess / (1 + excess * 8));
        }
        outData[c][index] = Math.max(-0.999, Math.min(0.999, sample));
      }
    }
  }

  return output;
}

function stopPlayback() {
  if (activeSource) {
    try { activeSource.stop(); } catch (_) {}
    try { activeSource.disconnect(); } catch (_) {}
    activeSource = null;
  }
}
function playBuffer(buffer) {
  if (!buffer) return;
  stopPlayback();
  const context = getContext();
  if (context.state === 'suspended') context.resume();
  activeSource = context.createBufferSource();
  activeSource.buffer = buffer;
  activeSource.connect(context.destination);
  activeSource.onended = () => { activeSource = null; };
  activeSource.start();
}
playOriginalButton.addEventListener('click', () => playBuffer(originalBuffer));
playProcessedButton.addEventListener('click', () => playBuffer(processedBuffer));

downloadButton.addEventListener('click', () => {
  if (!processedBuffer) return;
  const wav = encodeWav(processedBuffer);
  const blob = new Blob([wav], { type: 'audio/wav' });
  if (outputUrl) URL.revokeObjectURL(outputUrl);
  outputUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = outputUrl;
  link.download = 'smartvolume-regulated.wav';
  link.click();
});

function encodeWav(buffer) {
  const channels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const frames = buffer.length;
  const bytesPerSample = 2;
  const dataSize = frames * channels * bytesPerSample;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);
  const writeString = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  writeString(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE'); writeString(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, channels, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true); view.setUint16(34, 16, true);
  writeString(36, 'data'); view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(c)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return arrayBuffer;
}
