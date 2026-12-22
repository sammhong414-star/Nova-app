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
const levelMatchInput = document.getElementById('levelMatch');
const exportReportButton = document.getElementById('exportReportButton');
let latestReport = null;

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
  latestReport = null;
  exportReportButton.disabled = true;
  const reportPanel = document.getElementById('audioReport');
  if (reportPanel) { reportPanel.hidden = true; reportPanel.innerHTML = ''; }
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
    exportReportButton.disabled = !latestReport;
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


function percentile(values, fraction) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));
  return sorted[index];
}

function measureAudio(buffer) {
  let sumSquares = 0;
  let sampleCount = 0;
  let peak = 0;
  let nearFullScaleSamples = 0;
  const channelData = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    channelData.push(data);
    for (let i = 0; i < data.length; i++) {
      const value = data[i];
      const magnitude = Math.abs(value);
      sumSquares += value * value;
      peak = Math.max(peak, magnitude);
      if (magnitude >= 0.9999) nearFullScaleSamples++;
      sampleCount++;
    }
  }
  const rms = Math.sqrt(sumSquares / Math.max(1, sampleCount));
  const toDb = value => value > 0 ? 20 * Math.log10(value) : -100;
  const windowSize = Math.max(1, Math.floor(buffer.sampleRate * 0.25));
  const windowLevels = [];
  for (let start = 0; start < buffer.length; start += windowSize) {
    const stop = Math.min(buffer.length, start + windowSize);
    let windowSquares = 0;
    let windowSamples = 0;
    for (const data of channelData) {
      for (let i = start; i < stop; i++) {
        windowSquares += data[i] * data[i];
        windowSamples++;
      }
    }
    const windowRms = Math.sqrt(windowSquares / Math.max(1, windowSamples));
    windowLevels.push(toDb(windowRms));
  }
  const p10 = percentile(windowLevels, 0.10);
  const p90 = percentile(windowLevels, 0.90);
  const rmsDb = toDb(rms);
  const peakDb = toDb(peak);
  return {
    rmsDb,
    peakDb,
    crestDb: peakDb - rmsDb,
    shortTermSpreadDb: p90 - p10,
    windowLevels,
    nearFullScaleSamples,
    sampleCount,
    duration: buffer.duration,
    sampleRate: buffer.sampleRate,
    channels: buffer.numberOfChannels
  };
}

