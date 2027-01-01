// Sniper Tower – komprimierte Texturen fürs Handy (KTX2). Sie bleiben im Grafikspeicher komprimiert: ein Viertel des Platzes bei gleicher Auflösung.
// Kann ein Gerät sie nicht (kein Worker, kein WebAssembly, kein passendes Format), meldet ktxWarten() null, und das Spiel nimmt die kleinen WebP-Stufen „_g“.
import { aktuell } from './qualitaet.js?v=0.57.0';
import { SRGBColorSpace, RepeatWrapping } from './lib/three.module.js';
let fertig, lader = null, gestartet = false; const warten = new Promise(ok => { fertig = ok; });
export const HANDY = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
export const ktxWarten = () => HANDY ? warten : Promise.resolve(null);
export const ktxDa = () => !!lader;
const pfad = p => new URL(p, import.meta.url).href, hol = (l, u) => new Promise((ok, nein) => l.load(u, ok, undefined, nein));
export async function ktxStart(renderer) { if (!HANDY || gestartet) return; gestartet = true;
  try { if (typeof Worker !== 'function' || typeof WebAssembly !== 'object') throw new Error('kein Worker');
    const { KTX2Loader } = await import('./lib/KTX2Loader.js'), l = new KTX2Loader().setTranscoderPath(pfad('./lib/basis/')).setWorkerLimit(2).detectSupport(renderer), c = l.workerConfig || {};
    if (!(c.astcSupported || c.etc2Supported || c.etc1Supported || c.dxtSupported || c.bptcSupported)) throw new Error('kein Format');
    /* Probe: erst wenn wirklich eine Textur ankommt, gilt der Weg als sicher */
    const t = await Promise.race([hol(l, pfad('./tex/probe.ktx2')), new Promise((_, nein) => setTimeout(() => nein(new Error('Zeit')), 9000))]); if (!t || !t.isCompressedTexture) throw new Error('nicht komprimiert'); t.dispose(); lader = l;
  } catch (e) { console.warn('Komprimierte Texturen nicht verfügbar, nehme die kleinen', e && e.message); }
  fertig(lader); }
/* Dateiendung für Handy-Modelle: _k1 (1K), _k2 (2K), sonst die kleine Stufe */
export const handyEnde = () => { const t = aktuell(true).tex; return t === '0' || !lader ? '_g' : t === '2' ? '_k2' : '_k1'; };
export const k1Ende = () => handyEnde() === '_g' ? '_g' : '_k1'; /* Gebäude und Technik gibt es nur in einer komprimierten Stufe */
export async function ktxBild(name, wdh) { const t = await hol(lader, pfad(name)); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; if (wdh) t.repeat.set(wdh[0], wdh[1]); return t; }
/* Bild komprimiert laden, wenn das Gerät es kann, sonst mit der übergebenen Ersatzfunktion (auch bei Ladefehlern) */
export const ktxOder = (name, ersatz, wdh) => lader && aktuell(true).tex !== '0' ? ktxBild(name, wdh).catch(e => { console.warn('Textur komprimiert nicht geladen', name, e); return ersatz(); }) : ersatz();
/* GLTFLoader, der KTX2 lesen kann, sobald es bereit ist */
export function ktxFuer(gl) { if (lader) gl.setKTX2Loader(lader); return gl; }
