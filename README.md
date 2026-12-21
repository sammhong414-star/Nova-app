# SmartVolume

A mobile-friendly proof of concept for adaptive audio level regulation.

## V1 demo features
- Import a browser-supported audio file.
- Analyse audio in short sections and adjust gain toward a listening profile.
- Choose Balanced, Cinema, or Night mode.
- A/B playback of the original and processed audio.
- Export the processed result as a WAV file.
- Process locally in the browser; files are not uploaded.

## Run it
Open `index.html` in a modern browser or serve the repository with a static web server / GitHub Pages. Choose an audio file, select a mode, press **Analyse & regulate audio**, then compare the two versions.

## Technical scope
This is an early demonstration using short-window RMS level estimation, smoothed gain changes, and a simple soft-knee peak-control stage. It is not a standards-certified loudness normalizer, does not perform speech recognition or dialogue separation, and has not been independently benchmarked. The modes are prototype presets, not calibrated acoustic standards.

This web demo processes files selected by the user. It cannot intercept or change audio playing inside Netflix, Prime Video, Disney+, or other protected streaming apps. That would require supported integration at the streaming-service, device/TV operating-system, or compatible playback-hardware level.

## Next milestones
1. Test speech, music, and film-scene samples.
2. Measure loudness and peak behaviour before and after processing.
3. Tune gain smoothing and peak control using listening tests.
4. Add a repeatable comparison and evaluation report.
5. Explore supported Android / TV integration paths.

## Publishing
GitHub Pages is configured to deploy this static site through `.github/workflows/deploy-pages.yml` whenever changes are pushed to `main`.


## Research and benchmark notes (22 Dec 2026)

### Why decibels alone are not enough

SmartVolume must evaluate the listening experience across several dimensions, not just average level:

- **Programme loudness (LUFS):** a perceptually weighted estimate of overall programme loudness. The current app's RMS dBFS readout is not LUFS.
- **True peak (dBTP):** estimates peaks between digital samples that a sample-peak meter can miss.
- **Loudness range and short-term variation:** describe changes over time; a single full-file average hides quiet dialogue followed by a loud effect.
- **Spectral balance and masking risk:** track low-, mid- and high-frequency energy changes. More bass or treble is not automatically clearer; competing music/effects can mask dialogue.
- **Transient preservation and crest factor:** check whether impacts, consonants and musical attacks remain lively rather than being flattened.
- **Speech intelligibility and perceptual quality:** use speech-focused measures only where appropriate, and pair all objective scores with level-matched listening tests. No single metric proves that a scene feels better.

Reference standards and research:
- ITU-R BS.1770-5: https://www.itu.int/rec/R-REC-BS.1770/en
- EBU R 128 (2023): https://tech.ebu.ch/files/live/sites/tech/files/shared/r/r128v5_0.pdf
- EBU Tech 3343 guidance: https://tech.ebu.ch/files/live/sites/tech/files/shared/tech/tech3343v4_0.pdf
- Aalto University overview of objective audio-quality evaluation, including PEAQ and STOI: https://speechprocessingbook.aalto.fi/evaluation/objective-quality-evaluation/

### Controlled synthetic benchmark

A reproducible first-pass benchmark was run against a faithful port of the current `app.js` processing logic:

- 1,200 synthetic 3-second stereo scene variations, across 12 broad entertainment archetypes (dialogue, action, horror, comedy, anime-style scenes, sports, reality, documentary, music, trailers, thrillers and children's animation).
- 3,600 processing runs: every source variation through Balanced, Cinema and Night.
- Sample rate: 8 kHz for fast controlled testing. These are synthetic signals, not real dialogue recordings, film mixes or copyrighted soundtracks.
- Metrics inspected: short-window RMS spread, sample-peak change, full-file RMS change, spectral-centroid movement, broad-band energy redistribution, output ceiling-hit rate and normalized difference from the source.

Median results across all synthetic variations:

| Mode | Short-window level-spread reduction | Peak change | Full-file RMS change |
| --- | ---: | ---: | ---: |
| Balanced | 3.39 dB | -1.20 dB | -0.77 dB |
| Cinema | -0.16 dB | +0.72 dB | +0.89 dB |
| Night | 1.94 dB | -1.09 dB | approximately 0.00 dB |

Interpretation:
- Balanced smooths level changes, but still needs stronger peak safety and should avoid making quiet details unnaturally prominent.
- Cinema mostly preserves dynamics, but its current tonal-shaping stage raises average and peak levels. It has not yet demonstrated a reliably better cinematic impression.
- Night reduces level variation while preserving average RMS in these tests. This alone does not prove that dialogue is clearer or loud events feel comfortable.

**Limitations:** this benchmark is not a million-scenario test, not a standards-compliant LUFS/true-peak analysis, and not a human listening study. The synthetic signals cannot establish dialogue intelligibility, emotional impact, fatigue, or perceived quality. The next gate is proper loudness/true-peak metering, a more realistic test corpus, level-matched A/B listening, and a documented pass/fail rubric before changing the processing algorithm.
