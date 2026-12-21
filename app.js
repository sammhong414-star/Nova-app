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
    setProgress(15, 'Audio ready · ' + Math.round(originalBuffer.duration) + ' sec');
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
    if (originalBuffer) setStatus(button.querySelector('strong').textContent + ' selected. Analyse again to apply this sound profile.');
  });
});

processButton.addEventListener('click', async () => {
  if (!originalBuffer) return;
  processButton.disabled = true;
  playProcessedButton.disabled = true;
  downloadButton.disabled = true;
  setStatus('Applying ' + selectedMode + ' sound profile…');
  setProgress(20, 'Processing…');
  await new Promise(resolve => setTimeout(resolve, 30));
  try {
    processedBuffer = processAudio(originalBuffer, selectedMode);
    renderAudioReport(originalBuffer, processedBuffer, selectedMode);
    setProgress(100, 'Processing complete');
    processedLabel.textContent = selectedMode[0].toUpperCase() + selectedMode.slice(1) + ' mode';
    const descriptions = {
      balanced: 'Moderate loudness leveling with gentle peak control.',
      cinema: 'Preserves more dynamics with subtle low-end and presence shaping.',
      night: 'Reduces loud-to-quiet differences for more even listening.'
    };
    setStatus('Done. ' + descriptions[selectedMode] + ' Compare both versions.');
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


function measureAudio(buffer) {
  let sumSquares = 0;
  let sampleCount = 0;
  let peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const value = data[i];
      sumSquares += value * value;
      peak = Math.max(peak, Math.abs(value));
      sampleCount++;
    }
  }
  const rms = Math.sqrt(sumSquares / Math.max(1, sampleCount));
  const toDb = value => value > 0 ? 20 * Math.log10(value) : -100;
  return { rmsDb: toDb(rms), peakDb: toDb(peak) };
}

function renderAudioReport(original, processed, mode) {
  const before = measureAudio(original);
  const after = measureAudio(processed);
  const rmsChange = after.rmsDb - before.rmsDb;
  const peakChange = after.peakDb - before.peakDb;
  const signed = value => (value > 0 ? '+' : '') + value.toFixed(1) + ' dB';
  const report = document.getElementById('audioReport');
  if (!report) return;
  report.innerHTML =
    '<div class="report-heading">MEASURED AUDIO CHANGE <span>' + mode.toUpperCase() + '</span></div>' +
    '<div class="report-grid">' +
      '<div><span>Average level · original</span><strong>' + before.rmsDb.toFixed(1) + ' dBFS</strong></div>' +
      '<div><span>Average level · regulated</span><strong>' + after.rmsDb.toFixed(1) + ' dBFS</strong></div>' +
      '<div><span>Average-level change</span><strong>' + signed(rmsChange) + '</strong></div>' +
      '<div><span>Peak-level change</span><strong>' + signed(peakChange) + '</strong></div>' +
    '</div>' +
    '<p>These are signal measurements, not a loudness certification. A phone speaker may hide bass changes; use headphones for a fair Cinema-mode comparison.</p>';
  report.hidden = false;
}

function processAudio(source, mode) {
  const sampleRate = source.sampleRate;
  const channels = source.numberOfChannels;
  const length = source.length;
  const output = getContext().createBuffer(channels, length, sampleRate);
  const input = Array.from({ length: channels }, (_, c) => source.getChannelData(c));
  const out = Array.from({ length: channels }, (_, c) => output.getChannelData(c));
  const clamp = (x, limit = 0.96) => Math.max(-limit, Math.min(limit, x));
  const dbToGain = db => Math.pow(10, db / 20);
  let sumSquares = 0;
  let count = 0;
  let sourcePeak = 0;
  for (let c = 0; c < channels; c++) {
    for (let i = 0; i < length; i++) {
      const x = input[c][i];
      sumSquares += x * x;
      sourcePeak = Math.max(sourcePeak, Math.abs(x));
      count++;
    }
  }
  const sourceRms = Math.sqrt(sumSquares / Math.max(1, count));

  if (mode === 'cinema') {
    // Keep the original dynamics. Apply restrained, smooth low and presence
    // shaping without forcing the entire file to a fixed loudness target.
    const bassGain = dbToGain(2.5);
    const presenceGain = dbToGain(1.2);
    const bassAlpha = 1 - Math.exp(-2 * Math.PI * 150 / sampleRate);
    const presenceAlpha = 1 - Math.exp(-2 * Math.PI * 2800 / sampleRate);
    const bassState = new Float64Array(channels);
    const presenceState = new Float64Array(channels);
    for (let i = 0; i < length; i++) {
      for (let c = 0; c < channels; c++) {
        const x = input[c][i];
        bassState[c] += bassAlpha * (x - bassState[c]);
        presenceState[c] += presenceAlpha * (x - presenceState[c]);
        const shaped = x + bassState[c] * (bassGain - 1) +
          (x - presenceState[c]) * (presenceGain - 1);
        out[c][i] = clamp(shaped, 0.97);
      }
    }
    return output;
  }

  if (mode === 'night') {
    // Compress only peaks meaningfully above the file's own average level.
    // Then compensate integrated RMS so the regulated file is not simply quieter.
    const threshold = Math.max(dbToGain(-36), sourceRms * 1.65);
    const ratio = 4;
    const attack = 1 - Math.exp(-1 / (0.008 * sampleRate));
    const release = 1 - Math.exp(-1 / (0.22 * sampleRate));
    let envelope = 0;
    const raw = Array.from({ length: channels }, () => new Float32Array(length));
    let processedSquares = 0;
    let processedCount = 0;
    for (let i = 0; i < length; i++) {
      let linkedPeak = 0;
      for (let c = 0; c < channels; c++) linkedPeak = Math.max(linkedPeak, Math.abs(input[c][i]));
      envelope += (linkedPeak > envelope ? attack : release) * (linkedPeak - envelope);
      let gain = 1;
      if (envelope > threshold) {
        const compressed = threshold * Math.pow(envelope / threshold, 1 / ratio);
        gain = compressed / Math.max(envelope, 1e-9);
      }
      for (let c = 0; c < channels; c++) {
        const y = input[c][i] * gain;
        raw[c][i] = y;
        processedSquares += y * y;
        processedCount++;
      }
    }
    const compressedRms = Math.sqrt(processedSquares / Math.max(1, processedCount));
    const makeup = compressedRms > 1e-8 ? Math.min(2.0, sourceRms / compressedRms) : 1;
    for (let c = 0; c < channels; c++) {
      for (let i = 0; i < length; i++) out[c][i] = clamp(raw[c][i] * makeup, 0.94);
    }
    return output;
  }

  // Balanced: level short passages relative to this recording's own average,
  // not a fixed -23 dBFS target. Steady recordings remain close to unchanged.
  const windowSize = Math.max(1, Math.floor(sampleRate * 0.08));
  const maxBoost = dbToGain(6);
  const maxCut = dbToGain(-4);
  const attack = 1 - Math.exp(-1 / (0.045 * sampleRate));
  const release = 1 - Math.exp(-1 / (0.30 * sampleRate));
  let currentGain = 1;
  const targetRms = Math.max(sourceRms, 1e-5);
  for (let start = 0; start < length; start += windowSize) {
    const end = Math.min(length, start + windowSize);
    let sum = 0;
    let samples = 0;
    for (let c = 0; c < channels; c++) {
      for (let i = start; i < end; i++) {
        const x = input[c][i];
        sum += x * x;
        samples++;
      }
    }
    const localRms = Math.sqrt(sum / Math.max(1, samples));
    const desired = localRms < 0.00003 ? 1 :
      Math.max(maxCut, Math.min(maxBoost, targetRms / Math.max(localRms, 1e-7)));
    for (let i = start; i < end; i++) {
      currentGain += (desired - currentGain) * (desired < currentGain ? attack : release);
      for (let c = 0; c < channels; c++) out[c][i] = clamp(input[c][i] * currentGain, 0.94);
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
  const blob = new Blob([encodeWav(processedBuffer)], { type: 'audio/wav' });
  if (outputUrl) URL.revokeObjectURL(outputUrl);
  outputUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = outputUrl;
  link.download = 'smartvolume-' + selectedMode + '.wav';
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
