// Uso:  node montar.js ascensor             (video final con voz de Gemini)
//       node montar.js ascensor --sin-voz   (prueba gratis: no llama a la API)
//       node montar.js ascensor --fps 60
// Sin dependencias: solo Node + FFmpeg + Edge (para convertir dibujos a PNG).
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

const args = process.argv.slice(2);
const nombre = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--fps');
const sinVoz = args.includes('--sin-voz');
const FPS = args.includes('--fps') ? Number(args[args.indexOf('--fps') + 1]) : 30;
const fallo = m => { console.error('\nERROR: ' + m); process.exit(1); };
if (!nombre) fallo('Falta el nombre del video. Ejemplo: node montar.js ascensor');
if (FPS !== 30 && FPS !== 60) fallo('--fps debe ser 30 o 60.');

const RAIZ = __dirname, DIR = path.join(RAIZ, 'videos', nombre), CACHE = path.join(DIR, 'cache');
if (!fs.existsSync(path.join(DIR, 'guion.json'))) fallo('No existe videos/' + nombre + '/guion.json');
const guion = JSON.parse(fs.readFileSync(path.join(DIR, 'guion.json'), 'utf8'));
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(path.join(RAIZ, 'salida'), { recursive: true });
const hash = x => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);
const SR = 48000;

// ---------- FFmpeg ----------
function buscarFF() {
  if (!spawnSync('ffmpeg', ['-version']).error) return 'ffmpeg';
  const base = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base).filter(d => d.startsWith('Gyan.FFmpeg')))
    for (const s of fs.readdirSync(path.join(base, d))) {
      const p = path.join(base, d, s, 'bin', 'ffmpeg.exe');
      if (fs.existsSync(p)) return p;
    }
  fallo('No encuentro FFmpeg.');
}
const FF = buscarFF();
function ff(a) {
  const r = spawnSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { cwd: DIR, maxBuffer: 1 << 30 });
  if (r.status !== 0) fallo('FFmpeg: ' + r.stderr);
  return r.stdout;
}
const ffAsync = a => new Promise(ok => {
  const h = spawn(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { cwd: DIR, stdio: ['ignore', 'ignore', 'pipe'] });
  let err = ''; h.stderr.on('data', d => err += d);
  h.on('close', cod => cod === 0 ? ok() : fallo('FFmpeg: ' + err));
});
function decodificar(archivo, filtro) {
  const b = ff(['-i', archivo, ...(filtro ? ['-af', filtro] : []), '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-']);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - b.length % 4));
}

