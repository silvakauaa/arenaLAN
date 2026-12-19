// Bancada do movimento: roda os soldados fora do navegador (sem desenhar) e mede cada quadro.
// node testes/bancada.mjs mostra a tabela; movimento.test.js cobra os limites.
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const R=path.resolve(import.meta.dirname,'..'),TRE=pathToFileURL(R+'/node_modules/three/').href;
const u=s=>'data:text/javascript,'+encodeURIComponent(s),T3=TRE+'build/three.module.js';
const stub={'world.js':u(`import * as THREE from '${T3}';export const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,1.7,.1,500);camera.position.set(0,2,9);camera.updateMatrixWorld(true);camera.updateProjectionMatrix();`),
'skins.js':u(`const m=()=>({userData:{u:{clarao:{value:0},aroForca:{value:0}}},dispose(){}});export const matPintado=m,matContorno=m,matAura=m,TEMPO={value:0};`),
'efeitos.js':u('export const efeitoSoldado=()=>{};'),
'armas3d.js':u(`import * as THREE from '${T3}';export function montaArma(id){const g=new THREE.Group();g.userData.pistola=id==='pistola'||id==='faca';if(id==='faca'){g.userData.faca=1;g.userData.posa=()=>{}};for(const [k,p] of Object.entries({fore:[0,.026,-.285],muzzle:[0,.05,-.6],sight:[0,.15,0],mag:[0,-.03,-.104]})){const o=new THREE.Object3D();o.position.set(...p);g.add(o);g.userData[k]=o}return g}export const uneArma=g=>g;`)};
registerHooks({resolve(s,c,n){const b=s.split('/').pop();if(stub[b])return{url:stub[b],shortCircuit:true};if(s==='three')return{url:T3,shortCircuit:true};if(s.startsWith('three/addons/'))return{url:TRE+'examples/jsm/'+s.slice(13),shortCircuit:true};return n(s,c)}});
globalThis.self=globalThis;globalThis.location={search:'',host:'x',protocol:'http:',href:'http://x/'};globalThis.addEventListener=()=>{};globalThis.localStorage={getItem(){return null},setItem(){}};const g2=new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true});globalThis.document={createElement:()=>({getContext:()=>g2}),getElementById:()=>null};
const THREE=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const J=f=>import(pathToFileURL(R+'/public/js/'+f).href);
const RG=await J('rig.js'),{A}=await J('assets.js'),CH=await J('characters.js'),W=await J('world.js');
const b=fs.readFileSync(R+'/public/assets/modelos/soldado.glb');const gl=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
A.soldier=RG.prepareTemplate(gl);const P=await J('passada.js');P.medePassos(A.soldier);
export const interpola=await J('interpola.js');
const base=()=>({x:0,y:0,z:0,yaw:0,pitch:0,ps:0,lean:0,alive:true}),lim=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
// cada cena integra velocidade [direita, frente] no referencial da mira
const mov=f=>{const s=base();return(t,dt)=>{const o=f(t);Object.assign(s,{yaw:o.yaw??s.yaw,pitch:o.pitch??0,ps:o.ps??0,lean:o.lean??0});const [d,fr]=o.v||[0,0],sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);s.x+=(-sn*fr+cs*d)*dt;s.z+=(-cs*fr-sn*d)*dt;s.y=o.y??0;return{...s}}};
export const CENAS={
 parado:mov(()=>({})), andar:mov(t=>({v:[0,2.6*lim(t,.3,.45)]})), trotar:mov(t=>({v:[0,5.1*lim(t,.3,.45)]})), correr:mov(t=>({v:[0,7.4*lim(t,.3,.5)]})),
 arranca_para:mov(t=>({v:[0,7.4*(lim(t,.3,.42)-lim(t,1.4,1.5))]})), lado:mov(t=>({v:[5.1*lim(t,.3,.42),0]})), zigue:mov(t=>({v:[5.1*Math.sign(Math.sin(t*4.5)),0]})),
 costas_diag:mov(t=>({v:[3.4*Math.sin(t*2),-3.6]})), volta_toda:mov(t=>({yaw:0,v:[5*Math.cos(t*2),5*Math.sin(t*2)]})), vira180:mov(t=>({yaw:Math.PI*lim(t,.5,.58)*.999})), vira180_correndo:mov(t=>({yaw:Math.PI*lim(t,.8,.95)*.999,v:[0,7]})),
 olha_giro:mov(t=>({yaw:Math.sin(t*2.5)*1.4})), agacha:mov(t=>({ps:t>.5&&t<1.5?1:0})), agachado_anda:mov(t=>({ps:1,v:[0,2.4]})), pular:mov(t=>{const k=t-.5;const y=k>0?Math.max(0,8.2*k-12*k*k):0;return{v:[0,5.1],y}}),
 deslizar:mov(t=>({ps:t>.6&&t<1.4?1:0,v:[0,t<.6?7.4:t<1.4?9.9-(t-.6)*5:5]})), pitch:mov(t=>({pitch:Math.sin(t*3)*1.1})),
};
const D=180/Math.PI,q0=new THREE.Quaternion();
export function roda(cena,fps=60,dur=3,quadro,arma=0){
 const m=CH.makeSoldier('x',0,1,false,0,0);CH.setGun(m,arma);const dt=1/fps,f=CENAS[cena],bn=Object.keys(m.rig.bones).filter(n=>/^(pelvis|spine|neck|Head|upperarm|lowerarm|hand|thigh|calf|foot)_?/.test(n));
 let ant=null,pior=0,ond='',desl=[],mira=0,joelho=999,torce=0,acc=[];const pePrev={};let st,prev;
 const antV={};let trem=0,nt=0;
 for(let i=0;i<dur*fps;i++){const t=i*dt;prev=st;st=f(t,dt);W.camera.position.set(st.x+3,2,st.z+6);W.camera.lookAt(st.x,1,st.z);W.camera.updateMatrixWorld(true);W.camera.matrixWorldInverse.copy(W.camera.matrixWorld).invert();const sp=prev?Math.hypot(st.x-prev.x,st.z-prev.z)/dt:0;CH.animateSoldier(m,st,sp,dt);m.root.updateMatrixWorld(true);
  if(i<3)continue; quadro?.(m,st,t,i);
  const q=Object.fromEntries(bn.map(n=>[n,m.rig.bones[n].quaternion.clone()]));
  if(ant)for(const n of bn){const a=2*Math.acos(Math.min(1,Math.abs(q[n].dot(ant[n]))))*D;if(a>pior){pior=a;ond=n+'@'+t.toFixed(2)}if(antV[n]!=null){trem+=Math.abs(a-antV[n]);nt++}antV[n]=a}
  ant=q;
  for(const s of 'lr'){const p=RG.wp(m.rig.bones['foot_'+s]),T=RG.wp(m.rig.bones['thigh_'+s]),C=RG.wp(m.rig.bones['calf_'+s]);
   const pp=pePrev[s];if(pp&&st.y<.01&&p.y<.115&&Math.abs(p.y-pp.y)<.006)desl.push(Math.hypot(p.x-pp.x,p.z-pp.z)/dt);pePrev[s]=p;
   const a=T.clone().sub(C).angleTo(p.clone().sub(C))*D;joelho=Math.min(joelho,a);
   // joelho para trás = produto com a frente do quadril negativo
   const meio=T.clone().lerp(p,.5),fr=new THREE.Vector3(0,0,1).applyQuaternion(RG.wq(m.root));const kk=C.clone().sub(meio);if(kk.length()>.04&&kk.normalize().dot(fr)<-.5)acc.push(1)}
  const gd=new THREE.Vector3(0,0,1).applyQuaternion(RG.wq(m.rig.gun)),al=new THREE.Vector3(-Math.sin(st.yaw)*Math.cos(st.pitch),Math.sin(st.pitch),-Math.cos(st.yaw)*Math.cos(st.pitch));const e=gd.angleTo(al)*D;if(t>1.2)mira=Math.max(mira,e);
 }
 desl.sort((a,b)=>a-b);const md=desl.reduce((a,b)=>a+b,0)/(desl.length||1);
 CH.removeSoldier(m);
 return{cena,graus:+pior.toFixed(1),onde:ond,tremor:+(trem/nt).toFixed(2),patinaMedia:+md.toFixed(2),patinaP90:+(desl[desl.length*.9|0]||0).toFixed(2),apoios:desl.length,joelhoMin:+joelho.toFixed(0),invertido:acc.length,miraErro:+mira.toFixed(0)}}
export {CH,RG,A};
if(process.argv[1].endsWith('bancada.mjs')){const t0=performance.now();console.table(Object.keys(CENAS).map(c=>roda(c)));}
