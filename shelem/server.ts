// @ts-nocheck
// Shelem Online — game server (Supabase Edge Function).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { chooseBid, chooseDisc, choosePlay } from './ai.js';
// Shelem Online — game logic (shared by the server function and the local tests).
const SUITS=['S','H','C','D'];
const RANKS=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const rnd=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const isJ=c=>c==='BJ'||c==='SJ';
const suitOf=c=>isJ(c)?'J':c.slice(-1);
const rankOf=c=>c.slice(0,-1);
const val=c=>c==='BJ'?101:c==='SJ'?100:RANKS.indexOf(rankOf(c))+2;
const pts=c=>c==='BJ'?20:c==='SJ'?15:({A:10,'10':10,'5':5})[rankOf(c)]||0;
const eff=(c,tr)=>isJ(c)?tr:suitOf(c);
const TOTAL=j=>j?200:165;
const nameOk=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,20);
const SN={S:'پیک',H:'دل',C:'گشنیز',D:'خشت'};
function deck(j){const d=[];for(const s of SUITS)for(const r of RANKS)d.push(r+s);if(j)d.push('BJ','SJ');return d}
/* suits side by side in alternating colours (red, black, red...) whenever the hand allows it; trump first if that costs nothing */
const redS=s=>s==='H'||s==='D';
function suitOrder(h,tr){const have=SUITS.filter(s=>h.some(c=>suitOf(c)===s));let best=null;
 const go=(o,left)=>{if(!left.length){let q=0;for(let i=1;i<o.length;i++)if(redS(o[i])===redS(o[i-1]))q+=10;if(tr&&o.includes(tr)&&o[0]!==tr)q+=1;if(!best||q<best[1])best=[o,q];return}
  for(const s of left)go(o.concat(s),left.filter(x=>x!==s))};go([],have);return best[0]}
function sortHand(h,tr){const O=suitOrder(h,tr),so=c=>isJ(c)?-1:O.indexOf(suitOf(c));return h.slice().sort((a,b)=>so(a)-so(b)||val(b)-val(a))}
function legal(hand,trick,tr){if(!trick.length)return hand.slice();const led=eff(trick[0][1],tr);const f=hand.filter(c=>eff(c,tr)===led);return f.length?f:hand.slice()}
/* the hakem opens the hand with a card of the trump suit, never a joker; one is always kept back when discarding */
const opening=h=>h.ph==='play'&&!h.trick.length&&h.tw[0]+h.tw[1]===0;
function legalNow(h,s){const hand=h.H[s];if(opening(h)){const t=hand.filter(c=>suitOf(c)===h.tr),x=hand.filter(c=>!isJ(c));if(t.length)return t;if(x.length)return x}return legal(hand,h.trick,h.tr)}
function trickWinner(trick,tr){const led=eff(trick[0][1],tr);let best=null;for(const [s,c] of trick){const e=eff(c,tr);const score=(e===tr?1000:e===led?0:-1000)+val(c);if(best===null||score>best[1])best=[s,score]}return best[0]}
function handResult(tak,bid,T,pen,ht){const opp=T-tak,r=[0,0],o=1-ht;let dbl=false;
 if(tak===T){r[ht]=2*T;r[o]=0}
 else if(tak>=bid){r[ht]=tak;r[o]=opp}
 else{dbl=pen===2||(pen===3&&opp>tak)||bid===T;r[ht]=-bid*(dbl?2:1);r[o]=opp}
 return{r,dbl}}

function initG(code,uid,name){return{code,host:uid,st:'lobby',set:{joker:false,target:1165,pen:3},P:{[uid]:{n:name,s:0,j:Date.now()}},seats:[uid,null,null,null],req:[],sc:[0,0],hist:[],dealer:null,h:null,hn:0,log:[],win:null,_ps:{}}}
const seatOf=(G,uid)=>G.seats.indexOf(uid);
const team=s=>s%2;
/* seconds per turn; the host may change each one (set.tm), and a trial room is slower unless they did */
const TM={bid:30,wid:60,ext:40,play:20,lead:30},TN={bid:'خواندن',wid:'خواباندن و تعیین حکم',ext:'وقت اضافهٔ حاکم',play:'انداختن کارت',lead:'نفر اول هر دست'};
const secs=(G,f)=>(G.set.tm&&G.set.tm[f])||(G.set.test&&f!=='ext'?90:TM[f]);
function L(G,t){G.log.unshift({t,at:Date.now()});G.log=G.log.slice(0,40)}

