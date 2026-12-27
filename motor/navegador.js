// Abre Edge sin ventana y le saca fotos cuadro por cuadro (protocolo DevTools, sin dependencias).
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
module.exports = async function abrir(exe, codigo) {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-'));
  const proc = spawn(exe, ['--headless=new', '--hide-scrollbars', '--no-first-run', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--remote-debugging-port=0', '--user-data-dir=' + perfil, 'about:blank'], { stdio: 'ignore' });
  const f = path.join(perfil, 'DevToolsActivePort'); let datos = '';
  for (let i = 0; i < 150 && datos.split('\n').length < 2; i++) { await new Promise(r => setTimeout(r, 100)); try { datos = fs.readFileSync(f, 'utf8'); } catch {} }
  if (!datos) { proc.kill(); throw new Error('Edge no arranco'); }
  const [puerto, ruta] = datos.trim().split('\n').map(s => s.trim());
  const ws = new WebSocket(`ws://127.0.0.1:${puerto}${ruta}`), espera = new Map(); let id = 0;
  await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = () => mal(new Error('No pude conectar con Edge')); });
  ws.onmessage = m => { const j = JSON.parse(m.data), e = espera.get(j.id); if (e) { espera.delete(j.id); j.error ? e[1](new Error(j.error.message)) : e[0](j.result); } };
  ws.onclose = () => { for (const e of espera.values()) e[1](new Error('Edge se cerro')); espera.clear(); };
  const cmd = (method, params = {}, sessionId) => new Promise((ok, mal) => { const n = ++id, reloj = setTimeout(() => { espera.delete(n); mal(new Error('Edge no respondio: ' + method)); }, 20000);
    espera.set(n, [v => { clearTimeout(reloj); ok(v); }, x => { clearTimeout(reloj); mal(x); }]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  return {
    async pagina() {
      const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' });
      const { sessionId: s } = await cmd('Target.attachToTarget', { targetId, flatten: true });
      await cmd('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false }, s);
      const correr = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
      await correr(codigo + '\n;0');
      return async (nombre, a) => Buffer.from(await correr(`cuadro(${JSON.stringify(nombre)},${JSON.stringify(a)})`), 'base64');
    },
    async cerrar() { try { await cmd('Browser.close'); } catch {} await new Promise(r => setTimeout(r, 500)); try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} }
  };
};
