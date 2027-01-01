// 3D anatomy in the browser. Does what the Android app's own web page holder
// and file folder do (see lib/anatomy/atlas_files_web.dart and stage_web.dart).
window.tarivaAnatomy = (() => {
  // ---- The models: fetched once, then kept by the browser ----
  const shelf = version => 'tariva-anatomy-' + version, place = id => '/anatomy-model/' + id;

  async function kept(version, id) {
    try {
      // Models from before an update are no use any more.
      for (const name of await caches.keys()) if (name.startsWith('tariva-anatomy-') && name !== shelf(version)) await caches.delete(name);
      const r = await (await caches.open(shelf(version))).match(place(id));
      return r ? new Uint8Array(await r.arrayBuffer()) : null;
    } catch (e) { return null }
  }

  async function fetched(version, id, link, size, progress) {
    const stop = new AbortController();
    let timer; const wait = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 25000) };
    try {
      wait();
      const r = await fetch(link, { signal: stop.signal });
      if (!r.ok) throw new Error('model ' + r.status);
      const pieces = []; let have = 0;
      for (const reader = r.body.getReader(); ;) {
        wait();
        const { done, value } = await reader.read();
        if (done) break;
        pieces.push(value); have += value.length; progress(Math.min(1, have / size));
      }
      const whole = new Uint8Array(have); let at = 0;
      for (const p of pieces) { whole.set(p, at); at += p.length }
      const model = unpack(whole);
      // Kept unpacked and checked, so half a file is never opened again.
      try { await (await caches.open(shelf(version))).put(place(id), new Response(model)) } catch (e) {}
      return model;
    } finally { clearTimeout(timer) }
  }

  const forget = async (version, id) => { try { await (await caches.open(shelf(version))).delete(place(id)) } catch (e) {} };

  // ---- Unpacking (gzip). Written out, because iPhones before iOS 16.4 can't do it themselves ----
  function unpack(b) {
    if (b[0] === 0x1f && b[1] === 0x8b) b = inflate(b); // some networks unpack it on the way
    if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'TAR2') throw new Error('not a model');
    return b;
  }

  function table(lengths) {
    const count = new Uint16Array(16), next = new Uint16Array(16), order = new Uint16Array(lengths.length);
    for (const l of lengths) count[l]++;
    count[0] = 0;
    for (let i = 1; i < 16; i++) next[i] = next[i - 1] + count[i - 1];
    lengths.forEach((l, i) => { if (l) order[next[l]++] = i });
    return { count, order };
  }

  function inflate(b) {
    let at = 10; const flags = b[3];
    if (flags & 4) at += 2 + (b[at] | b[at + 1] << 8);
    if (flags & 8) while (b[at++]);
    if (flags & 16) while (b[at++]);
    if (flags & 2) at += 2;
    const e = b.length, size = (b[e - 4] | b[e - 3] << 8 | b[e - 2] << 16 | b[e - 1] << 24) >>> 0;
    if (e < 18 || size > 6e7) throw new Error('damaged');
    const out = new Uint8Array(size);
    let n = 0, hold = 0, held = 0;
    const bits = k => {
      while (held < k) { if (at >= e) throw new Error('cut short'); hold |= b[at++] << held; held += 8 }
      const v = hold & ((1 << k) - 1); hold >>>= k; held -= k; return v;
    };
    const symbol = t => {
      let code = 0, first = 0, index = 0;
      for (let l = 1; l < 16; l++) {
        if (!held) { if (at >= e) throw new Error('cut short'); hold = b[at++]; held = 8 }
        code |= hold & 1; hold >>>= 1; held--;
        const c = t.count[l];
        if (code - c < first) return t.order[index + code - first];
        index += c; first = first + c << 1; code <<= 1;
      }
      throw new Error('damaged');
    };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
    const LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
    const DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    for (let last = 0; !last;) {
      last = bits(1); const kind = bits(2);
      if (kind === 0) {
        hold = held = 0;
        const len = b[at] | b[at + 1] << 8; at += 4;
        out.set(b.subarray(at, at + len), n); at += len; n += len;
        continue;
      }
      let letters, steps;
      if (kind === 1) {
        letters = table(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); steps = table(Array(30).fill(5));
      } else if (kind === 2) {
        const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, L = Array(19).fill(0), all = [];
        for (let i = 0; i < nc; i++) L[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3);
        const t = table(L);
        while (all.length < nl + nd) {
          const s = symbol(t);
          if (s < 16) { all.push(s); continue }
          const v = s === 16 ? all[all.length - 1] : 0;
          for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r; r--) all.push(v);
        }
        letters = table(all.slice(0, nl)); steps = table(all.slice(nl));
      } else throw new Error('damaged');
      for (;;) {
        let s = symbol(letters);
        if (s < 256) { out[n++] = s; continue }
        if (s === 256) break;
        s -= 257;
        const len = LB[s] + bits(LX[s]), d = symbol(steps), back = DB[d] + bits(DX[d]);
        for (let i = 0; i < len; i++, n++) out[n] = out[n - back];
      }
    }
    if (n !== out.length) throw new Error('damaged');
    return out;
  }

  // ---- The page that draws them ----
  const models = new Map(); // what open() has ready for the page

  return {
    async open(version, id, link, size, progress) {
      let model = await kept(version, id);
      if (!model) {
        const url = await link(); // only asked for when it's needed
        model = await fetched(version, id, url, size, progress);
      }
      models.clear(); models.set(id, model);
      return true;
    },
    forget,

    page(src, id, begin, said) {
      const frame = document.createElement('iframe');
      frame.title = '3D model';
      // Touches go to the app, which passes them on: its own buttons lie over the model.
      frame.style.cssText = 'border:0;width:100%;height:100%;display:block;pointer-events:none;background:#07191c';
      frame.tabIndex = -1;
      frame.addEventListener('load', () => {
        const page = frame.contentWindow, model = models.get(id);
        if (!page || !page.Anatomy) return;
        page.Host = { postMessage: said };
        try {
          page.eval(begin());
          const view = new DataView(model.buffer, model.byteOffset), n = view.getUint32(4, true);
          page.Anatomy.load(JSON.parse(new TextDecoder().decode(model.subarray(8, 8 + n))), model.subarray(8 + n));
        } catch (e) { said(JSON.stringify({ t: 'error', m: String(e) })) }
      });
      frame.src = src;
      return frame;
    },
    run(frame, call) { try { frame.contentWindow.eval(call) } catch (e) {} },
    finger(frame, type, id, x, y, time, second) { try { frame.contentWindow.Anatomy.finger(type, id, x, y, time, second) } catch (e) {} },
    wheel(frame, by) { try { frame.contentWindow.Anatomy.wheel(by) } catch (e) {} },
    unpack,
  };
})();
