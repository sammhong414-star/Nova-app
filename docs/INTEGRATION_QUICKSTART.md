# SmartVolume Integration Quickstart

**SDK status:** experimental Web Audio reference adapter, v0.1.0.  
**Goal:** give an authorised web-player engineer a small, reviewable integration surface.  
**Not a claim:** this is not a Netflix, Hulu, Prime Video, or Disney+ integration, certification, or a promise of a sub-day production rollout.

## Fastest supported path: authorised HTML5 web player

Files:
- sdk/smartvolume.js
- sdk/smartvolume-processor.js

1. Serve both files from the same trusted origin as the player, or an approved immutable asset origin.
2. Load the helper in the player bundle:
   ~~~html
   <script src="/smartvolume/sdk/smartvolume.js"></script>
   ~~~
3. From a user-gesture handler, attach to an eligible media element:
   ~~~js
   const session = await SmartVolume.attach(videoElement, {
     profile: "balanced",
     workletUrl: "/smartvolume/sdk/smartvolume-processor.js"
   });
   ~~~
4. Expose profile and bypass controls:
   ~~~js
   session.setProfile("night");
   session.setEnabled(false);
   ~~~
5. Test channel layouts, seek/pause/resume, track changes, audio/video sync, CPU, memory, latency, and fallback behavior on supported devices.

## Preferred integration for a platform-owned player

For a player that already owns decoded PCM or an audio graph, use the lower-level API:
~~~js
const session = await SmartVolume.connect(
  playerAudioContext,
  decodedProgramAudioNode,
  playerOutputNode,
  { profile: "balanced", workletUrl: "/assets/smartvolume-processor.js" }
);
~~~

This lets the host player control decoding, DRM, track selection, routing, output format and lifecycle. The host must ensure the node receives decoded programme audio and that its security policy permits the worklet.

## Important constraints

- This helper uses Web Audio API and AudioWorklet. It is not a native Android, iOS, tvOS, Roku, Fire TV, or console SDK.
- The HTMLMediaElement helper may be unsuitable for protected/EME/DRM playback, cross-origin media, secure audio paths, or players that disallow Web Audio routing. Do not attempt to bypass those protections.
- For DRM-protected streaming, the service/device owner must provide an approved insertion point in its own playback pipeline. SmartVolume cannot extract protected audio from a third-party app.
- Native platforms need separate adapters (for example, Android audio pipeline/AudioEffect integration, Apple AVAudioEngine, and device-vendor APIs). They require platform-specific engineering and testing.
- The worklet is a basic linked-channel compressor prototype, not dialogue separation, speech recognition, LUFS/true-peak normalisation, or a validated SmartVolume algorithm.
- Profiles are initial parameter presets and need listening validation. A platform pilot must include a hard bypass and rollback path.
- A one-day target can only mean a limited engineering evaluation in a compatible test player, after code access, approvals, dependencies and a test environment are ready. It cannot mean approval, certification or production deployment.

## Platform handoff checklist

Before a pilot, the platform team must provide:
- Player architecture and supported insertion point.
- Supported browser/runtime and AudioWorklet policy.
- DRM/security constraints and approved audio path.
- Supported channel layouts, sample rates and output devices.
- Performance budgets and audio/video sync tolerance.
- Test content and QA/certification process.
- Named engineering owner and rollback procedure.

## Integration test matrix

| Test | Pass condition |
|---|---|
| Start, pause, resume, seek | No stuck audio or duplicate routing |
| Profile changes | Changes apply without playback interruption |
| Bypass | Output returns to unprocessed signal |
| Mono, stereo, multichannel | No unexpected channel loss or mapping |
| Sample-rate changes | No crash, distortion or persistent pitch shift |
| CPU / memory | Within host player budget |
| Audio/video sync | Within host platform tolerance |
| DRM / protected path | Use only the platform-approved insertion point |
| Unsupported runtime | Cleanly fall back to original playback |

Open examples/web-player.html from a local static server and select a rights-cleared audio file. This is a local demonstration, not a streaming-service integration.
