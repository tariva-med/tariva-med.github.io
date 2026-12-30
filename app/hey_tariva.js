// "Hey TARIVA" in the browser. The same offline listener as the Android app,
// with the same commands (see MainActivity.kt), so lib/assistant/wake_word.dart
// talks to both in the same way.
//
// The listening engine and the voice file (41 MB) are only fetched when someone
// switches "Hey TARIVA" on. The browser keeps them, so that happens once.
// Nothing that is heard leaves the browser.
window.tarivaWake = (() => {
  const FILE = { name: 'en-small-1.tar.gz', size: 41136649, sha256: 'dea95ad4fc6e8eb10ab46c2a1d44eb9ffc08ed8cbb282c3c1f59e85fc9a9dd22' };
  const at = name => new URL('../voice/' + name, document.baseURI).href;
  // "Tariva" isn't a word the voice file knows: these sound the same to it. Same list as WakeWord.kt.
  const PHRASES = ['hey the river', 'hey to river', 'hey a river', 'hey trivia', 'hey tariff', 'hey tara', 'hey terra'];

  const iosApp = navigator.standalone === true; // iPhone Home Screen: no speech recognition for the question itself
  const supported = !iosApp && !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode &&
    window.WebAssembly && window.indexedDB && window.Worker && (window.SpeechRecognition || window.webkitSpeechRecognition));

  const saved = { get(k) { try { return localStorage['tariva_' + k] } catch (e) { return undefined } }, set(k, v) { try { localStorage['tariva_' + k] = v } catch (e) {} } };
  let enabled = saved.get('wake') === 'on', signedIn = false, held = false;
  let learned = []; try { learned = JSON.parse(saved.get('wake_phrases') || '[]') } catch (e) {}
  let tell = async () => null; // set by the app
  const phrases = () => [...new Set([...PHRASES, ...learned])];
  const matches = text => phrases().some(p => ` ${text} `.includes(` ${p} `));

  // ---- The voice file and the engine ----

  let worker = null, engine = null, failedAt = 0, retry = 0;
  const parts = []; let have = 0; // kept between tries, so a dropped connection carries on where it stopped
  const status = (state, progress = 0) => tell('voiceFile', { state, progress });

  async function download() {
    let last = -1;
    for (let tries = 0; ; tries++) {
      try {
        const r = await fetch(at(FILE.name), have ? { headers: { Range: `bytes=${have}-` } } : {});
        if (!r.ok) throw new Error('voice file ' + r.status);
        if (have && r.status !== 206) { parts.length = 0; have = 0 }
        const reader = r.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value); have += value.length; tries = 0;
          const now = Math.min(99, Math.floor(have / FILE.size * 100));
          if (now !== last) status('downloading', (last = now) / 100);
        }
        if (have < FILE.size) throw new Error('cut off');
        break;
      } catch (e) {
        if (have >= FILE.size) break;
        if (tries >= 4) throw e;
        await new Promise(go => setTimeout(go, 1500 * (tries + 1)));
      }
    }
    const blob = new Blob(parts); parts.length = 0; have = 0;
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (sum !== FILE.sha256) throw new Error('voice file damaged');
    return URL.createObjectURL(blob);
  }

  function getEngine() {
    return engine ||= new Promise((resolve, reject) => {
      const first = saved.get('voice_file') !== FILE.name;
      if (first) status('downloading', 0);
      const w = new Worker(at('engine-1.js'));
      const fail = e => { console.warn('Hey TARIVA:', e); w.terminate(); reject(e) };
      w.onerror = e => fail(e.message || 'engine');
      w.onmessage = async ({ data: m }) => {
        if (!m || m.recognizerId) return;
        if (m.event === 'need') {
          try { const url = await download(); w.postMessage({ action: 'model', modelUrl: url }); worker = { url } } catch (e) { fail(e) }
        } else if (m.event === 'load') {
          if (worker?.url) URL.revokeObjectURL(worker.url);
          navigator.storage?.persist?.().catch(() => {});
          saved.set('voice_file', FILE.name); w.onmessage = null; retry = 0; worker = w; status('ready', 1); resolve(w);
        } else if (m.event === 'error') fail(m.error);
      };
      w.postMessage({ action: 'load', modelUrl: at(FILE.name) });
    }).catch(e => { engine = worker = null; failedAt = Date.now(); status('failed'); throw e });
  }

  // ---- The microphone ----

  const TAP = `registerProcessor('tariva-tap', class extends AudioWorkletProcessor {
    constructor() { super(); this.b = new Float32Array(4096); this.n = 0 }
    process([input]) { const c = input[0]; if (c) for (let i = 0; i < c.length; i++) { this.b[this.n++] = c[i] * 32768; if (this.n === 4096) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(4096); this.n = 0 } } return true }
  })`;
  let tapUrl = null, ids = 0;

  /** Listens until close() is called. `words` limits what it can hear; without it, anything. */
  async function openMic(words, hear) {
    const w = await getEngine();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    const ctx = new AudioContext(), id = 'l' + (++ids);
    let closed = false;
    const wakeUp = () => ctx.resume().catch(() => {});
    const onMessage = ({ data: m }) => { if (!closed && m?.recognizerId === id && m.result) hear(m.result) };
    const close = () => {
      if (closed) return; closed = true;
      for (const t of stream.getTracks()) t.stop();
      removeEventListener('pointerdown', wakeUp, true);
      ctx.close().catch(() => {});
      w.removeEventListener('message', onMessage);
      w.postMessage({ action: 'remove', recognizerId: id });
    };
    try {
      tapUrl ||= URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
      await ctx.audioWorklet.addModule(tapUrl);
      w.addEventListener('message', onMessage);
      w.postMessage({ action: 'create', recognizerId: id, sampleRate: ctx.sampleRate, grammar: words && JSON.stringify([...words, '[unk]']) });
      const tap = new AudioWorkletNode(ctx, 'tariva-tap', { numberOfOutputs: 1 });
      tap.port.onmessage = ({ data }) => { if (!closed) w.postMessage({ action: 'audioChunk', recognizerId: id, data, sampleRate: ctx.sampleRate }, [data.buffer]) };
      ctx.createMediaStreamSource(stream).connect(tap);
      tap.connect(ctx.destination); // silent, but some browsers only run a tap that leads somewhere
      // After a refresh the browser may wait for a touch before it lets the page hear anything.
      if (ctx.state !== 'running') { addEventListener('pointerdown', wakeUp, true); wakeUp() }
    } catch (e) { close(); throw e }
    return close;
  }

  // ---- Listening for the name ----

  let closeMic = null, turn = 0, starting = false, timer = 0;
  const wanted = () => supported && enabled && signedIn && !held && document.visibilityState === 'visible';
  const later = ms => { clearTimeout(timer); timer = setTimeout(update, ms) };

  function stop() { turn++; starting = false; closeMic?.(); closeMic = null }

  async function update() {
    clearTimeout(timer);
    if (!wanted()) { if (closeMic || starting) stop(); return }
    if (closeMic || starting) return;
    const mine = ++turn; starting = true;
    try {
      await getEngine();
      if (mine !== turn) return;
      const close = await openMic(phrases(), r => { if (r.text && matches(r.text)) onWake() });
      if (mine !== turn) return close();
      closeMic = close;
    } catch (e) {
      if (mine !== turn) return;
      if (e?.name === 'NotAllowedError') { enabled = false; saved.set('wake', 'off'); tell('listening', false) }
      else later(Math.min(300, 30 * 2 ** retry++) * 1000);
    } finally { if (mine === turn) starting = false }
  }

  async function onWake() {
    if (held) return;
    held = true; stop();
    if (await tell('wake', null) !== true) { held = false; later(500) }
  }

  document.addEventListener('visibilitychange', () => later(document.visibilityState === 'visible' ? 300 : 0));
  addEventListener('online', () => { if (failedAt) later(1000) });

  /** Voice training: what the engine makes of one try at "Hey TARIVA". */
  async function train(seconds) {
    let close = null, partial = '', done;
    const heard = new Promise(r => done = r);
    try {
      close = await openMic(null, r => { if (r.partial) partial = r.partial; if (r.text) done(r.text) });
      setTimeout(() => done(partial), seconds * 1000);
      return await heard;
    } catch (e) { return '' } finally { close?.() }
  }

  const commands = {
    async requestMicrophone() {
      try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); return true } catch (e) { return false }
    },
    setInApp({ on }) { enabled = on; saved.set('wake', on ? 'on' : 'off'); retry = 0; update(); if (on && !engine) getEngine().catch(() => {}) },
    async inAppStatus() {
      let p = null; try { p = await navigator.permissions.query({ name: 'microphone' }) } catch (e) {}
      return enabled && p?.state !== 'denied';
    },
    async prepareVoice() { try { await getEngine(); return true } catch (e) { return false } },
    trainWake({ seconds }) { return train(seconds || 5) },
    setWakeLearned({ phrases: p }) {
      learned = p.map(x => x.trim().toLowerCase()).filter(x => x.length >= 7 && x.includes(' ')).slice(0, 4);
      saved.set('wake_phrases', JSON.stringify(learned)); if (closeMic || starting) stop(); later(300);
    },
    setSignedIn({ on }) { signedIn = on; update() },
    pauseWake() { held = true; stop() },
    resumeWake() { held = false; later(400) },
  };
  return {
    supported,
    listen(f) { tell = async (method, args) => JSON.parse(await f(method, JSON.stringify(args)) ?? 'null') },
    async run(method, args) { return JSON.stringify(await commands[method]?.(JSON.parse(args)) ?? null) },
  };
})();
