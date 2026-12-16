/* Focusly sound: ambient noise and the end-of-phase chime, all made with the Web Audio API.
   No audio files, so it works offline and the app stays tiny. */
(function (root) {
  'use strict';

  var ctx = null;
  var master = null;
  var current = null;   // { name, nodes: [], stop() }
  var volume = 0.5;

  function audio() {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  }

  /** A few seconds of noise in a buffer that loops. kind: white, pink or brown. */
  function noiseBuffer(c, kind, seconds) {
    var len = Math.floor(c.sampleRate * seconds);
    var buf = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (var i = 0; i < len; i++) {
        var w = Math.random() * 2 - 1;
        if (kind === 'pink') {
          // Paul Kellet's refined pink filter
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
          b6 = w * 0.115926;
        } else if (kind === 'brown') {
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.5;
        } else {
          d[i] = w * 0.5;
        }
      }
      // Fade the loop seam so there's no click.
      var fade = Math.min(2000, Math.floor(len / 10));
      for (var j = 0; j < fade; j++) {
        var k = j / fade;
        d[len - fade + j] = d[len - fade + j] * (1 - k) + d[j] * k;
      }
    }
    return buf;
  }

  function loop(c, kind) {
    var src = c.createBufferSource();
    src.buffer = noiseBuffer(c, kind, 6);
    src.loop = true;
    return src;
  }

  function lfo(c, freq, depth, target, base) {
    var o = c.createOscillator();
    var g = c.createGain();
    o.frequency.value = freq;
    g.gain.value = depth;
    o.connect(g);
    g.connect(target);
    if (base != null) target.value = base;
    o.start();
    return o;
  }

  var builders = {
    white: function (c, out) { var s = loop(c, 'white'); var g = c.createGain(); g.gain.value = 0.35; s.connect(g); g.connect(out); s.start(); return [s, g]; },
    pink: function (c, out) { var s = loop(c, 'pink'); var g = c.createGain(); g.gain.value = 0.7; s.connect(g); g.connect(out); s.start(); return [s, g]; },
    brown: function (c, out) { var s = loop(c, 'brown'); var g = c.createGain(); g.gain.value = 0.8; s.connect(g); g.connect(out); s.start(); return [s, g]; },
    rain: function (c, out) {
      // Steady patter (high band) on top of a soft low rumble, with a slow swell.
      var hi = loop(c, 'pink'), lo = loop(c, 'brown');
      var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      var bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 7000;
      var gh = c.createGain(); gh.gain.value = 0.55;
      var gl = c.createGain(); gl.gain.value = 0.35;
      hi.connect(hp); hp.connect(bp); bp.connect(gh); gh.connect(out);
      lo.connect(gl); gl.connect(out);
      var o = lfo(c, 0.07, 0.12, gh.gain, 0.55);
      hi.start(); lo.start();
      return [hi, lo, hp, bp, gh, gl, o];
    },
    waves: function (c, out) {
      // Brown noise through a filter that opens and closes like waves on a shore.
      var s = loop(c, 'brown');
      var f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.7;
      var g = c.createGain();
      s.connect(f); f.connect(g); g.connect(out);
      var o1 = lfo(c, 0.11, 500, f.frequency, 700);
      var o2 = lfo(c, 0.11, 0.35, g.gain, 0.6);
      s.start();
      return [s, f, g, o1, o2];
    }
  };

  function stop(fadeMs) {
    if (!current || !ctx) { current = null; return; }
    var cur = current;
    current = null;
    var t = ctx.currentTime;
    var fade = (fadeMs == null ? 600 : fadeMs) / 1000;
    cur.gain.gain.cancelScheduledValues(t);
    cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
    cur.gain.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(function () {
      cur.nodes.forEach(function (n) { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) {} });
      try { cur.gain.disconnect(); } catch (e) {}
    }, fade * 1000 + 50);
  }

  /** Starts an ambient sound (or switches to another). name 'off' stops it. */
  function play(name) {
    if (current && current.name === name) return;
    stop(400);
    if (!name || name === 'off' || !builders[name]) return;
    var c = audio();
    if (!c) return;
    var g = c.createGain();
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(1, c.currentTime + 1.2);
    g.connect(master);
    current = { name: name, gain: g, nodes: builders[name](c, g) };
  }

  function setVolume(v) {
    volume = Math.min(1, Math.max(0, Number(v) || 0));
    if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
  }

  /** A soft three-note bell. up = true for "back to work", false for "take a break". */
  function chime(up) {
    var c = audio();
    if (!c) return;
    var notes = up ? [523.25, 659.25, 783.99] : [783.99, 659.25, 523.25];
    var t0 = c.currentTime + 0.05;
    var out = c.createGain();
    out.gain.value = Math.max(0.25, volume);
    out.connect(c.destination);
    notes.forEach(function (f, i) {
      [1, 2.01].forEach(function (mult, h) {
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = 'sine';
        o.frequency.value = f * mult;
        var t = t0 + i * 0.22;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(h ? 0.05 : 0.22, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        o.connect(g); g.connect(out);
        o.start(t); o.stop(t + 1.7);
      });
    });
    setTimeout(function () { try { out.disconnect(); } catch (e) {} }, 2600);
  }

  function playing() { return current ? current.name : 'off'; }

  root.FocuslySound = { play: play, stop: stop, setVolume: setVolume, chime: chime, playing: playing, supported: !!(root.AudioContext || root.webkitAudioContext) };
})(typeof window !== 'undefined' ? window : this);