/* a viewer may watch one player's hand (wt: seat now, wn: seat from the next hand, wl/wh: the one seat allowed in hand wh) */
const noWatch=p=>{for(const k of ['wt','wn','wl','wh'])delete p[k]};
function deal(G){const j=G.set.joker,d=shuffle(deck(j)),W=j?6:4,H=[[],[],[],[]];let k=0;
 for(let round=0;round<3;round++)for(let p=1;p<=4;p++){const s=(G.dealer+p)%4;for(let x=0;x<4;x++)H[s].push(d[k++])}
 const wid=d.slice(k);G.hn++;
 G.h={id:G.hn,ph:'bid',H,wid,W,T:TOTAL(j),bids:[],passed:[],cur:(G.dealer+1)%4,high:null,hk:null,bid:null,tr:null,disc:null,trick:[],last:null,tw:[0,0],won:[[],[]],pl:[],res:null,at:Date.now()};
 for(const [u,p] of Object.entries(G.P)){if(seatOf(G,u)>=0){noWatch(p);continue}if(p.wn!=null){p.wt=p.wn;delete p.wn}if(p.wt!=null){p.wl=p.wt;p.wh=G.hn}}
}
function startGame(G){G.paused=0;G.sub=0;G.st='play';G.sc=[0,0];G.hist=[];G.win=null;G.dealer=rnd(4);deal(G);L(G,'بازی شروع شد.')}

/* next to bid: not someone who passed, nor the one who already holds the highest bid */
function nextBidder(h){let n=(h.cur+1)%4;while(n!==h.cur&&(h.passed.includes(n)||(h.high&&h.high[0]===n)))n=(n+1)%4;return n}

/* ---- the substitute 🤖: plays a seat while its player is away (p.bot: 1 switched on by hand, 2 by itself after two missed turns) ---- */
const botOf=(G,s)=>{const p=G.P[G.seats[s]];return p&&p.bot||0};
const setBot=(G,u,v)=>{const p=G.P[u];if(v)p.bot=v;else delete p.bot;delete p.ms;const h=G.h;if(h&&h.cur!=null&&G.seats[h.cur]===u)h.tk=null};
/* only what that player could know: own hand, the bids, the cards already shown, and own discards when hakem */
function botView(G,s){const h=G.h,won=h.won[0].concat(h.won[1]),pl=h.pl||won.map(c=>[-1,c]).concat(h.trick),tricks=[];
 if(h.pl)for(let i=0;i<pl.length;i+=4)tricks.push(pl.slice(i,i+4));else{if(h.last)tricks.push(h.last.t);if(h.trick.length)tricks.push(h.trick)}
 return{s,hand:h.H[s].slice(),bids:h.bids,high:h.high,hk:h.hk,bid:h.bid,tr:h.tr,trick:h.trick,played:pl,tricks,cnt:h.H.map(x=>x.length),pts:[0,1].map(t=>h.won[t].reduce((a,c)=>a+pts(c),0)+5*h.tw[t]),disc:s===h.hk?h.disc:null,open:opening(h),joker:h.T===200,pen:G.set.pen,target:G.set.target,sc:G.sc}}
/* the same turn asked twice (two phones, or a retry) gets the same answer without thinking again */
const THINK=new Map();
function botMove(G){const h=G.h,s=h.cur,k=G.code+'|'+G.sc+'|'+h.at+'|'+turnKey(h);if(THINK.has(k))return THINK.get(k);const V=botView(G,s);let m;
 if(h.ph==='bid')m=Object.assign({op:'bid'},chooseBid(V));else if(h.ph==='wid')m=Object.assign({op:'disc'},chooseDisc(V));else m={op:'play',c:choosePlay(Object.assign(V,{ok:legalNow(h,s)}))};
 if(THINK.size>200)THINK.clear();THINK.set(k,m);return m}
function missed(G,u){const p=G.P[u];if(G.set.autoBot===false||p.bot)return;p.ms=(p.ms||0)+1;if(p.ms>=2){setBot(G,u,2);L(G,'🤖 '+p.n+' دو نوبت بازی نکرد؛ جانشین به جای او بازی می‌کند تا برگردد.')}}

function endHand(G){const h=G.h,ht=team(h.hk);
 let tak=h.won[ht].reduce((a,c)=>a+pts(c),0)+5*h.tw[ht]+h.disc.reduce((a,c)=>a+pts(c),0)+5;
 const oppPts=h.won[1-ht].reduce((a,c)=>a+pts(c),0)+5*h.tw[1-ht];
 if(tak+oppPts!==h.T)throw new Error('points mismatch '+tak+'+'+oppPts);
 const {r,dbl}=handResult(tak,h.bid,h.T,G.set.pen,ht);
 G.sc=[G.sc[0]+r[0],G.sc[1]+r[1]];
 h.res={tak,opp:oppPts,r,dbl,sc:G.sc.slice()};h.ph='done';h.cur=null;
 G.hist.push({d:G.dealer,hk:h.hk,hn:G.P[G.seats[h.hk]].n,bid:h.bid,tr:h.tr,tak,opp:oppPts,r,T:h.T,sc:G.sc.slice()});
 /* over when a team reaches the target, or leads by that much */
 const T=G.set.target;if(G.sc[0]>=T||G.sc[1]>=T||Math.abs(G.sc[0]-G.sc[1])>=T){G.win=G.sc[0]===G.sc[1]?-1:G.sc[0]>G.sc[1]?0:1}
}

