/* SmartVolume Web SDK v0.1 — browser/player integration helper. */
(function (root) {
  "use strict";
  const PROFILES = ["balanced", "cinema", "night"];
  const attached = new WeakMap();
  class SmartVolumeSession {
    constructor(context, source, node, mediaElement) {
      this.context = context; this.source = source; this.node = node;
      this.mediaElement = mediaElement || null; this.closed = false;
    }
    setProfile(profile) {
      if (!PROFILES.includes(profile)) throw new TypeError("Unknown SmartVolume profile: " + profile);
      this.node.port.postMessage({ type: "profile", value: profile });
    }
    setEnabled(enabled) { this.node.port.postMessage({ type: "enabled", value: Boolean(enabled) }); }
    async resume() {
      if (this.closed) throw new Error("SmartVolume session is closed.");
      if (this.context.state !== "running") await this.context.resume();
    }
    async close() {
      if (this.closed) return;
      this.closed = true; this.source.disconnect(); this.node.disconnect();
      if (this.mediaElement) attached.delete(this.mediaElement);
    }
  }
  async function createNode(context, options) {
    if (!context || !context.audioWorklet) throw new Error("This playback environment does not support AudioWorklet.");
    const config = options || {};
    const fallback = root.document && root.document.currentScript ? root.document.currentScript.src : root.location.href;
    const workletUrl = config.workletUrl || new URL("./smartvolume-processor.js", fallback).href;
    await context.audioWorklet.addModule(workletUrl);
    const node = new AudioWorkletNode(context, "smartvolume-processor", {
      numberOfInputs: 1, numberOfOutputs: 1, channelCountMode: "max"
    });
    node.port.postMessage({ type: "profile", value: PROFILES.includes(config.profile) ? config.profile : "balanced" });
    node.port.postMessage({ type: "enabled", value: config.enabled !== false });
    return node;
  }
  async function connect(context, decodedAudioNode, destination, options) {
    if (!decodedAudioNode || typeof decodedAudioNode.connect !== "function") throw new TypeError("Pass a decoded audio AudioNode from the host player.");
    const node = await createNode(context, options);
    decodedAudioNode.connect(node); node.connect(destination || context.destination);
    return new SmartVolumeSession(context, decodedAudioNode, node, null);
  }
  async function attach(mediaElement, options) {
    if (!(mediaElement instanceof HTMLMediaElement)) throw new TypeError("Pass an HTMLAudioElement or HTMLVideoElement.");
    if (attached.has(mediaElement)) throw new Error("This media element already has a SmartVolume session.");
    const config = options || {};
    const context = config.context || new AudioContext();
    if (context.state !== "running") await context.resume();
    const source = context.createMediaElementSource(mediaElement);
    try {
      const node = await createNode(context, config);
      source.connect(node); node.connect(config.destination || context.destination);
      const session = new SmartVolumeSession(context, source, node, mediaElement);
      attached.set(mediaElement, session);
      return session;
    } catch (error) { source.disconnect(); throw error; }
  }
  root.SmartVolume = Object.freeze({ version: "0.1.0", profiles: PROFILES.slice(), createNode, connect, attach });
})(globalThis);
