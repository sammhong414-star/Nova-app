# SmartVolume — Technical Architecture Note

**Status:** Concept and browser-file prototype. This document describes a proposed architecture, not a deployed streaming integration.

## Product thesis

SmartVolume is intended to be a viewer-controlled audio-processing layer that improves listening consistency while preserving the artistic character of dialogue, music, and effects.

## Current prototype boundary

The current web demo:
- Decodes a user-selected audio file with the browser Web Audio API.
- Applies one of three experimental processing profiles.
- Calculates full-file RMS, sample peak, peak-to-average ratio, and 250 ms RMS-window spread.
- Supports original/processed playback, optional conservative RMS-based playback matching, WAV export, and JSON report export.

It does **not** process protected streaming playback, perform speech recognition or source separation, calculate standards-compliant LUFS/LRA/true peak, or prove dialogue intelligibility.

## Proposed integration model

A future implementation could be evaluated in one of three places:

1. **Streaming application playback pipeline:** the platform supplies decoded audio to a processing stage before output.
2. **Device / TV operating system audio layer:** a supported device-level component processes audio from compatible applications.
3. **External playback hardware:** a compatible device receives and processes an audio stream before sending it to the display or speakers.

The streaming-app route offers the strongest control over content metadata and user experience, but requires platform engineering cooperation. Device and hardware routes have different compatibility, latency, licensing, and audio-format constraints.

## Proposed signal path

Source audio → decode → channel/layout inspection → loudness and peak analysis → optional speech-aware analysis → user-selected processing profile → peak-safe output stage → device output.

## Engineering requirements to investigate

- Standards-aware programme loudness and true-peak metering.
- Channel-layout preservation, including multichannel content.
- Low-latency processing and predictable buffering.
- Sample-rate and codec compatibility.
- Clipping prevention and transparent bypass.
- Audio/video synchronisation.
- Dynamic metadata and passthrough interactions.
- Accessibility, user controls, privacy, and telemetry minimisation.
- A/B evaluation against platform loudness normalisation, TV dialogue modes, and conventional dynamic-range compression.

## Differentiation hypothesis

The potential differentiator is not merely compression or volume levelling. It is a user-configurable processing approach that balances dialogue intelligibility, loudness comfort, transient preservation, and cinematic impact across varied content.

That hypothesis remains unproven. It must be tested against strong baselines and validated by listeners and audio engineers.

## Non-goals for the current browser demo

- No DRM circumvention or capture of protected streaming audio.
- No claim of direct Netflix, Hulu, Prime Video, or Disney+ integration.
- No claim of standards compliance or clinical/accessibility certification.
- No claim that every listener or scene benefits.

## Evidence needed before a platform pilot

1. Rights-cleared benchmark set and documented test protocol.
2. Level-matched and preferably blinded listening results.
3. Objective metrics with documented implementations and test conditions.
4. Baseline comparisons against common audio processing methods.
5. Latency, CPU, memory, and audio/video sync measurements.
6. A reproducible integration proof of concept.
7. Clear code, dataset, dependency, and intellectual-property ownership records.
