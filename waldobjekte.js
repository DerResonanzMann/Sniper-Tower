import * as T from './lib/three.module.js';

// Ein gemeinsames Netz je Objektart. Die Schnittfläche des Holzes belegt
// rechts ein Drittel des Atlas, die Wurzeln gehen direkt in die Borke über.
export function waldNetz(holz) {
  const n = holz ? 20 : 16, xyz = [], uv = [], index = [];
  const profil = holz
    ? [[0,.89,0],[.21,.68,.19],[.52,.51,.48],[1.04,.47,.9],[1.1,.44,1],[1.1,.44,1],[1.08,.38,1],[1.06,0,1]]
    : [[0,.74,0],[.24,.98,.15],[.62,1,.34],[1.05,.86,.54],[1.22,.7,.67],[1.36,.41,.83],[1.39,.18,.94],[1.4,0,1]];
  for (let j=0; j<profil.length; j++) {
    const [h,r,v] = profil[j], deckel = holz && j>=5;
    for (let i=0; i<=n; i++) {
      const u=i/n, a=u*2*Math.PI, c=Math.cos(a), s=Math.sin(a);
      let x,y,z;
      if (holz) {
        const wurzel=Math.pow(.5+.5*Math.cos(a*6+.8*Math.sin(3*a)),2);
        const b=r*(.89+.08*Math.sin(3*a)+.06*Math.cos(9*a)+(.54*wurzel-.19)*Math.max(0,1-h*1.6));
        x=b*c+.05*h; z=b*s; y=h+r*h*(.08*c+.04*Math.sin(7*a));
      } else {
        const b=r*(1+.085*Math.cos(3*a+.6*h)+.047*Math.sin(7*a+2*h));
        const e=t=>Math.sign(t)*Math.pow(Math.abs(t),.79);
        x=b*e(c)+.12*h; z=.88*b*e(s);
        y=h+h*r*(.12*c-.08*s+.049*Math.cos(5*a+h*3));
      }
      xyz.push(x,y,z);
      if (deckel) uv.push((2.5+1.03*r*c)/3,.5+1.03*r*s);
      else uv.push(holz ? .004+.658*u : u,.994-v*.988);
      if (i===n || j===0 || (holz && j===5)) continue;
      const k=j*(n+1)+i, p=k-n-1;
      index.push(p,k,p+1);
      if (r) index.push(k,k+1,p+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index); g.computeVertexNormals();
  const normal=g.attributes.normal, v=new T.Vector3(), w=new T.Vector3();
  for(let i=0;i<normal.count-n-1;i+=n+1) {
    v.fromBufferAttribute(normal,i).add(w.fromBufferAttribute(normal,i+n)).normalize();
    normal.setXYZ(i,v.x,v.y,v.z); normal.setXYZ(i+n,v.x,v.y,v.z);
  }
  for(let i=normal.count-n-1;i<normal.count;i++) normal.setXYZ(i,0,1,0);
  g.computeBoundingBox();
  const {min,max}=g.boundingBox, f=2/Math.max(max.x-min.x,max.z-min.z);
  g.translate(-(min.x+max.x)/2,0,-(min.z+max.z)/2);
  g.scale(f,1,f);
  g.computeBoundingSphere();
  return g;
}
