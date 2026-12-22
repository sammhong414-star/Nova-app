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

### Current measurement report

The browser report currently calculates:
- Full-file RMS average level in dBFS.
- Sample peak in dBFS (not true peak).
- Peak-to-average ratio (sample peak minus RMS average).
- The 90th-to-10th percentile spread of 250 ms RMS windows.
- A graph comparing original and processed 250 ms RMS levels.

These measurements are descriptive signal statistics. They are not LUFS, LRA, true peak, dialogue intelligibility, or a certification of perceived quality.

### Validation status and next tests

No independently executed synthetic benchmark or controlled human listening study is currently claimed. The initial ten-person feedback survey is exploratory only. The next validation work should use a documented set of lawful or consented speech, music, and entertainment-style test clips; level-matched A/B playback; blind/randomized ordering where practical; and recorded ratings for dialogue clarity, loudness comfort, naturalness, music impact, and preference. Report sample sizes and results transparently.

Before using this project to support commercial performance claims, add standards-compliant loudness and true-peak measurement and have the processing evaluated by experienced audio engineers.


## Evidence export and fair playback comparison

The demo includes an optional RMS-based playback matching control. When enabled and both versions are available, playback is attenuated to the quieter version's full-file RMS reference; it does not boost either version. This is a practical control against simple loudness bias, not a substitute for calibrated loudness matching or a blind listening protocol. The downloaded WAV is unchanged by this playback-only control.

The analysis report can be exported as JSON. It includes the selected profile, source metadata, original and processed signal measurements, deltas, definitions, timestamp, and explicit limitations. Keep the exported reports with the exact source clips and test notes so results can be reproduced.

## Acquisition-readiness workstream

SmartVolume is being developed as a potential licensable or acquirable audio-technology asset, not merely a consumer app. The key proof points are:

1. Reproducible performance on representative, rights-cleared audio.
2. Independent listening evidence with level-matched comparisons.
3. A defensible technical advantage over basic dynamic-range compression and existing device features.
4. A documented integration architecture and a working playback-pipeline proof of concept.
5. Clear ownership records for code, datasets, designs, and any third-party dependencies.
6. Evidence of customer or industry demand, ideally through a technical evaluation or pilot.

No acquisition-readiness percentage or commercial performance claim should be presented as verified until those proof points are independently supported.


## Project strategy documents

- [Technical architecture and integration model](docs/TECHNICAL_ARCHITECTURE.md)
- [Validation protocol](docs/VALIDATION_PROTOCOL.md)
- [Strategic buyer and acquisition thesis](docs/BUYER_AND_ACQUISITION_STRATEGY.md)


## Streaming-player integration kit

An experimental Web Audio adapter is available for evaluation in an authorised HTML5 player:
- [Integration quickstart](docs/INTEGRATION_QUICKSTART.md)
- [Platform adapter matrix](docs/PLATFORM_ADAPTER_MATRIX.md)
- [Web player integration example](examples/web-player.html)
- SDK entry point: sdk/smartvolume.js
- AudioWorklet processor: sdk/smartvolume-processor.js

The adapter is a reference implementation of basic linked-channel compression. It does not provide direct access to protected streaming playback and is not a native SDK for TV, mobile, Roku, Fire TV, or consoles. A platform owner must provide an approved insertion point in its own playback pipeline. A sub-day target applies only to a limited evaluation in a compatible, already-accessible test player; it is not a promise of production rollout or platform certification.
