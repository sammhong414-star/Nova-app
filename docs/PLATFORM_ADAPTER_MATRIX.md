# SmartVolume Platform Adapter Matrix

This matrix separates the reusable signal-processing contract from platform-specific integration work.

| Environment | Integration approach | Current status | Sub-day evaluation? |
|---|---|---|---|
| HTML5 web player | Web Audio API + AudioWorklet | Experimental adapter supplied | Potentially, if authorised player exposes an eligible audio element/audio graph |
| Platform-owned web player with decoded PCM | Connect worklet to approved decoded-audio node | API helper supplied | Potentially, with engineering access and compatible runtime |
| Android app / TV | Native audio pipeline or approved audio effect / native library | Not implemented | No guarantee; requires native adapter and device testing |
| Apple platforms | AVAudioEngine or approved native media pipeline | Not implemented | No guarantee; requires native adapter and platform testing |
| Fire TV / Roku / consoles | Platform/vendor-supported audio insertion point | Not implemented | Depends on SDK and certification constraints |
| DRM-protected streaming apps | Service/device-owner-approved playback insertion point | Not accessible from this project | No external capture or DRM bypass |

## Reusable processing contract

A platform adapter should provide:
- Decoded PCM frames with explicit sample rate and channel layout.
- A low-latency process call that returns the same number of frames.
- A profile selector (balanced, cinema, night).
- A hard bypass that is bit-transparent where possible.
- No network access or content upload by default.
- Telemetry disabled by default and opt-in if later introduced.

The current Web Audio worklet is a reference implementation of a basic linked-channel compressor. It is not yet a stable cross-platform DSP core. A future shared C/C++ DSP library with WebAssembly, Android NDK and Apple wrappers would reduce duplicated algorithm work, but must be designed and benchmarked before being described as production-ready.