function applyOp(G,uid,b){const op=b.op,me=G.P[uid],isHost=uid===G.host,h=G.h;const E=m=>({err:m});
 if(op==='join'){const n=nameOk(b.name);if(!n)return E('نام خود را بنویسید.');G._rej=(G._rej||[]).filter(x=>x!==uid);
  const fp=String(b.fp||'').replace(/[^a-z0-9]/gi,'').slice(0,40),ip=String(b._ip||'').slice(0,60);
  if(me){if(me.n!==n&&Object.entries(G.P).some(([u,p])=>u!==uid&&p.n===n))return E('این نام را کس دیگری دارد.');me.n=n;return{}}
  const other=Object.entries(G.P).find(([,p])=>p.n===n);
  if(G.set.oneDev!==false&&!G.set.test&&fp&&ip){const dup=Object.entries(G.P).find(([u,p])=>u!==uid&&p.fp===fp&&p.ip===ip&&p.n!==n);if(dup)return E('از این دستگاه «'+dup[1].n+'» وارد بازی شده است. هر دستگاه فقط یک بازیکن می‌تواند داشته باشد.')}
  if(other&&b.spec&&!other[1].spec)return E('این نام را کس دیگری دارد؛ اسم دیگری بنویسید.');
  if(other){G.req=G.req.filter(r=>r.u!==uid);G.req.push({u:uid,n,at:Date.now(),fp,ip});return{wait:1}}
  if(Object.keys(G.P).length>=20)return E('اتاق پر است.');
  let s=-1;if(G.st==='lobby'&&!b.spec){s=G.seats.indexOf(null)}
  G.P[uid]={n,s,j:Date.now(),fp,ip,spec:s<0?1:0};if(s>=0)G.seats[s]=uid;G.req=G.req.filter(r=>r.u!==uid);L(G,n+(s<0?' به عنوان بیننده':'')+' وارد اتاق شد.');return{}}
 if(op==='cancelreq'){G.req=G.req.filter(r=>r.u!==uid);return{}}
 if(!me)return E('اول وارد اتاق شوید.');
 if(op==='approve'){const r=G.req.find(x=>x.u===b.u);if(!r)return E('این درخواست دیگر نیست.');
  const oldU=Object.keys(G.P).find(u=>G.P[u].n===r.n);
  const canApprove=isHost?oldU!==uid:(oldU===G.host&&seatOf(G,uid)>=0);if(!canApprove)return E('فقط سازندهٔ اتاق می‌تواند تأیید کند.');
  G.req=G.req.filter(x=>x.u!==b.u);if(!b.ok){G._rej=(G._rej||[]).filter(x=>x!==b.u).concat(b.u).slice(-20);return{}}
  if(oldU){G.P[r.u]=Object.assign(G.P[oldU],{fp:r.fp||'',ip:r.ip||''});delete G.P[oldU];if(G.P[r.u].bot)setBot(G,r.u,0);const s=G.seats.indexOf(oldU);if(s>=0)G.seats[s]=r.u;if(G.host===oldU)G.host=r.u;delete G._ps[oldU];G._clear=(G._clear||[]).concat(oldU)}
  L(G,r.n+' دوباره وصل شد.');return{}}
 if(op==='seat'){if(!isHost)return E('فقط سازندهٔ اتاق.');if(G.st!=='lobby')return E('وسط بازی نمی‌شود جا عوض کرد.');
  const u=b.u,s=+b.s;if(!G.P[u])return E('بازیکن پیدا نشد.');const from=G.seats.indexOf(u);
  if(s<0||s>3||!Number.isInteger(s)){if(from>=0){G.seats[from]=null;G.P[u].s=-1}return{}}
  const other=G.seats[s];G.seats[s]=u;G.P[u].s=s;G.P[u].spec=0;if(from>=0){G.seats[from]=other||null;if(other)G.P[other].s=from}else if(other){G.P[other].s=-1}return{}}
 if(op==='random'){if(!isHost)return E('فقط سازندهٔ اتاق.');if(G.st!=='lobby')return E('وسط بازی نمی‌شود یارکشی کرد.');
  const sat=G.seats.filter(Boolean);if(sat.length<4)return E('اول باید چهار نفر سر میز باشند.');shuffle(sat);sat.forEach((u,i)=>{G.seats[i]=u;G.P[u].s=i});
  L(G,'🎲 یارکشی تصادفی: '+G.P[sat[0]].n+' و '+G.P[sat[2]].n+' · '+G.P[sat[1]].n+' و '+G.P[sat[3]].n);return{}}
 if(op==='kick'){if(!isHost)return E('فقط سازندهٔ اتاق.');if(G.st!=='lobby'&&seatOf(G,b.u)>=0)return E('وسط بازی نمی‌شود بازیکن را بیرون کرد.');if(b.u===uid||!G.P[b.u])return{};const s=G.seats.indexOf(b.u);if(s>=0)G.seats[s]=null;delete G.P[b.u];G._clear=(G._clear||[]).concat(b.u);return{}}
 if(op==='set'){if(!isHost)return E('فقط سازندهٔ اتاق.');if(G.st!=='lobby'&&b.k!=='target'&&b.k!=='pen'&&b.k!=='oneDev'&&b.k!=='talk'&&b.k!=='tm'&&b.k!=='joker'&&b.k!=='autoBot')return E('این تنظیم فقط قبل از شروع عوض می‌شود.');
  const was=JSON.stringify(G.set),live=G.st!=='lobby';
  if(b.k==='tm'){for(const f in TM){const v=Math.round(+(b.v||{})[f]);if(v>=5&&v<=300&&v!==secs(G,f)){G.set.tm=Object.assign({},G.set.tm,{[f]:v});if(live)L(G,'⚙️ گرداننده زمان «'+TN[f]+'» را '+v+' ثانیه کرد.')}}return{}}
  if(live&&b.k==='joker'&&!!b.v!==!!G.set.joker)L(G,'⚙️ از دست بعد، بازی '+(b.v?'با جوکر':'بدون جوکر')+' است.');
  if(b.k==='joker')G.set.joker=!!b.v;else if(b.k==='target'){const v=Math.round(+b.v/5)*5;if(v>=100&&v<=20000)G.set.target=v}else if(b.k==='pen'&&[1,2,3].includes(+b.v))G.set.pen=+b.v;else if(b.k==='oneDev')G.set.oneDev=!!b.v;else if(b.k==='autoBot')G.set.autoBot=!!b.v;else if(b.k==='test')G.set.test=!!b.v;else if(b.k==='talk'){const v=!!b.v;if((G.set.talk!==false)!==v){G.set.talk=v;L(G,v?'🎙️ گرداننده صحبت را باز کرد.':'🔇 گرداننده صحبت را بست.')}}
  if(live&&was!==JSON.stringify(G.set)){if(b.k==='target')L(G,'⚙️ گرداننده امتیاز پایان بازی را '+G.set.target+' کرد.');if(b.k==='pen')L(G,'⚙️ گرداننده جریمهٔ حاکم را عوض کرد.')}return{}}
 if(op==='start'){if(!isHost)return E('فقط سازندهٔ اتاق.');if(G.seats.some(x=>!x))return E('هر چهار جای میز باید پر باشد.');startGame(G);return{}}
 if(op==='lobby'){if(!isHost)return E('فقط سازندهٔ اتاق.');G.st='lobby';G.h=null;G.win=null;G.sub=0;for(const p of Object.values(G.P)){delete p.bot;delete p.ms}return{}}
 /* text chat: kept with the room, sent only to those in it (never in the public row) */
 if(op==='chat'){if(!me)return E('اول وارد اتاق شوید.');const t=String(b.t||'').replace(/\s+/g,' ').trim().slice(0,200);if(!t)return{noop:1};const now=Date.now(),Q=G.chat||(G.chat=[]);if(Q.some(x=>x.u===uid&&now-x.a<700))return E('کمی آهسته‌تر.');G.cid=(G.cid||0)+1;Q.push({i:G.cid,u:uid,n:me.n,t,a:now});if(Q.length>30)Q.splice(0,Q.length-30);return{}}
 const s=seatOf(G,uid);
 /* the host for anyone at the table, a player for themselves */
 if(op==='bot'){const u=String(b.u||uid),t=G.seats.indexOf(u);if(u!==uid&&!isHost)return E('فقط سازندهٔ اتاق.');if(G.st!=='play'||!h||G.win!=null)return E('بازی در جریان نیست.');if(t<0||!G.P[u])return E('این بازیکن سر میز نیست.');
  const p=G.P[u];if(!!p.bot===!!b.v)return{};setBot(G,u,b.v?1:0);L(G,b.v?'🤖 جانشین به جای '+p.n+' بازی می‌کند.':'👤 '+p.n+' خودش ادامه می‌دهد.');return{}}
 if(op==='watch'){if(s>=0)return E('فقط بیننده‌ها می‌توانند دست دیگران را ببینند.');if(G.st!=='play'||!h)return E('بازی در جریان نیست.');const w=+b.s;
  if(w===-1){delete me.wt;delete me.wn;return{}}if(![0,1,2,3].includes(w))return E('بازیکن پیدا نشد.');
  if(h.ph!=='done'&&me.wh===h.id&&me.wl!==w){me.wn=w;return{later:1}}
  me.wt=w;me.wl=w;me.wh=h.id;delete me.wn;return{}}
 if(op==='pause'){if(G.st!=='play'||!h)return E('بازی در جریان نیست.');if(seatOf(G,uid)<0&&!isHost)return E('فقط بازیکن‌ها.');if(G.paused)return{};G.paused=1;h.dl=null;L(G,'⏸ '+me.n+' بازی را متوقف کرد.');return{noop2:1}}
 /* the host changes a player mid-game: the clock stops, someone from the room takes over the seat, cards and score, and the host resumes */
 if(op==='sub'||op==='swap'){if(!isHost)return E('فقط سازندهٔ اتاق.');if(G.st!=='play'||!h||G.win!=null)return E('بازی در جریان نیست.');
  if(op==='sub'){if(G.sub)return{};G.paused=1;G.sub=1;h.dl=null;L(G,'⏸ بازی برای تعویض بازیکن متوقف شد.');return{}}
  const a=String(b.a),c=String(b.b),t=G.seats.indexOf(a);if(t<0||!G.P[a])return E('این بازیکن دیگر سر میز نیست.');if(!G.P[c])return E('نفر جدید در اتاق نیست.');if(G.seats.includes(c))return E('نفر جدید خودش سر میز است.');
  G.paused=1;G.sub=1;h.dl=null;for(const x of G.hist)if(!x.hn)x.hn=G.P[G.seats[x.hk]].n;
  G.seats[t]=c;Object.assign(G.P[c],{s:t,spec:0});Object.assign(G.P[a],{s:-1,spec:1});noWatch(G.P[c]);noWatch(G.P[a]);for(const x of [a,c]){delete G.P[x].bot;delete G.P[x].ms}Object.assign(G.P[a],{wl:t,wh:h.id});L(G,'🔄 '+G.P[c].n+' به جای '+G.P[a].n+' نشست.');return{}}
 if(op==='resume'){if(!G.paused)return{};if(seatOf(G,uid)<0&&!isHost)return E('فقط بازیکن‌ها.');if(G.sub&&!isHost)return E('گرداننده دارد بازیکن عوض می‌کند؛ کمی صبر کنید.');G.paused=0;G.sub=0;if(h)h.tk=null;L(G,'▶ '+me.n+' بازی را ادامه داد.');return{}}
 if(op==='tick'){if(!h||G.st!=='play'||G.paused||!h.dl||+b.dl!==h.dl||h.cur==null)return{noop:1};if(Date.now()<h.dl-400)return{noop:1};
  if(Date.now()>h.dl+45000){h.tk=null;return{}}
  const cu=G.seats[h.cur];
  if(G.P[cu].bot){let m=null;try{m=botMove(G)}catch(e){console.error('bot',e)}if(m){const r=applyOp(G,cu,m);if(!r.err)return r;console.error('bot move refused',r.err)}}
  else if(!(h.ph==='play'&&h.auto)){missed(G,cu);if(G.P[cu].bot)return{}}
  /* running out of time is not a pass: the turn moves on and comes back once more; only a second miss in the same hand passes */
  if(h.ph==='bid'){const sk=h.sk=h.sk||[];if(!sk.includes(h.cur)){sk.push(h.cur);L(G,'⏳ وقت '+G.P[cu].n+' تمام شد؛ پاس حساب نشد و یک نوبت دیگر برای خواندن دارد.');h.cur=nextBidder(h);h.tk=null;return{}}return applyOp(G,cu,{op:'bid',pass:1})}
  if(h.ph==='play'){const ok=legalNow(h,h.cur),sc=c=>(eff(c,h.tr)===h.tr?1000:0)+val(c);const pick=h.auto?ok[0]:ok.slice().sort((a,c)=>sc(a)-sc(c))[0];return applyOp(G,cu,{op:'play',c:pick})}
  if(h.ph==='wid'){if(!h.ext){h.ext=1;h.ds=Date.now();h.dl=h.ds+secs(G,'ext')*1000;L(G,G.P[cu].n+' '+secs(G,'ext')+' ثانیهٔ دیگر برای خواباندن و انتخاب حکم دارد.');return{}}
   const hand=h.H[h.hk],cnt={S:0,H:0,C:0,D:0};
   const disc=hand.slice().sort((a,c)=>(isJ(a)-isJ(c))||((pts(a)>0)-(pts(c)>0))||(val(a)-val(c))).slice(0,h.W);
   for(const c of hand)if(!disc.includes(c)&&!isJ(c))cnt[suitOf(c)]+=1+val(c)/100;
   const tr=SUITS.slice().sort((a,c)=>cnt[c]-cnt[a])[0];L(G,'وقت تمام شد؛ کارت‌ها و حکم خودکار انتخاب شد.');return applyOp(G,cu,{op:'disc',c:disc,tr})}
  return{noop:1}}
 if(op==='next'){if(s<0&&!isHost)return E('فقط بازیکن‌ها.');if(!h||h.ph!=='done'||G.win!=null)return E('الان نمی‌شود.');if(+b.hn!==h.id)return{};if(G.paused)return E('بازی متوقف است؛ اول «ادامهٔ بازی» را بزنید.');G.dealer=(G.dealer+1)%4;deal(G);return{}}
 if(G.st!=='play'||!h)return E('بازی شروع نشده.');
 if(G.paused&&['bid','disc','play'].includes(op))return E('بازی متوقف است؛ اول «ادامهٔ بازی» را بزنید.');
 if(s<0)return E('شما سر میز نیستید.');
 if(op==='bid'){if(h.ph!=='bid')return E('مرحلهٔ خواندن نیست.');if(h.cur!==s)return E('نوبت شما نیست.');
  if(b.pass){h.passed.push(s);h.bids.push([s,0])}
  else{const v=+b.v,min=h.high?h.high[1]+5:100;if(!Number.isInteger(v)||v%5||v<min||v>h.T)return E('مقدار باید از '+min+' تا '+h.T+' و مضرب ۵ باشد.');h.high=[s,v];h.bids.push([s,v])}
  if(h.passed.length===4){L(G,'همه پاس دادند؛ ورق‌ها دوباره پخش شد.');G.dealer=(G.dealer+1)%4;deal(G);return{}}
  if(h.high&&(h.passed.length===3||h.high[1]===h.T)){h.hk=h.high[0];h.bid=h.high[1];h.ph='wid';h.cur=h.hk;h.H[h.hk]=h.H[h.hk].concat(h.wid);return{}}
  h.cur=nextBidder(h);return{}}
 if(op==='disc'){if(h.ph!=='wid'||s!==h.hk)return E('الان نوبت خوابیدن کارت نیست.');
  const cs=Array.isArray(b.c)?b.c.map(String):[];if(new Set(cs).size!==h.W||cs.length!==h.W)return E('دقیقاً '+h.W+' کارت انتخاب کنید.');
  if(!cs.every(c=>h.H[s].includes(c)))return E('کارت‌ها درست نیستند.');if(!SUITS.includes(b.tr))return E('حکم را انتخاب کنید.');if(!h.H[s].some(c=>suitOf(c)===b.tr&&!cs.includes(c)))return E('همهٔ حکم‌ها را نمی‌شود خواباند؛ دست‌کم یک '+SN[b.tr]+' نگه دارید.');
  h.H[s]=h.H[s].filter(c=>!cs.includes(c));h.disc=cs;h.tr=b.tr;h.ph='play';h.cur=h.hk;L(G,G.P[uid].n+' با '+h.bid+' حاکم شد؛ حکم '+SN[h.tr]+'.');return{}}
 if(op==='play'){if(h.ph!=='play')return E('مرحلهٔ بازی نیست.');if(h.cur!==s)return E('نوبت شما نیست.');const c=String(b.c);
  if(!h.H[s].includes(c))return E('این کارت دست شما نیست.');if(!legalNow(h,s).includes(c))return E(opening(h)?(isJ(c)?'اولین کارت را نمی‌شود با جوکر شروع کرد.':'حاکم باید اولین کارت را از حکم بازی کند.'):'باید هم‌خال بازی کنید.');
  h.H[s]=h.H[s].filter(x=>x!==c);h.trick.push([s,c]);if(h.pl)h.pl.push([s,c]);
  if(h.trick.length<4){h.cur=(s+1)%4;return{}}
  const w=trickWinner(h.trick,h.tr),t=team(w);h.tw[t]++;h.won[t].push(...h.trick.map(x=>x[1]));h.last={t:h.trick,w,at:Date.now(),k:h.tw[0]+h.tw[1]};h.trick=[];h.cur=w;
  if(h.tw[0]+h.tw[1]===12)endHand(G);return{}}
 return E('دستور ناشناخته.')}

