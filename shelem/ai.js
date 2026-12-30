// Shelem Online — the substitute player (🤖). Pure functions: a view of one seat goes in, a move comes out.
// The view holds only what that player can know: own hand, bids, trump, cards already played (and own discards if hakem).
const SU='SHCD',RK=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const PT=[0,0,0,5,0,0,0,0,10,0,0,0,10,15,20],PM=(1<<3)|(1<<8)|(1<<12)|(1<<13)|(1<<14);
const R=Math.random,hi=m=>31-Math.clz32(m),lo=m=>31-Math.clz32(m&-m);
const bc=m=>{let n=0;while(m){m&=m-1;n++}return n};
/* a card is suit*16+rank; jokers are 64 (small) and 65 (big) until the trump is known, then ranks 13 and 14 of it */
const enc=c=>c==='SJ'?64:c==='BJ'?65:SU.indexOf(c.slice(-1))*16+RK.indexOf(c.slice(0,-1));
const dec=c=>c===64?'SJ':c===65?'BJ':(c&15)===13?'SJ':(c&15)===14?'BJ':RK[c&15]+SU[c>>4];
const wt=(c,t)=>c>=64?t*16+13+(c-64):c;
const ptsOf=c=>c>=64?(c===64?15:20):PT[c&15];
function allCards(j){const d=[];for(let s=0;s<4;s++)for(let r=0;r<13;r++)d.push(s*16+r);if(j)d.push(64,65);return d}
function mix(a){for(let i=a.length-1;i>0;i--){const j=(R()*(i+1))|0,x=a[i];a[i]=a[j];a[j]=x}return a}

/* ---- one deal being played: hands as 4 suit masks per seat ---- */
const H=new Int32Array(16),rem=new Int32Array(4);
let tr=0,cur=0,n=0,led=0,bs=0,bc_=0,tp=0,left=0,open=false,hk=0;const P2=[0,0],TS=[0,0,0,0],TC=[0,0,0,0];
const beats=(c,b)=>{const s=c>>4,q=b>>4;return s===q?c>b:s===tr};
function put(c){const p=cur,s=c>>4;H[p*4+s]&=~(1<<(c&15));rem[s]&=~(1<<(c&15));open=false;
 if(n===0){led=s;bs=p;bc_=c;tp=5}else if(beats(c,bc_)){bs=p;bc_=c}
 TS[n]=p;TC[n]=c;tp+=PT[c&15];n++;
 if(n===4){P2[bs&1]+=tp;cur=bs;n=0;left--}else cur=(p+1)&3}
function legalMask(p,out){/* fills out[4] with allowed cards per suit */
 const b=p*4;if(n===0){if(open){const m=H[b+tr]&0x1fff;if(m){out[0]=out[1]=out[2]=out[3]=0;out[tr]=m;return}}
  for(let s=0;s<4;s++)out[s]=H[b+s];return}
 if(H[b+led]){out[0]=out[1]=out[2]=out[3]=0;out[led]=H[b+led];return}
 for(let s=0;s<4;s++)out[s]=H[b+s]}
const cheap=m=>{const x=m&~PM;return x?lo(x):lo(m)};
const rich=m=>m&256?8:m&8?3:-1;
function dumpCheap(b){let best=-1,v=1e9;for(let s=0;s<4;s++){if(s===tr)continue;const m=H[b+s];if(!m)continue;const r=cheap(m),len=bc(m);let q=PT[r]*4+r+(len===2&&(m&rem[s])===m&&(m&2048)?6:0)-(len===1?3:0);if(q<v){v=q;best=s*16+r}}
 return best>=0?best:tr*16+cheap(H[b+tr])}
