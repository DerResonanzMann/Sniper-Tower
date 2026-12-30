import {baueWelt,Partie,rng,K,zone} from '../logik.js';
const t0=Date.now(), w=baueWelt(7);
console.log('welt', w.baeume.length, w.nSpiel, w.buesche.length, w.felsen.length);
for(const anz of [2,4,6,8]){
 const s={sniper:0,schleicher:0,grund:{},runden:0,fehler:0,schuss:0,treffer:0,auf:0,laerm:0,gebiet:0,pktS:0,pktL:0};
 const N=40;
 for(let g=0;g<N;g++){
  const R=rng(g*31+anz);
  const P=new Partie(w,(id,m)=>{if(m.t==='schuss'){s.schuss++;if(m.treffer)s.treffer++} if(m.t==='aufgeklaert')s.auf++; if(m.t==='laerm')s.laerm++; if(m.t==='gebiet')s.gebiet++},R);
  for(let i=0;i<anz;i++)P.beitritt('b'+i,'Bot'+i,true);
  P.start(); let n=0;
  while(P.phase!=='ende'&&n++<100000){P.tick(.05); for(const p of P.lebende()){const r=Math.hypot(p.x,p.z); if(r>K.R||r<K.INNEN-.01||isNaN(r))s.fehler++}}
  if(P.phase!=='ende'){console.log('HÄNGT');continue}
  s[P.ende.sieger]++; s.grund[P.ende.grund]=(s.grund[P.ende.grund]||0)+1; s.runden+=P.runde;
  for(const p of P.sp.values()){if(p.id===P.sniper)s.pktS+=p.punkte;else s.pktL+=p.punkte/(anz-1)}
  JSON.stringify(P.bild('b0'));
 }
 for(const k of ['runden','schuss','treffer','auf','laerm','gebiet','pktS','pktL'])s[k]=+(s[k]/N).toFixed(1);
 console.log(anz,'Spieler:',JSON.stringify(s));
}
console.log('zeit',Date.now()-t0,'ms');
