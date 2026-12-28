// audio.js — every sound is synthesised live with WebAudio: the low rumble
// of granite on pebbled ice, the clack of a takeout, brush swish while
// sweeping, and a small club-room chime when points go on the board.
// No audio files, nothing borrowed. M toggles mute.

let ctx = null;
let master = null;
let rumbleGain = null;
let sweepGain = null;
let muted = false;

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Continuous ice rumble: looped noise through a low filter, gain by speed.
  const rumble = ctx.createBufferSource();
  rumble.buffer = noiseBuffer(2); rumble.loop = true;
  const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 320;
  rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
  rumble.connect(low).connect(rumbleGain).connect(master);
  rumble.start();
  // Brush swish: brighter noise, gain while sweeping.
  const brush = ctx.createBufferSource();
  brush.buffer = noiseBuffer(2); brush.loop = true; brush.playbackRate.value = 0.7;
  const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 2400; band.Q.value = 0.6;
  sweepGain = ctx.createGain(); sweepGain.gain.value = 0;
  brush.connect(band).connect(sweepGain).connect(master);
  brush.start();
}

export function setSlideAudio(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.22, speed * 0.028), t, 0.08);
  sweepGain.gain.setTargetAtTime(sweeping && speed > 0.4 ? 0.11 : 0, t, 0.05);
}

// Granite on granite: a short pitched knock, harder hits ring higher.
export function clack(force) {
  if (!ctx || force < 0.15) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(620 + force * 130, t);
  osc.frequency.exponentialRampToValueAtTime(240, t + 0.09);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.5, 0.1 + force * 0.09), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.18);
  const knock = ctx.createBufferSource();
  knock.buffer = noiseBuffer(0.06);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
  const kg = ctx.createGain();
  kg.gain.setValueAtTime(Math.min(0.3, force * 0.06), t);
  kg.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  knock.connect(hp).connect(kg).connect(master);
  knock.start(t);
}

function tone(freq, at, dur, vol, type = 'sine') {
  const osc = ctx.createOscillator();
  osc.type = type; osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(vol, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
  osc.connect(gain).connect(master);
  osc.start(at); osc.stop(at + dur + 0.05);
}

export function scoreChime(points, good) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const base = good ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 311.13];
  base.slice(0, Math.max(2, Math.min(points + 1, 4))).forEach((f, i) => tone(f, t + i * 0.13, 0.55, 0.16));
}

export function releaseWhoosh() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.5);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(500, t);
  bp.frequency.exponentialRampToValueAtTime(1600, t + 0.35);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  src.connect(bp).connect(gain).connect(master);
  src.start(t);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

// A soft wooden knock when a menu button is pressed.
export function uiClick() {
  if (!ctx) return;
  tone(880, ctx.currentTime, 0.12, 0.07, 'triangle');
}