function dumpRich(b){for(const r of [8,3])for(let s=0;s<4;s++)if(s!==tr&&H[b+s]&(1<<r))return s*16+r;return dumpCheap(b)}
/* quick sensible player, used to play deals out */
function policy(){const p=cur,b=p*4,tm=H[b+tr];
 if(n===0){if(open){const m=tm&0x1fff;if(m){const top=hi(m);return tr*16+(top===hi(rem[tr])||R()<.35?top:cheap(m))}}
  const ot=rem[tr]&~tm;
  if(tm&&ot&&(p===hk||(p^hk)===2&&R()<.4)){if(hi(tm)===hi(rem[tr]))return tr*16+hi(tm);if(p===hk&&bc(tm)>bc(ot)&&bc(tm)>2)return tr*16+cheap(tm)}
  let best=-1,bl=-99;const k=(R()*4)|0;
  for(let i=0;i<4;i++){const s=(i+k)&3;if(s===tr)continue;const m=H[b+s];if(m&&hi(m)===hi(rem[s])&&(rem[s]&~m||!ot))return s*16+hi(m)}
  for(let i=0;i<4;i++){const s=(i+k)&3;if(s===tr)continue;const m=H[b+s];if(!m)continue;const l=bc(m)+(m&~PM?4:0)-(m&256?1.5:0)+R();if(l>bl){bl=l;best=s}}
  if(best>=0)return best*16+cheap(H[b+best]);
  return tr*16+(hi(tm)===hi(rem[tr])?hi(tm):cheap(tm))}
 const f=H[b+led],ptn=(bs^p)===2,r=bc_&15,ruf=(bc_>>4)!==led;
 if(f){
  if(ptn){const safe=n===3||(ruf||!(rem[led]&~f&~((2<<r)-1)));if(safe){const x=rich(f);if(x>=0)return led*16+x;return led*16+cheap(f)}
   if(!ruf&&hi(f)>r&&hi(f)===hi(rem[led]))return led*16+hi(f);return led*16+cheap(f)}
  if(ruf)return led*16+cheap(f);
  const h=f&~((2<<r)-1);if(!h)return led*16+cheap(f);
  if(n===3)return led*16+(h&256?8:h&8?3:lo(h));
  if(hi(f)===hi(rem[led]))return led*16+hi(f);
  if(n===2){const x=hi(h);return led*16+(PT[x]?cheap(f):x)}
  return led*16+cheap(f)}
 if(ptn&&(n===3||ruf||(bc_&15)===hi(rem[led]|(1<<(bc_&15)))))return dumpRich(b);
 if(tm&&led!==tr){const o=ruf?tm&~((2<<r)-1):tm;if(o&&!(ptn&&r>=11))return tr*16+(n===3?(o&256?8:o&8?3:lo(o)):cheap(o))}
 return dumpCheap(b)}
function playOut(){while(left>0)put(policy())}

/* ---- score of a finished hand for the hakem's side, minus the other side ---- */
function util(tak,bid,T,X){const o=T-tak;let a,b;if(tak>=T){a=2*T;b=0}else if(tak>=bid){a=tak;b=o}else{const d=X.pen===2||(X.pen===3&&o>tak)||bid===T;a=-bid*(d?2:1);b=o}
 let u=a-b;if(X.sc){const s0=X.sc[0]+a,s1=X.sc[1]+b,g=X.target;if(s0>=g||s1>=g||Math.abs(s0-s1)>=g)u+=s0>s1?250:-250}return u}

/* ---- hidden cards dealt at random, respecting what play has shown ---- */
const EL=[0,1,2,3,4];
function dealUnknown(U,need,vd,t,hks,out){/* need[0..3] seats, need[4] = face-down pile; vd[p] = mask of suits p does not have */
 for(let k=0;k<25;k++){const q=need.slice();for(let i=0;i<5;i++)out[i].length=0;
  mix(U);const key=c=>{const s=c>=64?t:c>>4;let e=0;for(let p=0;p<4;p++)if(q[p]&&!(s>=0&&vd[p]>>s&1))e++;return e};
  const ord=U.map(c=>[key(c),c]);ord.sort((a,b)=>a[0]-b[0]);let ok=true;
  for(const [,c] of ord){const s=c>=64?t:c>>4,r=c&15;let sum=0;const w=[0,0,0,0,0];
   for(let p=0;p<4;p++)if(q[p]&&!(s>=0&&vd[p]>>s&1)){w[p]=q[p]*(p===hks&&s===t?2.1:1);sum+=w[p]}
   if(q[4]){const x=t<0?1:s===t?.004:r===12?.12:r===11?.5:r===8||r===3?1.3:1;w[4]=q[4]*x;sum+=w[4]}
   if(!sum){ok=false;break}
   let x=R()*sum,p=0;while(p<4&&(x-=w[p])>=0)p++;if(!w[p])p=EL.find(i=>w[i]);q[p]--;out[p].push(c)}
  if(ok)return true}
 /* tight spot: place card by card, moving earlier ones when needed, so a fitting deal is always found */
 const can=(c,p)=>p===4||!((c>=64?t:c>>4)>=0&&vd[p]>>(c>=64?t:c>>4)&1);
 for(const strict of [1,0]){for(let i=0;i<5;i++)out[i].length=0;let ok=true;
  const place=(c,seen)=>{for(const p of mix([0,1,2,3,4])){if(seen[p]||!need[p]||(strict&&!can(c,p)))continue;seen[p]=1;if(out[p].length<need[p]){out[p].push(c);return true}
    for(let i=0;i<out[p].length;i++){const x=out[p][i];if(place(x,seen)){out[p][i]=c;return true}}}return false};
  for(const c of U)if(!place(c,[0,0,0,0,0])){ok=false;break}if(ok)return true}
 return false}

