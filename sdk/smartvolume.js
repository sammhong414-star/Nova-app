/* SmartVolume Web SDK v0.1.1 — browser/player integration helper. */
(function (root) {
  "use strict";
  const PROFILES = ["balanced", "cinema", "night"];
  const attached = new WeakMap();
  const scriptUrl = root.document && root.document.currentScript ? root.document.currentScript.src : null;

  class SmartVolumeSession {
    constructor(context, source, node, mediaElement, destination) {
      this.context = context; this.source = source; this.node = node;
      this.mediaElement = mediaElement || null;
      this.destination = destination || context.destination;
      this.closed = false;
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
      this.closed = true;
      this.source.disconnect();
      this.node.disconnect();
      // Restore the original, unprocessed route when the session is removed.
      this.source.connect(this.destination);
      if (this.mediaElement) attached.delete(this.mediaElement);
    }
  }

  async function createNode(context, options) {
    if (!context || !context.audioWorklet) throw new Error("This playback environment does not support AudioWorklet.");
    const config = options || {};
    const baseUrl = scriptUrl || root.location.href;
    const workletUrl = config.workletUrl || new URL("./smartvolume-processor.js", baseUrl).href;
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
    const output = destination || context.destination;
    const node = await createNode(context, options);
    decodedAudioNode.connect(node);
    node.connect(output);
    return new SmartVolumeSession(context, decodedAudioNode, node, null, output);
  }

  async function attach(mediaElement, options) {
    if (!(mediaElement instanceof HTMLMediaElement)) throw new TypeError("Pass an HTMLAudioElement or HTMLVideoElement.");
    if (attached.has(mediaElement)) throw new Error("This media element already has a SmartVolume session.");
    const config = options || {};
    const context = config.context || new AudioContext();
    if (context.state !== "running") await context.resume();
    // Load the worklet before rerouting the media element, so a failed load cannot strand audio.
    const node = await createNode(context, config);
    const source = context.createMediaElementSource(mediaElement);
    const output = config.destination || context.destination;
    try {
      source.connect(node);
      node.connect(output);
      const session = new SmartVolumeSession(context, source, node, mediaElement, output);
      attached.set(mediaElement, session);
      return session;
    } catch (error) {
      source.disconnect();
      node.disconnect();
      source.connect(context.destination);
      throw error;
    }
  }

  root.SmartVolume = Object.freeze({
    version: "0.1.1",
    profiles: PROFILES.slice(),
    createNode,
    connect,
    attach
  });
})(globalThis);