function turnKey(h){return h?[h.id,h.ph,h.cur,h.bids.length,h.trick.length,h.tw[0]+h.tw[1]].join('|'):''}
function setTimer(G){const h=G.h;if(!h||G.st!=='play')return;if(G.paused){h.dl=null;return}const k=turnKey(h);if(h.tk===k)return;h.tk=k;h.auto=0;const now=Date.now();h.ds=now;
 if(h.cur!=null&&h.ph!=='done'&&botOf(G,h.cur)){if(h.ph==='wid')h.ext=1;const lead=h.ph==='play'&&!h.trick.length;h.dl=now+(h.ph==='bid'?1500:h.ph==='wid'?3500:lead&&h.last?2900:1700);return}
 if(h.ph==='bid')h.dl=now+secs(G,'bid')*1000;
 else if(h.ph==='wid'){h.ext=0;h.dl=now+secs(G,'wid')*1000}
 else if(h.ph==='play'){const hand=h.H[h.cur],ok=legalNow(h,h.cur),lead=!h.trick.length,anim=lead&&h.last?1300:0;
  if(ok.length===1&&(!lead||hand.length===1)){h.auto=1;h.dl=now+(lead?1700:900)}else h.dl=now+secs(G,lead?'lead':'play')*1000+anim}
 else h.dl=null}
