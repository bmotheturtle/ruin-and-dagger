/* Talking to the server: a few HTTP calls for accounts, one WebSocket for play. */
export const VERSION = document.querySelector('meta[name=version]')?.content || '';
if (location.search) history.replaceState(null, '', '/');
/* load the newest game, past any copy this device kept. Throws when the server can't be reached, so nobody ends up on an error page */
export async function fresh() {
  let r; try { r = await fetch('/', { cache: 'reload' }) } catch {} if (!r?.ok) throw new Error('Can’t reach the server. Check your connection.');
  location.replace('/?r=' + Date.now().toString(36));
}
export async function api(path, body) {
  let r; try { r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) }
  catch { throw new Error('Can’t reach the server. Check your connection.') }
  const o = await r.json().catch(() => ({})); if (!r.ok) throw new Error(o.error || 'Something went wrong.');
  if (o.v && o.v !== VERSION && api.old) { api.old(); return new Promise(() => {}) } // this page is from before an update
  return o;
}
export class Net {
  constructor(on) { this.on = on }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)) }
  close() { const w = this.ws; this.ws = null; clearTimeout(this.timer); w?.close() }
  open() {
    this.close();
    const ws = this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?v=' + VERSION);
    ws.onmessage = e => { if (this.ws !== ws) return; this.wait = 500; const m = JSON.parse(e.data); this.on[m.t]?.(m) };
    ws.onclose = e => {
      if (this.ws !== ws) return; this.ws = null;
      if (e.code === 4001) return this.on.moved(); if (e.code === 4010) return this.on.updated(); if (e.code === 4003) return this.on.out();
      this.on.lost(); this.retry();
    };
  }
  retry() {
    this.wait = Math.min(8000, (this.wait || 500) * 1.7);
    this.timer = setTimeout(async () => {
      try { if (!(await api('me')).user) return this.on.out(); this.open() } catch { this.retry() }
    }, this.wait);
  }
}