/* ---- choosing trump and discards ---- */
function trumpScore(hand,t){let v=0,c=0;const L=[0,0,0,0];for(const x of hand){const s=x>=64?t:x>>4,r=x>=64?x-51:x&15;L[s]++;if(s===t){c++;v+=r>=13?7:r===12?6:r===11?4:r===10?2.5:r===9?1.5:0}else v+=r===12?5:r===11?1.5:0}
 return v+c*c*.62}
function quickTrump(hand){let b=0,bv=-1;const cnt=[0,0,0,0];for(const c of hand)if(c<64)cnt[c>>4]++;for(let t=0;t<4;t++){if(!cnt[t])continue;const v=trumpScore(hand,t);if(v>bv){bv=v;b=t}}return b}
function keepVal(hand,t,noise){const M=[0,0,0,0];for(const c of hand)if(c<64)M[c>>4]|=1<<(c&15);
 return hand.map(c=>{const s=c>=64?t:c>>4,r=c&15;let v;if(s===t)v=200+(c>=64?50:r);else{const m=M[s],l=bc(m),up=bc(m>>(r+1)),top=12-r-up;/* higher cards held by others */
   v=top===0?60-up*4:top===1?20:8;v+=r*.4-PT[r]*(top===0?.6:1.7);v+=Math.min(l,6)*2.2-(l<=2&&top?5:0)}
  return[v+(noise?(R()-.5)*noise:0),c]})}
function quickDisc(hand,t,W,noise){const k=keepVal(hand,t,noise);k.sort((a,b)=>a[0]-b[0]);return k.slice(0,W).map(x=>x[1])}
function load(hs,t,h,first){H.fill(0);rem.fill(0);tr=t;hk=h;for(let p=0;p<4;p++)for(const c0 of hs[p]){const c=wt(c0,t);H[p*4+(c>>4)]|=1<<(c&15);rem[c>>4]|=1<<(c&15)}cur=first;n=0;P2[0]=P2[1]=0;left=hs[h].length;open=left===12}
function runHand(hs,t,h,disc){load(hs,t,h,h);playOut();let d=5;for(const c of disc)d+=ptsOf(c);return P2[h&1]+d}
const now=()=>Date.now();

/* how strong a hand looks to its owner when bidding, used to read the others' bids */
function look(hand){return trumpScore(hand,quickTrump(hand))}
/* bids seen so far -> how believable a dealt hand is */
function believe(out,V){let v=0;for(let p=0;p<4;p++){if(p===V.s)continue;const b=V.top[p],x=look(out[p]);if(b){const want=33+(b-100)*.28;if(x<want)v-=(want-x)}else if(V.passed[p]){const mx=35+Math.max(0,V.lvl[p]-100)*.28;if(x>mx)v-=(x-mx)}}return v}
function readBids(V){V.top=[0,0,0,0];V.lvl=[0,0,0,0];V.passed=[0,0,0,0];let hb=95;for(const [s,b] of V.bids||[]){if(b){V.top[s]=b;hb=b}else{V.passed[s]=1;V.lvl[s]=hb+5}}}
function world(U,need,vd,t,hks,V,tries,o1,o2){dealUnknown(U,need,vd,t,hks,o1);if(tries<2)return o1;let a=o1,b=o2,va=believe(a,V);for(let i=1;i<tries&&va<-1;i++){dealUnknown(U,need,vd,t,hks,b);const x=believe(b,V);if(x>va){va=x;const y=a;a=b;b=y}}return a}
const five=()=>[[],[],[],[],[]];