function step(G,uid,b){const mine=['bid','disc','play'].includes(b.op),r=applyOp(G,uid,b);
 /* a player who moves by hand is back: no more missed turns, and the substitute steps aside */
 if(mine&&!r.err&&G.P[uid]){delete G.P[uid].ms;if(G.P[uid].bot){setBot(G,uid,0);L(G,'👤 '+G.P[uid].n+' برگشت و خودش ادامه می‌دهد.')}}
 if(!r.err&&!r.noop)setTimer(G);return r}
function views(G){const players=Object.entries(G.P).map(([u,p])=>({u,n:p.n,s:G.seats.indexOf(u),w:p.spec?1:0,b:p.bot||0,wt:G.h&&p.wt!=null&&!G.seats.includes(u)?p.wt:null}));const h=G.h;let hp=null;
 if(h){const pt=[0,1].map(t=>h.won[t].reduce((a,c)=>a+pts(c),0)+5*h.tw[t]);
  hp={id:h.id,ph:h.ph,W:h.W,T:h.T,cnt:h.H.map(x=>x.length),bids:h.bids,passed:h.passed,sk:h.sk||[],cur:h.cur,high:h.high,hk:h.hk,bid:h.bid,tr:h.tr,trick:h.trick,last:h.last,tw:h.tw,pt,res:h.res,dl:h.dl||null,ds:h.ds||null,ext:h.ext||0,auto:h.auto||0,disc:h.ph==='done'?h.disc:null,at:h.at}}
 const pub={host:G.host,st:G.st,set:G.set,players,seats:G.seats,req:G.req.map(r=>({u:r.u,n:r.n})),sc:G.sc,hist:G.hist,dealer:G.dealer,h:hp,log:G.log.slice(0,15),win:G.win,paused:G.paused||0,sub:G.sub||0};
 const priv={};for(const u of Object.keys(G.P)){const s=G.seats.indexOf(u);const d={me:G.P[u].n,chat:G.chat||[]};
  if(h&&s>=0){d.hand=sortHand(h.H[s],h.tr);d.hid=h.id;if(h.ph==='wid'&&s===h.hk)d.wid=h.wid;if(h.ph==='play'&&h.cur===s)d.ok=legalNow(h,s)}
  if(h&&s<0){const p=G.P[u];d.wn=p.wn==null?null:p.wn;if(p.wt!=null)d.w={s:p.wt,hand:sortHand(h.H[p.wt],h.tr),hid:h.id}}
  priv[u]=d}
 for(const u of G._rej||[])if(!priv[u])priv[u]={rej:1};
 for(const r of G.req)priv[r.u]={wait:r.n};
 return{pub,priv}}