function drawLevelChart(canvas, before, after) {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(rect.width * (window.devicePixelRatio || 1)));
  const height = Math.max(150, Math.floor(rect.height * (window.devicePixelRatio || 1)));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const pad = { left: 38, right: 12, top: 12, bottom: 24 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const all = before.windowLevels.concat(after.windowLevels).filter(Number.isFinite);
  let min = Math.max(-100, Math.floor((Math.min(...all, -60)) / 10) * 10);
  let max = Math.min(0, Math.ceil((Math.max(...all, -10)) / 10) * 10);
  if (max - min < 20) { min = Math.max(-100, max - 20); }
  const y = value => pad.top + (max - value) / (max - min) * plotH;
  ctx.clearRect(0, 0, width, height);
  ctx.font = `${Math.max(9, Math.round(width / 85))}px sans-serif`;
  ctx.strokeStyle = '#2b374c';
  ctx.fillStyle = '#9aa5ba';
  ctx.lineWidth = 1;
  for (let tick = Math.ceil(min / 10) * 10; tick <= max; tick += 10) {
    const yy = y(tick);
    ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(width - pad.right, yy); ctx.stroke();
    ctx.fillText(tick + ' dBFS', 2, yy + 3);
  }
  const drawSeries = (values, color) => {
    if (!values.length) return;
    ctx.beginPath();
    values.forEach((value, index) => {
      const xx = pad.left + (values.length === 1 ? 0 : index / (values.length - 1) * plotW);
      const yy = y(Math.max(min, Math.min(max, value)));
      if (index === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, width / 500);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  drawSeries(before.windowLevels, '#9aa5ba');
  drawSeries(after.windowLevels, '#a6f06b');
  ctx.fillStyle = '#9aa5ba';
  ctx.fillText('Start', pad.left, height - 5);
  ctx.fillText('Time →', width - pad.right - 42, height - 5);
}

function renderAudioReport(original, processed, mode) {
  const before = measureAudio(original);
  const after = measureAudio(processed);
  latestReport = {
    product: 'SmartVolume',
    reportVersion: 1,
    generatedAt: new Date().toISOString(),
    sourceFileName: (fileInput.files && fileInput.files[0] && fileInput.files[0].name) || 'unknown',
    selectedProfile: mode,
    playbackLevelMatching: Boolean(levelMatchInput && levelMatchInput.checked),
    measurementDefinitions: {
      rmsAverage: 'Full-file unweighted RMS level in dBFS',
      samplePeak: 'Maximum absolute decoded sample value in dBFS; not true peak',
      crestFactor: 'Sample peak dBFS minus full-file RMS dBFS',
      shortTermSpread: '90th-to-10th percentile spread of 250 ms unweighted RMS windows in dB'
    },
    original: { rmsDb: before.rmsDb, samplePeakDb: before.peakDb, crestDb: before.crestDb, shortTermSpreadDb: before.shortTermSpreadDb, nearFullScaleSamples: before.nearFullScaleSamples },
    processed: { rmsDb: after.rmsDb, samplePeakDb: after.peakDb, crestDb: after.crestDb, shortTermSpreadDb: after.shortTermSpreadDb, nearFullScaleSamples: after.nearFullScaleSamples },
    deltas: { rmsDb: after.rmsDb-before.rmsDb, samplePeakDb: after.peakDb-before.peakDb, crestDb: after.crestDb-before.crestDb, shortTermSpreadDb: after.shortTermSpreadDb-before.shortTermSpreadDb },
    audio: { durationSeconds: before.duration, sampleRateHz: before.sampleRate, channels: before.channels, sampleCountAcrossChannels: before.sampleCount },
    caveat: 'These descriptive signal statistics are not LUFS, LRA, true-peak measurements, dialogue-intelligibility scores, or proof of perceived quality.'
  };
  const delta = (next, prior) => next - prior;
  const signed = value => (value > 0 ? '+' : '') + value.toFixed(1) + ' dB';
  const format = value => value.toFixed(1) + ' dBFS';
  const report = document.getElementById('audioReport');
  if (!report) return;
  const duration = Math.floor(before.duration);
  const minutes = Math.floor(duration / 60);
  const seconds = String(duration % 60).padStart(2, '0');
  const meta = `${minutes}:${seconds} · ${(before.sampleRate / 1000).toFixed(1)} kHz · ${before.channels} channel${before.channels === 1 ? '' : 's'}`;
  report.innerHTML =
    '<div class="report-heading">SMARTVOLUME / ENGINEERING REPORT <span>' + mode.toUpperCase() + ' PROFILE</span></div>' +
    '<p class="report-subtitle">Signal analysis of the selected file · 250 ms analysis windows</p>' +
    '<div class="report-meta"><div><span>Source format</span><strong>Decoded audio</strong></div><div><span>Duration</span><strong>' + meta.split(' · ')[0] + '</strong></div><div><span>Sample rate / channels</span><strong>' + (before.sampleRate / 1000).toFixed(1) + ' kHz / ' + before.channels + '</strong></div></div>' +
    '<div class="report-section-title">01 / CORE SIGNAL METRICS</div>' +
    '<div class="metric-grid">' +
      '<div class="metric-card"><span>Original RMS average</span><strong>' + format(before.rmsDb) + '</strong><em>Processed: ' + format(after.rmsDb) + '</em></div>' +
      '<div class="metric-card"><span>Original sample peak</span><strong>' + format(before.peakDb) + '</strong><em>Processed: ' + format(after.peakDb) + '</em></div>' +
      '<div class="metric-card"><span>Peak-to-average ratio · original</span><strong>' + before.crestDb.toFixed(1) + ' dB</strong><em>Processed: ' + after.crestDb.toFixed(1) + ' dB</em></div>' +
      '<div class="metric-card"><span>Short-term level spread · original</span><strong>' + before.shortTermSpreadDb.toFixed(1) + ' dB</strong><em>Processed: ' + after.shortTermSpreadDb.toFixed(1) + ' dB</em></div>' +
    '</div>' +
    '<div class="report-section-title">02 / BEFORE-AND-AFTER DELTAS</div>' +
    '<div class="report-table-wrap"><table class="report-table"><thead><tr><th>Measurement</th><th>Original</th><th>Processed</th><th>Change</th></tr></thead><tbody>' +
      '<tr><td>RMS average</td><td>' + format(before.rmsDb) + '</td><td>' + format(after.rmsDb) + '</td><td>' + signed(delta(after.rmsDb, before.rmsDb)) + '</td></tr>' +
      '<tr><td>Sample peak</td><td>' + format(before.peakDb) + '</td><td>' + format(after.peakDb) + '</td><td>' + signed(delta(after.peakDb, before.peakDb)) + '</td></tr>' +
      '<tr><td>Peak-to-average ratio</td><td>' + before.crestDb.toFixed(1) + ' dB</td><td>' + after.crestDb.toFixed(1) + ' dB</td><td>' + signed(delta(after.crestDb, before.crestDb)) + '</td></tr>' +
      '<tr><td>250 ms level spread</td><td>' + before.shortTermSpreadDb.toFixed(1) + ' dB</td><td>' + after.shortTermSpreadDb.toFixed(1) + ' dB</td><td>' + signed(delta(after.shortTermSpreadDb, before.shortTermSpreadDb)) + '</td></tr>' +
    '</tbody></table></div>' +
    '<div class="report-section-title">03 / LEVEL OVER TIME</div>' +
    '<div class="chart-wrap"><canvas class="level-chart" id="levelChart" role="img" aria-label="Graph comparing original and processed 250 millisecond RMS levels over time"></canvas><div class="chart-legend"><span><i class="legend-dot"></i>Original</span><span><i class="legend-dot processed"></i>Processed</span></div></div>' +
    '<p class="report-caveat">Measurement note: RMS and sample peak are basic digital signal measurements in dBFS. The short-term spread is the 90th-to-10th percentile range of 250 ms RMS windows. These are not LUFS, loudness range (LRA), or true-peak (dBTP) measurements. A lower spread does not automatically mean better dialogue clarity or sound quality. Listen to both versions at matched playback loudness.</p>';
  report.hidden = false;
  drawLevelChart(document.getElementById('levelChart'), before, after);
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
function bufferRms(buffer) {
  if (!buffer) return 0;
  let sum = 0;
  let count = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) { sum += data[i] * data[i]; count++; }
  }
  return Math.sqrt(sum / Math.max(1, count));
}
function playBuffer(buffer) {
  if (!buffer) return;
  stopPlayback();
  const context = getContext();
  if (context.state === 'suspended') context.resume();
  activeSource = context.createBufferSource();
  activeSource.buffer = buffer;
  if (levelMatchInput && levelMatchInput.checked && originalBuffer && processedBuffer) {
    const originalRms = bufferRms(originalBuffer);
    const processedRms = bufferRms(processedBuffer);
    const targetRms = Math.min(originalRms, processedRms);
    const currentRms = bufferRms(buffer);
    const gain = context.createGain();
    gain.gain.value = currentRms > 1e-9 ? Math.min(1, targetRms / currentRms) : 1;
    activeSource.connect(gain);
    gain.connect(context.destination);
  } else {
    activeSource.connect(context.destination);
  }
  activeSource.onended = () => { activeSource = null; };
  activeSource.start();
}
playOriginalButton.addEventListener('click', () => playBuffer(originalBuffer));
playProcessedButton.addEventListener('click', () => playBuffer(processedBuffer));

exportReportButton.addEventListener('click', () => {
  if (!latestReport) return;
  const blob = new Blob([JSON.stringify(latestReport, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'smartvolume-analysis-' + selectedMode + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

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