// ---------- Voz (con cache: solo se paga lo que cambia) ----------
function llave() {
  const f = path.join(RAIZ, '.env');
  const m = fs.existsSync(f) && fs.readFileSync(f, 'utf8').match(/^GEMINI_API_KEY[ \t]*=[ \t]*["']?([^\s"']+)/m);
  return m ? m[1] : null;
}
const vozDe = e => ({ ...guion.voz, ...(typeof e.voz === 'string' ? guion.voces[e.voz] : e.voz || {}) });
const archivoVoz = e => path.join(CACHE, 'voz_' + hash([vozDe(e), e.texto]) + '.wav');
function guardarWav(f, x) {
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  fs.writeFileSync(f, b);
}
// Corta una grabacion larga en las frases de cada escena: elige las pausas mas largas que caen donde toca segun el texto
function cortar(x, textos) {
  const v = SR / 100, n = Math.floor(x.length / v), niv = Array.from({ length: n }, (_, i) => { let s = 0; for (let j = i * v; j < (i + 1) * v; j++) s += Math.abs(x[j]); return s / v; });
  const pico = [...niv].sort((a, b) => b - a)[Math.floor(n * 0.02)], voz = niv.map(q => q > pico * 0.05), ac = []; voz.reduce((s, q, i) => ac[i] = s + (q ? 1 : 0), 0);
  const pausas = []; for (let i = 0, ini = -1; i < n; i++) { if (!voz[i]) { if (ini < 0) ini = i; } else { if (ini > 0 && i - ini >= 18) pausas.push({ m: (ini + i) >> 1, l: i - ini }); ini = -1; } }
  const N = textos.length, tot = textos.reduce((s, q) => s + q.length, 0);
  if (pausas.length < N - 1) return null;
  // Compara la duracion de cada frase con la que le toca por su texto, y prefiere pausas largas
  const P = [{ v: 0, b: 0 }, ...pausas.map(p => ({ m: p.m, v: ac[p.m], b: Math.min(p.l, 100) / 100 })), { v: ac[n - 1], b: 0 }], M = [P.map((_, q) => [q ? Infinity : 0, -1])];
  for (let k = 1; k <= N; k++) { const meta = textos[k - 1].length / tot * ac[n - 1]; M[k] = P.map((p, q) => { let mejor = [Infinity, -1]; for (let a = 0; a < q; a++) { const c = M[k - 1][a][0] + 3 * Math.abs(Math.log(Math.max(1, p.v - P[a].v) / meta)) - p.b; if (c < mejor[0]) mejor = [c, a]; } return mejor; }); }
  const cortes = []; for (let k = N, q = M[N][P.length - 1][1]; k > 1; k--) { cortes.unshift(P[q].m * v); q = M[k - 1][q][1]; }
  const lim = [0, ...cortes, x.length], partes = textos.map((_, k) => x.slice(lim[k], lim[k + 1]));
  const ritmo = partes.map((q, k) => { let a = 0; for (let i = Math.floor(lim[k] / v); i < Math.min(n, Math.floor(lim[k + 1] / v)); i++) a += voz[i] ? 1 : 0; return textos[k].length / (a / 100); });
  console.log('  letras por segundo en cada frase: ' + ritmo.map(q => q.toFixed(0)).join(' '));
  return partes;
}
async function vocesEnGrupo() {
  const grupos = new Map();
  for (const e of guion.escenas) if (!fs.existsSync(archivoVoz(e))) { const k = JSON.stringify(vozDe(e)); grupos.set(k, [...(grupos.get(k) || []), e]); }
  for (const es of grupos.values()) {
    if (es.length < 2) continue;
    const v = vozDe(es[0]), todo = { texto: es.map(e => e.texto).join('\n\n'), voz: { ...v, estilo: v.estilo + ', leave a clear one second pause between paragraphs' } };
    console.log('Pidiendo ' + es.length + ' frases de ' + v.nombre + ' en una sola peticion');
    await voz(todo);
    const partes = cortar(decodificar(archivoVoz(todo)), es.map(e => e.texto));
    if (!partes) fallo('No pude separar las frases de ' + v.nombre);
    partes.forEach((p, i) => guardarWav(archivoVoz(es[i]), p));
  }
}
async function voz(e) {
  const v = vozDe(e);
  const archivo = path.join(CACHE, 'voz_' + hash([v, e.texto]) + '.wav');
  if (!fs.existsSync(archivo)) {
    const key = llave();
    if (!key) fallo('Falta la llave. Abre .env y pegala despues de GEMINI_API_KEY=  (o prueba con --sin-voz)');
    for (let intento = 1; ; intento++) {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: v.modelo,
          input: [{ type: 'user_input', content: [{ type: 'text', text: e.texto, annotations: [{ type: 'speech_metadata', style: v.estilo }] }] }],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice: v.nombre }] }
        })
      });
      if (r.ok) {
        const j = await r.json();
        const a = (j.steps || []).flatMap(s => s.content || []).filter(c => c.type === 'audio').pop();
        if (!a) fallo('Google respondio sin audio en: ' + e.texto);
        fs.writeFileSync(archivo, Buffer.from(a.data, 'base64'));
        break;
      }
      const t = (await r.text()).slice(0, 400);
      if ((r.status === 429 || r.status >= 500) && intento < 4) {
        console.log('  Google pide esperar (' + r.status + '), reintento en ' + 20 * intento + ' s');
        await new Promise(ok => setTimeout(ok, 20000 * intento));
      } else fallo('Google ' + r.status + ': ' + t + '\nLas voces ya creadas quedaron guardadas; al repetir sigue donde se quedo.');
    }
  }
  const corte = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04';
  return decodificar(archivo, corte + ',areverse,' + corte + ',areverse,atempo=' + (guion.velocidad ?? 1) + ',loudnorm=I=-16:TP=-2');
}