const SB_URL=Deno.env.get('SUPABASE_URL');
const SB_KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||Deno.env.get('SUPABASE_SECRET_KEY');
const db=createClient(SB_URL,SB_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,'Content-Type':'application/json'}});
const roomCode=()=>{const al='abcdefghjkmnpqrstuvwxyz23456789',r=crypto.getRandomValues(new Uint8Array(6));return [...r].map(x=>al[x%al.length]).join('')};
/* pass for the room's voice chat (LiveKit) */
const env=k=>(Deno.env.get(k)||'').trim(),enc=t=>new TextEncoder().encode(t);
const b64u=b=>{let s='';for(const x of new Uint8Array(b))s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
async function voicePass(code,uid,name){const now=Math.floor(Date.now()/1000),body=b64u(enc(JSON.stringify({alg:'HS256',typ:'JWT'})))+'.'+b64u(enc(JSON.stringify({iss:env('LIVEKIT_API_KEY'),nbf:now-10,exp:now+21600,sub:uid,name,video:{room:'shelem-'+code,roomJoin:true,canSubscribe:true,canPublish:true,canPublishSources:['microphone'],canPublishData:false}})));
 const key=await crypto.subtle.importKey('raw',enc(env('LIVEKIT_API_SECRET')),{name:'HMAC',hash:'SHA-256'},false,['sign']);return body+'.'+b64u(await crypto.subtle.sign('HMAC',key,enc(body)))}
function diffPriv(G,priv){const out=[],ps=G._ps||{};for(const u in priv){const s=JSON.stringify(priv[u]);if(ps[u]!==s){out.push([u,priv[u]]);ps[u]=s}}
 for(const u of G._clear||[]){if(!priv[u]){out.push([u,{gone:1}]);delete ps[u]}}
 for(const u in ps){if(!priv[u]&&!(G._clear||[]).includes(u)){out.push([u,{}]);delete ps[u]}}G._clear=[];G._ps=ps;return out}
async function publish(code,ver,pub,ch){
 await Promise.all([db.from('sh_rooms').update({pub:Object.assign(pub,{v:ver}),ver,updated_at:new Date().toISOString()}).eq('id',code).lt('ver',ver),
  ch.length?db.from('sh_priv').upsert(ch.map(([uid,data])=>({room_id:code,uid,data,ver})),{onConflict:'room_id,uid'}):null]);
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:CORS});
 try{
  const jwt=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  const body=await req.json().catch(()=>({}));
  const {data:ud,error:ue}=await db.auth.getUser(jwt);
  if(ue||!ud||!ud.user)return J({err:'ورود ناموفق بود؛ صفحه را دوباره باز کنید.'},401);
  const uid=ud.user.id;
  body._ip=String(req.headers.get('cf-connecting-ip')||(req.headers.get('x-forwarded-for')||'').split(',')[0]||'').trim();
  if(body.op==='time')return J({now:Date.now()});
  if(body.op==='create'){const n=nameOk(body.name);if(!n)return J({err:'نام خود را بنویسید.'},400);
   for(let t=0;t<5;t++){const code=roomCode();const G=initG(code,uid,n);G.P[uid].fp=String(body.fp||'').replace(/[^a-z0-9]/gi,'').slice(0,40);G.P[uid].ip=String(body._ip||'').slice(0,60);if(body.joker)G.set.joker=true;L(G,n+' اتاق را ساخت.');const {pub,priv}=views(G);const ch=diffPriv(G,priv);
    const {error}=await db.from('sh_secret').insert({id:code,g:G,ver:1});if(error)continue;
    await db.from('sh_rooms').insert({id:code,pub:Object.assign(pub,{v:1}),ver:1});
    if(ch.length)await db.from('sh_priv').upsert(ch.map(([u,data])=>({room_id:code,uid:u,data,ver:1})),{onConflict:'room_id,uid'});
    return J({code})}
   return J({err:'ساخت اتاق ناموفق بود.'},500)}
  const code=String(body.room||'');if(!/^[a-z0-9]{6}$/.test(code))return J({err:'کد اتاق درست نیست.'},400);
  if(body.op==='voice'){const url=env('LIVEKIT_URL');if(!/^wss:\/\/[a-z0-9.-]+\/?$/i.test(url)||!env('LIVEKIT_API_KEY')||!env('LIVEKIT_API_SECRET'))return J({err:'کلیدهای گفتگوی صوتی در سرور کامل نیست.'});
   const {data:row}=await db.from('sh_secret').select('g').eq('id',code).maybeSingle(),me=row&&row.g&&row.g.P[uid];if(!me)return J({err:'اول وارد اتاق شوید.'});if(row.g.set.talk===false)return J({err:'گرداننده صحبت را بسته است.'});
   return J({url,token:await voicePass(code,uid,me.n)})}
  for(let t=0;t<8;t++){
   const {data:row,error:re}=await db.from('sh_secret').select('g,ver').eq('id',code).maybeSingle();
   if(re)return J({err:re.message},500);if(!row)return J({err:'این اتاق پیدا نشد.'},404);
   const G=row.g;const r=step(G,uid,body);if(r.err)return J(r,200);if(r.noop)return J({noop:1});
   const {pub,priv}=views(G);const ch=diffPriv(G,priv);const ver=row.ver+1;
   const {data:up,error:ee}=await db.from('sh_secret').update({g:G,ver,updated_at:new Date().toISOString()}).eq('id',code).eq('ver',row.ver).select('id');
   if(ee)return J({err:ee.message},500);
   if(up&&up.length){await publish(code,ver,pub,ch);return J(Object.assign(r,{pub,me:priv[uid]||{}}))}
   await new Promise(s=>setTimeout(s,40+Math.random()*120));
  }
  return J({err:'سرور شلوغ است؛ دوباره امتحان کنید.'},409);
 }catch(e){return J({err:String(e&&e.message||e)},500)}
});
