# SmartVolume

A mobile-friendly proof of concept for adaptive audio level regulation.

## V1 demo features
- Import a browser-supported audio file.
- Analyse audio in short windows and adjust gain toward a listening profile.
- Choose Balanced, Cinema, or Night mode.
- A/B playback of the original and processed audio.
- Export the processed result as a WAV file.
- Process locally in the browser; files are not uploaded.

## Run it
Open `index.html` in a modern browser, or serve the repository with a static web server / GitHub Pages. Choose an audio file, select a mode, press **Analyse & regulate audio**, then compare the two versions.

## Important technical scope
This is an early demonstration using short-window RMS level estimation, smoothed gain changes, and a simple soft-knee peak-control stage. It is not a standards-certified loudness normalizer, does not perform speech recognition or dialogue separation, and has not been independently benchmarked. The modes are prototype presets, not calibrated acoustic standards.

This web demo processes files selected by the user. It cannot intercept or change audio playing inside Netflix, Prime Video, Disney+, or other protected streaming apps. That would require supported integration at the streaming-service, device/TV operating-system, or compatible playback-hardware level.

## Next milestones
1. Test on multiple speech, music, and film-scene samples.
2. Measure loudness and peak behaviour before/after processing.
3. Tune gain smoothing and peak control using listening tests.
4. Add a repeatable comparison and evaluation report.
5. Explore supported Android / TV integration paths.

## Publishing
GitHub Pages is configured to deploy this static site through the workflow in `.github/workflows/deploy-pages.yml` whenever changes are pushed to `main`.