// ---------- Efectos: usa audio/sfx/<nombre>.mp3|wav si existe; si no, los sintetiza ----------
const tono = (seg, f) => Float32Array.from({ length: Math.round(seg * SR) }, (_, i) => f(i / SR));
const golpe = t => t < 0 ? 0 : Math.sin(2 * Math.PI * (45 * t + 2.2 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 14);
const SINT = {
  ding: () => tono(1.6, t => 0.35 * Math.exp(-t * 3) * (Math.sin(6.2832 * 1318 * t) + 0.4 * Math.sin(6.2832 * 2637 * t))),
  golpe: () => tono(0.6, t => 0.9 * golpe(t)),
  pasos: () => tono(3, t => { let s = 0, p = 0, d = 0.42; for (let k = 0; k < 13; k++) { s += golpe(t - p) * (0.2 + k * 0.06); p += d; d = Math.max(0.15, d * 0.88); } return s; }),
  subida: () => tono(2.2, t => 0.3 * (t / 2.2) ** 2 * Math.sin(6.2832 * (120 * t + 90 * t * t)) + 0.12 * (t / 2.2) ** 3 * (Math.random() * 2 - 1)),
  puertas: () => tono(1.3, t => 0.3 * Math.sin(Math.PI * Math.min(1, t / 1.3)) * (Math.random() * 2 - 1) * 0.3 + 0.8 * golpe(t - 1.0)),
  clics: () => tono(1.4, t => { const u = t % 0.17; return 0.5 * Math.exp(-u * 160) * Math.sin(6.2832 * 1900 * u); }),
  latido: () => tono(2.4, t => { const u = t % 0.8; return 0.8 * golpe(u) + 0.6 * golpe(u - 0.22); }),
  campana: () => tono(4, t => 0.3 * [[1, 1, 1], [2.01, .6, 1.5], [2.76, .5, 2.2], [5.4, .25, 4]].reduce((s, [r, g, d]) => s + g * Math.sin(6.2832 * 196 * r * t) * Math.exp(-t * d), 0)),
  grillos: () => tono(4, t => 0.12 * Math.sin(6.2832 * 4300 * t) * Math.max(0, Math.sin(6.2832 * 28 * t)) * (t % 0.8 < 0.4 ? 1 : 0) * Math.min(1, (4 - t) * 2)),
  viento: () => { let y = 0; return tono(4, t => { y += ((Math.random() * 2 - 1) - y) * (0.02 + 0.015 * Math.sin(t * 2)); return 2.2 * y * Math.sin(Math.PI * t / 4); }); },
  apagon: () => { let f = 0; return tono(1.3, t => { f += (320 * Math.exp(-t * 2.6) + 30) / SR; return 0.4 * Math.sin(6.2832 * f) * (1 - t / 1.3) + 0.7 * golpe(t); }); },
  pop: () => tono(0.2, t => 0.6 * Math.sin(6.2832 * (380 * t + 1500 * t * t)) * Math.exp(-t * 22)),
  gota: () => tono(0.7, t => 0.45 * Math.sin(6.2832 * (500 * t + 900 * t * t)) * Math.exp(-t * 14) + 0.25 * (Math.random() * 2 - 1) * Math.exp(-t * 9)),
  error: () => tono(0.55, t => 0.22 * Math.sign(Math.sin(6.2832 * (t < 0.2 ? 196 : 147) * t)) * (t < 0.17 || t > 0.22 ? 1 : 0) * Math.min(1, (0.55 - t) * 12)),
  alarma: () => tono(2.6, t => 0.3 * Math.sin(6.2832 * 720 * t - 60 * Math.cos(6.2832 * 1.7 * t) / 1.7) * Math.min(1, (2.6 - t) * 5)),
  silbido: () => { let y = 0; return tono(0.55, t => { y += ((Math.random() * 2 - 1) - y) * (0.05 + 0.5 * t); return 1.1 * y * Math.sin(Math.PI * t / 0.55) ** 2; }); },
  lluvia: () => { let y = 0; return tono(5, t => { y += ((Math.random() * 2 - 1) - y) * 0.35; return 0.35 * y * Math.min(1, t * 4, (5 - t) * 2); }); },
  susto: () => tono(1.5, t => 0.13 * Math.min(1, t * 60) * Math.exp(-t * 2) * [311, 330, 349, 622, 660, 933].reduce((s, h) => s + Math.sin(6.2832 * h * t + 3 * Math.sin(t * 40)), 0) + 0.6 * golpe(t))
};
function sfx(n) {
  for (const x of ['.wav', '.mp3']) { const f = path.join(RAIZ, 'audio', 'sfx', n + x); if (fs.existsSync(f)) return decodificar(f); }
  if (!SINT[n]) fallo('No existe el efecto "' + n + '". Hay: ' + Object.keys(SINT).join(', '));
  return SINT[n]();
}

// ---------- Imagenes: assets/<imagen>.mp4|png|jpg gana; si no, el dibujo de dibujos.js ----------
let dibujos = {};
if (fs.existsSync(path.join(DIR, 'dibujos.js'))) dibujos = require(path.join(DIR, 'dibujos.js'));
function buscarEdge() {
  for (const b of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles])
    for (const s of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'])
      if (b && fs.existsSync(path.join(b, s))) return path.join(b, s);
  fallo('Hace falta Edge o Chrome para convertir los dibujos.');
}
function imagen(n) {
  for (const x of ['.mp4', '.mov', '.png', '.jpg', '.jpeg']) { const f = path.join(DIR, 'assets', n + x); if (fs.existsSync(f)) return f; }
  if (!dibujos[n]) fallo('Falta la imagen assets/' + n + '.png');
  const svg = dibujos[n](), base = path.join(CACHE, 'img_' + n + '_' + hash(svg)), png = base + '.png';
  if (!fs.existsSync(png)) {
    fs.writeFileSync(base + '.html', '<!doctype html><meta charset="utf-8"><style>*{margin:0}body{background:#000}svg{display:block}</style>' + svg);
    const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'montar-'));
    spawnSync(buscarEdge(), ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--force-device-scale-factor=2',
      '--window-size=1080,2100', '--user-data-dir=' + perfil, '--screenshot=' + png, 'file:///' + encodeURI((base + '.html').replace(/\\/g, '/'))], { timeout: 60000 });
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {}
    if (!fs.existsSync(png)) fallo('No se pudo dibujar ' + n);
  }
  return png;
}
async function clip(e, cuadros) {
  const src = imagen(e.imagen), esVideo = /\.(mp4|mov)$/i.test(src), esDibujo = src.startsWith(CACHE);
  const out = path.join(CACHE, 'clip_' + hash([src, fs.statSync(src).mtimeMs, e.mov, e.parpadeo, cuadros, FPS, 2]) + '.mp4');
  if (fs.existsSync(out)) return out;
  const tmp = out.replace('.mp4', '.tmp.mp4'), N = cuadros, cx = 'iw/2-iw/zoom/2', cy = 'ih/2-ih/zoom/2';
  const M = {
    acercar: [`1+0.16*on/${N}`, cx, cy], rapido: [`1+0.6*pow(on/${N},2)`, cx, 'ih*0.44-ih*0.44/zoom'],
    alejar: [`1.18-0.16*on/${N}`, cx, cy], subir: ['1.15', cx, `(ih-ih/zoom)*(1-on/${N})`],
    temblor: [`1.1+0.12*on/${N}`, `${cx}+sin(on*${51 / FPS})*26`, `${cy}+cos(on*${69 / FPS})*22`]
  }[e.mov || 'acercar'];
  if (!M) fallo('Movimiento desconocido: ' + e.mov);
  const vf = [];
  if (esVideo) vf.push('scale=1080:1920:force_original_aspect_ratio=increase', 'crop=1080:1920', 'fps=' + FPS);
  else vf.push(esDibujo ? 'crop=2160:3840:0:0' : 'scale=2160:3840:force_original_aspect_ratio=increase,crop=2160:3840',
    `zoompan=z='${M[0]}':x='${M[1]}':y='${M[2]}':d=${N}:s=1080x1920:fps=${FPS}`);
  if (e.parpadeo) vf.push("eq=brightness='-0.16*gt(sin(t*23)*sin(t*7.3),0.45)':eval=frame");
  vf.push('vignette=PI/4.5', 'noise=alls=2:allf=t', 'setsar=1', 'format=yuv420p');
  await ffAsync([...(esVideo ? ['-stream_loop', '-1'] : []), '-i', src, '-vf', vf.join(','), '-frames:v', String(N), '-an',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-r', String(FPS), tmp]);
  fs.renameSync(tmp, out);
  return out;
}

// ---------- Subtitulos palabra por palabra, calculados con la duracion real de cada voz ----------
const hora = s => { const c = Math.round(s * 100); return `${Math.floor(c / 360000)}:${String(Math.floor(c / 6000) % 60).padStart(2, '0')}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
function subtitulos(escenas) {
  let s = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 0\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: S,${guion.estilo === 'animado' ? 'Segoe UI Black,92' : 'Arial Black,80'},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,8,3,5,70,70,0,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
  for (const e of escenas) {
    const ps = e.texto.split(/\s+/).filter(Boolean);
    const peso = ps.map(p => p.length + 1);
    peso[peso.length - 1] = ps[ps.length - 1].length + 1;
    const total = peso.reduce((a, b) => a + b, 0);
    // Reparte las palabras solo sobre el tiempo con voz, para que las pausas no desfasen el texto
    const v = SR / 100, nv = Math.floor(e.audio.length / v), niv = Array.from({ length: nv }, (_, i) => { let s = 0; for (let j = i * v; j < (i + 1) * v; j++) s += Math.abs(e.audio[j]); return s / v; });
    const pico = niv.reduce((a, b) => Math.max(a, b), 0), acum = []; niv.reduce((s, x, i) => acum[i] = s + (x > pico * 0.06 ? 1 : 0), 0);
    const activo = acum[nv - 1] || 0, cuando = q => activo ? (acum.findIndex(x => x >= q * activo) + 1) / 100 : q * e.durVoz;
    let ac = 0; const w = ps.map((p, i) => { const a = i ? cuando(ac / total) : 0; ac += peso[i]; return { p: p.replace(/[{}\\]/g, ''), a: e.inicio + a, b: e.inicio + (i === ps.length - 1 ? e.durVoz : cuando(ac / total)) }; });
    const grupos = []; let g = [];
    for (const x of w) {
      if (g.length && (g.length >= (ANIMADO ? 2 : 3) || g.map(y => y.p).join(' ').length + x.p.length > 16)) { grupos.push(g); g = []; }
      g.push(x);
      if (/[.?!:,]$/.test(x.p)) { grupos.push(g); g = []; }
    }
    if (g.length) grupos.push(g);
    for (const gr of grupos) gr.forEach((x, k) => {
      const txt = gr.map((y, m) => { const v = y.p.replace(/[.,:;]+$/, ''), u = ANIMADO ? v.toLowerCase() : v.toUpperCase(); return m === k && !ANIMADO ? `{\\c&H00E5FF&}${u}{\\c&HFFFFFF&}` : u; }).join(' ');
      s += `Dialogue: 0,${hora(x.a)},${hora(x.b)},S,,0,0,0,,{\\pos(540,${guion.subY || (ANIMADO ? 1450 : 1370)})${k === 0 ? '\\fscx82\\fscy82\\t(0,90,\\fscx100\\fscy100)' : ''}}${txt}\n`;
    });
  }
  fs.writeFileSync(path.join(CACHE, 'sub.ass'), s);
}

// ---------- Estilo animado: personajes que hablan (motor/dibujo.js + videos/<nombre>/escenas.js) ----------
const ANIMADO = guion.estilo === 'animado';
async function animar(esc, soloFotos) {
  const codigo = fs.readFileSync(path.join(RAIZ, 'motor', (guion.motor || 'dibujo') + '.js'), 'utf8') + '\n' + [...(guion.incluye || []).map(v => path.join(RAIZ, 'videos', v)), DIR].map(d => fs.readFileSync(path.join(d, 'escenas.js'), 'utf8')).join('\n');
  const fecha = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const datos = esc.map((e, i) => {
    const w = SR / FPS, rms = Array.from({ length: e.cuadros }, (_, k) => { let s = 0; const a = Math.floor(k * w), z = Math.min(e.audio.length, a + w); for (let j = a; j < z; j++) s += e.audio[j] ** 2; return Math.sqrt(s / w); });
    const max = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.93)] || 1;
    const boca = rms.map((v, k) => +Math.min(1, ((rms[k - 1] ?? v) + 2 * v + (rms[k + 1] ?? v)) / 4 / max).toFixed(2));
    const a = k => ({ t: k / FPS, dur: e.dur, b: boca[k], fecha, titulo: e.rotulo || guion.rotulo, primera: i === 0 });
    return { e, a, out: path.join(CACHE, 'anim_' + hash([codigo, e.imagen, boca, FPS, fecha, e.rotulo || guion.rotulo, i === 0]) + '.mp4') };
  });
  const faltan = soloFotos ? datos : datos.filter(d => !fs.existsSync(d.out));
  if (faltan.length) {
    const abrir = require('./motor/navegador.js');
    {
      if (soloFotos) {
        const nav = await abrir(buscarEdge(), codigo), foto = await nav.pagina(); fs.mkdirSync(path.join(CACHE, 'fotos'), { recursive: true });
        for (const [i, d] of datos.entries()) fs.writeFileSync(path.join(CACHE, 'fotos', String(i + 1).padStart(2, '0') + '.jpg'), await foto(d.e.imagen, d.a(Math.floor(d.e.cuadros * 0.78))));
        await nav.cerrar();
      } else {
        const cola = [...faltan].sort((a, b) => b.e.cuadros - a.e.cuadros);
        await Promise.all(Array.from({ length: Math.max(1, Math.min(4, Math.floor(os.cpus().length / 3))) }, async () => {
          let nav = await abrir(buscarEdge(), codigo), pag = await nav.pagina();
          const foto = async (n, a) => { for (let i = 0; ; i++) try { return await pag(n, a); } catch (x) { if (i > 1) throw x; console.log('  reintento en ' + n + ': ' + x.message); await nav.cerrar(); nav = await abrir(buscarEdge(), codigo); pag = await nav.pagina(); } };
          for (let d; (d = cola.shift());) {
            const tmp = d.out.replace('.mp4', '.tmp.mp4');
            const h = spawn(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-r', String(FPS), tmp], { stdio: ['pipe', 'ignore', 'inherit'] });
            const fin = new Promise((ok, mal) => h.on('close', c => c === 0 ? ok() : mal(new Error('FFmpeg fallo en ' + d.e.imagen))));
            for (let k = 0; k < d.e.cuadros; k++) { const j = await foto(d.e.imagen, d.a(k)); if (!h.stdin.write(j)) await new Promise(r => h.stdin.once('drain', r)); }
            h.stdin.end(); await fin; fs.renameSync(tmp, d.out); console.log('  animada: ' + d.e.imagen);
          }
          await nav.cerrar();
        }));
      }
    }
  }
  return datos.map(d => d.out);
}

// ---------- Montaje ----------
(async () => {
  let cuadro = 0; const esc = [];
  if (guion.agrupar && !sinVoz) await vocesEnGrupo();
  for (const [i, e] of guion.escenas.entries()) {
    console.log(`[${i + 1}/${guion.escenas.length}] ${e.imagen}`);
    const audio = sinVoz ? new Float32Array(Math.round(e.texto.length / 15.5 * SR)) : await voz(e);
    const durVoz = audio.length / SR, cuadros = Math.ceil((durVoz + (e.pausa ?? 0.25)) * FPS);
    esc.push({ ...e, audio, durVoz, cuadros, inicio: cuadro / FPS, dur: cuadros / FPS });
    cuadro += cuadros;
  }
  if (args.includes('--fotos')) { await animar(esc, true); return console.log('Fotos en ' + path.join(CACHE, 'fotos')); }
  const total = cuadro / FPS, n = Math.ceil(total * SR), mezcla = new Float32Array(n);
  const sumar = (b, t, g) => { const o = Math.round(t * SR); for (let i = 0; i < b.length; i++) if (o + i >= 0 && o + i < n) mezcla[o + i] += b[i] * g; };

  const rutaMusica = path.join(RAIZ, 'audio', 'musica.mp3');
  const musica = fs.existsSync(rutaMusica) ? decodificar(rutaMusica) : null;
  let ganancia = 1, k = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    while (k < esc.length - 1 && t >= esc[k + 1].inicio) k++;
    ganancia += ((esc[k].silencio ? 0 : 1) - ganancia) * 0.0002;
    const m = guion.musica ? 0 : musica && musica.length ? musica[i % musica.length] * (guion.volumenMusica ?? 0.15)
      : 0.05 * (Math.sin(6.2832 * 55 * t) + Math.sin(6.2832 * 55.7 * t) + 0.6 * Math.sin(6.2832 * 110.4 * t) * Math.sin(t * 0.7) + 0.35 * Math.sin(6.2832 * 233 * t) * Math.max(0, Math.sin(t * 0.45)));
    mezcla[i] = m * ganancia * Math.min(1, (total - t) / 0.8);
  }
  if (guion.musica === 'curiosa') { // base juguetona original: bajo, pizzicato y platillo suave
    const nota = (f, d, seg) => tono(seg, t => Math.exp(-t * d) * (Math.sin(6.2832 * f * t) + 0.4 * Math.sin(12.566 * f * t) * Math.exp(-t * 9)) * Math.min(1, t * 300)), hz = m => 440 * 2 ** ((m - 69) / 12);
    const ac = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], mel = [76, 0, 72, 74, 0, 76, 0, 69, 77, 0, 76, 74, 0, 72, 0, 0], plat = tono(0.05, t => (Math.random() * 2 - 1) * Math.exp(-t * 90)), bombo = SINT.golpe();
    for (let i = 0, t = 0; t < total - 0.8; i++, t = i * 0.25) { if (esc.findLast(e => e.inicio <= t).silencio) continue; const a = ac[Math.floor(i / 8) % 4], v = 0.055;
      if (i % 4 === 0) { sumar(nota(hz(a[0]), 5, 0.7), t, v * 2.4); sumar(bombo, t, 0.13); } if (i % 4 === 3) sumar(nota(hz(a[0] + 12), 8, 0.4), t, v); if (i % 2) for (const n of a.slice(1)) sumar(nota(hz(n + 12), 13, 0.3), t, v * 0.55); if (mel[i % 16] && Math.floor(i / 16) % 2) sumar(nota(hz(mel[i % 16]), 7, 0.5), t, v * 0.8); sumar(plat, t, i % 2 ? 0.05 : 0.025); }
  }
  if (guion.cajita) { // melodia original de cajita de musica, se calla en las escenas con silencio
    const nota = f => tono(1.4, t => Math.exp(-t * 4) * (Math.sin(6.2832 * f * t) + 0.35 * Math.sin(6.2832 * f * 3.01 * t) * Math.exp(-t * 8)));
    const mel = [880, 659, 1047, 988, 880, 659, 698, 659, 587, 880, 831, 659, 523, 659, 494, 0].map(f => f ? nota(f) : null);
    for (let t = 0.4, i = 0; t < total - 1; t += 0.52, i++) { const e = esc.findLast(e => e.inicio <= t); if (mel[i % 16] && !e.silencio) sumar(mel[i % 16], t, 0.055); }
  }
  for (const e of esc) {
    sumar(e.audio, e.inicio, 1);
    for (const s of e.sfx || []) sumar(sfx(s.n), e.inicio + (s.t < 0 ? e.dur + s.t : s.t || 0), s.vol ?? 0.6);
  }
  fs.writeFileSync(path.join(CACHE, 'mezcla.f32'), Buffer.from(mezcla.buffer));

  console.log('Creando clips...');
  const clips = ANIMADO ? await animar(esc) : []; let sig = ANIMADO ? esc.length : 0;
  const obrero = async () => { while (sig < esc.length) { const i = sig++; clips[i] = await clip(esc[i], esc[i].cuadros); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, Math.floor(os.cpus().length / 3))) }, obrero));
  fs.writeFileSync(path.join(CACHE, 'lista.txt'), clips.map(c => `file '${path.basename(c)}'`).join('\n'));
  subtitulos(esc);
  fs.writeFileSync(path.join(CACHE, 'tiempos.json'), JSON.stringify(esc.map(({ imagen, texto, inicio, dur }) => ({ imagen, inicio: +inicio.toFixed(2), dur: +dur.toFixed(2), texto })), null, 1));

  console.log('Exportando...');
  const salida = path.join(RAIZ, 'salida', (guion.salida || nombre) + (sinVoz ? '_prueba' : '') + '.mp4');
  ff(['-f', 'concat', '-safe', '0', '-i', 'cache/lista.txt', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', 'cache/mezcla.f32',
    '-vf', 'ass=cache/sub.ass', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000', '-ac', '2',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-maxrate', '10M', '-bufsize', '20M', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', total.toFixed(3), salida]);
  console.log(`\nLISTO: ${salida}  (${total.toFixed(1)} s)`);
  if (total < 45 || total > 60) console.log('AVISO: dura fuera de 45-60 s. Ajusta "pausa" o el texto en guion.json.');
})();