const CFG={ms:220,maxIter:60000,c:.75,margin:14};
export function chooseBid(V,o){o=Object.assign({},CFG,o);const T=V.joker?200:165,W=V.joker?6:4,me=V.s,hand=V.hand.map(enc),hs=new Set(hand),U=allCards(V.joker).filter(c=>!hs.has(c));
 const min=V.high?V.high[1]+5:100;if(min>T)return{pass:1};readBids(V);
 const need=[12,12,12,12,W];need[me]=0;const vd=[0,0,0,0],o1=five(),o2=five(),t0=now(),mine=[],other=[];const hp=V.high?V.high[0]:-1;
 for(let i=0;i<4000&&(i<40||now()-t0<o.ms);i++){const w=world(U,need,vd,-1,-1,V,5,o1,o2);
  const sim=(q)=>{const hs2=w.slice(0,4);hs2[me]=hand;const full=hs2[q].concat(w[4]);const t=quickTrump(full);let d=quickDisc(full,t,W,0);const ds=new Set(d);hs2[q]=full.filter(c=>!ds.has(c));return runHand(hs2,t,q,d)};
  mine.push(sim(me));if(hp>=0&&i%2===0)other.push(sim(hp))}
 const X=q=>({pen:V.pen,target:V.target,sc:V.sc?[V.sc[q&1],V.sc[1-(q&1)]]:null}),Xm=X(me),avg=(a,b,x)=>a.reduce((s,k)=>s+util(k,b,T,x),0)/a.length;
 const boost=o.boost==null?6:o.boost;/* a careful player gets a little more out of a hand than the quick one */
 const mm=mine.map(k=>k>=T?k:Math.min(T-5,k+boost));
 let pass=o.pass0==null?0:o.pass0;if(hp>=0){const u=avg(other.map(k=>k>=T?k:Math.min(T-5,k+boost)),V.high[1],X(hp));pass=((hp^me)&1)?-u:u}
 const play=avg(mm,min,Xm);
 const mg=hp>=0&&((hp^me)&1)===0?o.margin+16:o.margin;
 /* everyone's points are certain: call it */
 const sh=mm.filter(k=>k>=T).length/mm.length;if(sh>.9&&min<T)return{v:T};
 if(play>pass+mg)return{v:min};return{pass:1}}

export function chooseDisc(V,o){o=Object.assign({},CFG,o);const T=V.joker?200:165,W=V.joker?6:4,me=V.s,hand=V.hand.map(enc),hs=new Set(hand),U=allCards(V.joker).filter(c=>!hs.has(c));readBids(V);
 const need=[12,12,12,12,0];need[me]=0;const vd=[0,0,0,0],o1=five(),o2=five(),X={pen:V.pen,target:V.target,sc:V.sc?[V.sc[me&1],V.sc[1-(me&1)]]:null};
 const cnt=[0,0,0,0];for(const c of hand)if(c<64)cnt[c>>4]++;
 const ts=[0,1,2,3].filter(t=>cnt[t]).map(t=>[trumpScore(hand,t),t]).sort((a,b)=>b[0]-a[0]).filter((x,i,a)=>i===0||(i<3&&x[0]>a[0][0]-14)).map(x=>x[1]);
 let L=[];const seen=new Set();for(const t of ts)for(let i=0;i<36;i++){const d=quickDisc(hand,t,W,i?6+i:0).sort((a,b)=>a-b),k=t+':'+d;if(seen.has(k)||!hand.some(c=>c<64&&(c>>4)===t&&!d.includes(c)))continue;seen.add(k);const s=new Set(d);L.push({t,d,h:hand.filter(c=>!s.has(c)),v:0,n:0})}
 const t0=now(),bud=o.ms*1.6;let it=0;
 while(it<20000){const el=now()-t0;if(el>bud&&it>8)break;const w=world(U,need,vd,-1,-1,V,3,o1,o2);for(const x of L){const h2=w.slice(0,4);h2[me]=x.h;const k=runHand(h2,x.t,me,x.d);x.v+=util(k,V.bid,T,X)+k*.6;x.n++}it++;
  const keep=el<bud*.2?999:el<bud*.45?14:el<bud*.75?5:3;if(it>=6&&L.length>keep){L.sort((a,b)=>b.v/b.n-a.v/a.n);L=L.slice(0,keep)}}
 L.sort((a,b)=>b.v/b.n-a.v/a.n);return{c:L[0].d.map(dec),tr:SU[L[0].t]}}

/* ---- playing a card: many possible worlds, one shared tree of moves ---- */
export function choosePlay(V,o){o=Object.assign({},CFG,o);const T=V.joker?200:165,W=V.joker?6:4,me=V.s,t=SU.indexOf(V.tr),hand=V.hand.map(enc);
 if(V.ok.length===1)return V.ok[0];readBids(V);
 const gone=new Set(hand);for(const [,c] of V.played)gone.add(enc(c));const myDisc=V.disc?V.disc.map(enc):null;if(myDisc)for(const c of myDisc)gone.add(c);
 const U=allCards(V.joker).filter(c=>!gone.has(c)),need=V.cnt.slice();need[me]=0;need.push(myDisc?0:W);
 /* who has shown out of which suit */
 const vd=[0,0,0,0];for(const k of V.tricks){let l=-1;for(const [s,c] of k){const e=wt(enc(c),t)>>4;if(l<0)l=e;else if(e!==l)vd[s]|=1<<l}}
 const hk_=V.hk,ht=hk_&1,sg=(me&1)===ht?1:-1,X={pen:V.pen,target:V.target,sc:V.sc?[V.sc[ht],V.sc[1-ht]]:null};
 const base=[V.pts[0],V.pts[1]],trick=V.trick.map(([s,c])=>[s,wt(enc(c),t)]),o1=five(),o2=five();
 const lm=[0,0,0,0],SC=2.2*T,root={n:0,k:new Map()},t0=now();const okS=new Set(V.ok.map(c=>wt(enc(c),t)));
 const nl=hand.length;
 for(let it=0;it<o.maxIter;it++){if((it&15)===0&&it>30&&now()-t0>o.ms)break;
  dealUnknown(U,need,vd,t,hk_,o1);const w=o1;
  H.fill(0);rem.fill(0);tr=t;hk=hk_;for(let p=0;p<4;p++)for(const c0 of p===me?hand:w[p]){const c=wt(c0,t);H[p*4+(c>>4)]|=1<<(c&15);rem[c>>4]|=1<<(c&15)}
  n=0;tp=0;P2[0]=base[0];P2[1]=base[1];left=nl;open=false;
  if(trick.length){cur=trick[0][0];for(const [,c] of trick)put(c)}else{cur=me;open=!!V.open}
  /* descend */
  let nd=root;const path=[];
  while(left>0){const p=cur;if(nd===root){lm[0]=lm[1]=lm[2]=lm[3]=0;for(const c of okS)lm[c>>4]|=1<<(c&15)}else legalMask(p,lm);
   let bestC=-1,bv=-1e9,un=-1,uc=0;const side=(p&1)===ht?1:-1;
   for(let s=0;s<4;s++){let m=lm[s];while(m){const r=lo(m);m&=m-1;const c=s*16+r,ch=nd.k.get(c);if(!ch){uc++;if(R()*uc<1)un=c;continue}ch.a++;const v=side*ch.w/ch.n+o.c*Math.sqrt(Math.log(ch.a)/ch.n);if(v>bv){bv=v;bestC=c}}}
   if(un>=0){const pc=nd!==root?policy():un;const c=nd!==root&&!nd.k.has(pc)?pc:un;const ch={n:0,w:0,a:1,k:new Map()};nd.k.set(c,ch);path.push(ch);put(c);nd=ch;break}
   const ch=nd.k.get(bestC);path.push(ch);put(bestC);nd=ch}
  playOut();
  let d=5;if(myDisc)for(const c of myDisc)d+=ptsOf(c);else for(const c of w[4])d+=ptsOf(c);
  const tak=P2[ht]+d,u=(util(tak,V.bid,T,X)+(tak-T/2)*.8)/SC;
  for(const ch of path){ch.n++;ch.w+=u}root.n++}
 let b=null,bn=-1;for(const [c,ch] of root.k)if(ch.n>bn){bn=ch.n;b=c}
 if(o.stat)o.stat(root);
 return dec(b)}
export const _t={enc,dec,quickDisc,quickTrump,trumpScore};
