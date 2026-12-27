// @ts-nocheck
// Shelem tournament server (Supabase Edge Function shelem-cup).
import { createClient } from 'npm:@supabase/supabase-js@2';
/* Shelem tournament engine: draw, table schedule, standings, bracket. Shared by the cup page, the cup server and «دفتر شلم». */
const CUP=(()=>{
const GL=['الف','ب','پ','ت','ث','ج','چ','ح','خ','د','ذ','ر','ز','ژ','س','ش'];
const faN=n=>Number(n).toLocaleString('fa-IR',{useGrouping:false});
const tname=t=>t.p.filter(Boolean).join(' و ');
/* circle method: every round each team plays at most once */
function rr(n){const a=[...Array(n).keys()];if(n%2)a.push(-1);const m=a.length,out=[];
 for(let r=0;r<m-1;r++){const ps=[];for(let i=0;i<m/2;i++){const x=a[i],y=a[m-1-i];if(x>=0&&y>=0)ps.push(r%2?[y,x]:[x,y])}out.push(ps);a.splice(1,0,a.pop())}return out}
function seeds(z){let o=[0];while(o.length<z){const s=o.length*2;o=o.flatMap(x=>[x,s-1-x])}return o}
/* o:{n,fmt:'rr'|'ko'|'gk',legs,ng,adv,third,tb} -> {matches,groups} or {err} */
function build(o){const n=o.n,M=[],groups=[];let id=1;const E=err=>({err});
 if(!(n>=2&&n<=64))return E('تعداد تیم‌ها باید بین ۲ و ۶۴ باشد.');
 const league=(idx,g)=>{const R=rr(idx.length);for(let l=0;l<(o.legs===2?2:1);l++)R.forEach((ps,r)=>ps.forEach(([x,y])=>M.push({id:0,k:'g',g,r:l*R.length+r+1,a:idx[l?y:x],b:idx[l?x:y]})))};
 const knock=src=>{const q=src.length;let z=1;while(z<q)z*=2;const ord=seeds(z);let S=ord.map(s=>s<q?src[s]:null);
  /* teams of one group should not meet again in the first knockout round */
  const same=i=>S[i]&&S[i+1]&&S[i].g!=null&&S[i].g===S[i+1].g;
  for(let i=0;i<z;i+=2)if(same(i))for(let j=0;j<z;j+=2){if(j===i||!S[j]||!S[j+1])continue;[S[i+1],S[j+1]]=[S[j+1],S[i+1]];if(!same(i)&&!same(j))break;[S[i+1],S[j+1]]=[S[j+1],S[i+1]]}
  let r=1;while(S.length>1){const nx=[],made=[];for(let i=0;i<S.length;i+=2){const a=S[i],b=S[i+1];if(a==null||b==null){nx.push(a==null?b:a);continue}
    const m={id:id++,k:'k',r,z:S.length,a,b};made.push(m);nx.push({w:m.id})}
   if(S.length===4&&o.third&&made.length===2){M.push(...made);M.push({id:id++,k:'k',r:r+1,z:2,th:1,a:{l:made[0].id},b:{l:made[1].id}})}else M.push(...made);
   S=nx;r++}M[M.length-1].fin=1};
 if(o.fmt==='ko')knock([...Array(n).keys()]);
 else{const ng=o.fmt==='gk'?o.ng:1;if(!(ng>=1&&ng<=16))return E('تعداد گروه‌ها درست نیست.');if(Math.floor(n/ng)<2)return E('در هر گروه باید دست‌کم ۲ تیم باشد.');
  for(let g=0;g<ng;g++)groups.push([]);for(let i=0;i<n;i++){const c=Math.floor(i/ng),p=i%ng;groups[c%2?ng-1-p:p].push(i)}
  groups.forEach((t,g)=>league(t,g));M.sort((x,y)=>x.r-y.r||x.g-y.g);M.forEach(m=>m.id=id++);
  if(o.fmt==='gk'){if(!(o.adv>=1)||o.adv>Math.floor(n/ng))return E('تعداد صعودکننده از هر گروه از تعداد تیم‌های گروه بیشتر است.');if(ng*o.adv<2)return E('برای مرحلهٔ حذفی دست‌کم ۲ تیم باید صعود کند.');
   const src=[];for(let p=1;p<=o.adv;p++)for(let g=0;g<ng;g++)src.push({g,p});knock(src)}}
 if(M.length>400)return E('این ترکیب '+faN(M.length)+' بازی می‌شود که زیاد است؛ گروه بیشتر یا حالت حذفی را انتخاب کنید.');
 plan(M,o.tb);return{matches:M,groups}}
/* turns (wv) and tables (tb): every table busy, nobody at two tables at once, a match only after those it waits for */
function plan(M,tb){tb=Math.max(1,Math.min(30,tb||1));const use={},busy={},wv={};const gEnd=g=>Math.max(0,...M.filter(m=>m.k==='g'&&m.g===g).map(m=>wv[m.id]||0));
 for(const m of M){let w=1;for(const s of[m.a,m.b])if(typeof s==='object')w=Math.max(w,(s.g!=null?gEnd(s.g):wv[s.w||s.l])+1);const T=[m.a,m.b].filter(x=>typeof x==='number');
  while((use[w]||0)>=tb||T.some(t=>busy[w+'-'+t]))w++;use[w]=(use[w]||0)+1;T.forEach(t=>busy[w+'-'+t]=1);wv[m.id]=w;m.wv=w;m.tb=use[w]}
 return M}
const roundName=m=>m.th?'رده‌بندی (مقام سوم)':m.z===2?'فینال':m.z===4?'نیمه‌نهایی':m.z===8?'یک‌چهارم نهایی':m.z===16?'یک‌هشتم نهایی':m.z===32?'یک‌شانزدهم نهایی':'دور '+faN(m.r);
/* everything shown is worked out from the draw and the results */
function derive(c,R){R=R||{};const by={},M=[];const groups=(c.groups||[]).map(t=>({t,rows:t.map(i=>({i,p:0,w:0,d:0,l:0,f:0,a:0,pts:0})),left:0}));
 const lab=s=>s==null?'؟':typeof s==='number'?tname(c.teams[s]):s.g!=null?'تیم '+faN(s.p)+' گروه '+GL[s.g]:(s.w?'برندهٔ':'بازندهٔ')+' بازی '+faN(s.w||s.l);
 const get=s=>{if(typeof s==='number')return s;if(s.g!=null){const G=groups[s.g];return G.left?null:G.rows[s.p-1].i}const m=by[s.w||s.l];if(!m||!m.R||m.R.s!=='done'||m.R.w<0)return null;return(m.R.w===0)===!!s.w?m.A:m.B};
 let sorted=false;const sortG=()=>{if(sorted)return;sorted=true;groups.forEach(G=>G.rows.sort((x,y)=>y.pts-x.pts||(y.f-y.a)-(x.f-x.a)||y.f-x.f||x.i-y.i))};
 for(const m0 of c.matches){const m=Object.assign({},m0,{R:R[m0.id]||null});if(m.k==='k')sortG();m.A=get(m.a);m.B=get(m.b);m.na=m.A==null?lab(m.a):tname(c.teams[m.A]);m.nb=m.B==null?lab(m.b):tname(c.teams[m.B]);m.ready=m.A!=null&&m.B!=null;by[m.id]=m;M.push(m);
  if(m.k==='g'){const G=groups[m.g];if(!m.R||m.R.s!=='done'){G.left++;continue}const x=G.rows.find(r=>r.i===m.A),y=G.rows.find(r=>r.i===m.B),t=m.R.t;x.p++;y.p++;x.f+=t[0];x.a+=t[1];y.f+=t[1];y.a+=t[0];
   if(m.R.w===0){x.w++;x.pts+=2;y.l++}else if(m.R.w===1){y.w++;y.pts+=2;x.l++}else{x.d++;y.d++;x.pts++;y.pts++}}}
 sortG();const done=M.filter(m=>m.R&&m.R.s==='done').length;let pod=[];const fin=M.find(m=>m.fin&&m.k==='k'),th=M.find(m=>m.th);
 if(fin){if(fin.R&&fin.R.s==='done'&&fin.R.w>=0){pod=fin.R.w?[fin.B,fin.A]:[fin.A,fin.B];if(th&&th.R&&th.R.s==='done'&&th.R.w>=0)pod.push(th.R.w?th.B:th.A)}}
 else if(M.length&&done===M.length)pod=groups[0].rows.slice(0,3).map(r=>r.i);
 return{M,by,groups,done,total:M.length,pod}}
/* house rules, the same as the online table and the notebook */
function calc(h,pen){const T=h.tot,opp=T-h.tak,r=[0,0],o=1-h.who;if(h.tak===T)r[h.who]=2*T;else if(h.tak>=h.bid){r[h.who]=h.tak;r[o]=opp}else{r[h.who]=-h.bid*(pen===2||(pen===3&&opp>h.tak)||h.bid===T?2:1);r[o]=opp}return r}
const over=(t,T)=>Math.max(t[0],t[1])>=T||Math.abs(t[0]-t[1])>=T;
/* running result of a match; a knockout match cannot end level */
function sum(hands,set,ko){let t=[0,0];for(const h of hands){const r=calc(h,set.pen);t=[t[0]+r[0],t[1]+r[1]]}
 const e=hands.length&&over(t,set.target)&&!(ko&&t[0]===t[1]);return{t,n:hands.length,s:e?'done':'live',w:e?(t[0]===t[1]?-1:t[0]>t[1]?0:1):null}}
const seat=(c,m,i)=>{const T=c.teams[i%2?m.B:m.A];return T&&(T.p[i>>1]||T.p[0])||'؟'};

/* ---------- views (strings; u = {fa,esc,mark}) ---------- */
const view=u=>{const {fa,esc}=u;
 const side=(m,i)=>{const R=m.R,w=R&&R.s==='done'&&R.w===i,T=i?m.B:m.A;return `<span class="cx-t ${w?'win':''} ${T==null?'tbd':''}"><span>${w?'🏆 ':''}${esc(i?m.nb:m.na)}</span><b dir="ltr">${R?fa(R.t[i]):''}</b></span>`};
 const tag=m=>{const R=m.R;return R?R.s==='done'?'<i class="cx-s done">تمام شد</i>':`<i class="cx-s live">● زنده · ${fa(R.n)} دست</i>`:m.ready?'<i class="cx-s">آمادهٔ شروع</i>':'<i class="cx-s off">منتظر نتیجه</i>'};
 const where=m=>m.k==='k'?roundName(m):(u.multi?'گروه '+GL[m.g]+' · ':'')+'دور '+fa(m.r);
 const match=(m,short)=>`<button class="cx-m ${m.R&&m.R.s==='live'?'live':''}" data-m="${m.id}"><span class="cx-h"><span>بازی ${fa(m.id)}${short?'':' · '+where(m)} · میز ${fa(m.R&&m.R.tb||m.tb)}</span>${tag(m)}</span>${side(m,0)}${side(m,1)}</button>`;
 return{match,where,
  live:d=>{const L=d.M.filter(m=>m.R&&m.R.s==='live').sort((a,b)=>(a.R.tb||a.tb)-(b.R.tb||b.tb)),N=d.M.filter(m=>!m.R&&m.ready).sort((a,b)=>a.wv-b.wv||a.tb-b.tb).slice(0,8);
   return `<h3 class="cx-c">الان روی میزها</h3>${L.length?`<div class="cx-g">${L.map(m=>match(m)).join('')}</div>`:'<p class="cx-e">الان هیچ میزی در حال بازی نیست.</p>'}${N.length?`<h3 class="cx-c">بازی‌های بعدی</h3><div class="cx-g">${N.map(m=>match(m)).join('')}</div>`:''}`},
  plan:d=>{const W={};d.M.forEach(m=>(W[m.wv]=W[m.wv]||[]).push(m));return Object.keys(W).map(w=>`<h3 class="cx-c">نوبت ${fa(+w)}</h3><div class="cx-g">${W[w].map(m=>match(m)).join('')}</div>`).join('')},
  table:(d,adv)=>d.groups.map((G,g)=>`${d.groups.length>1?`<h3 class="cx-c">گروه ${GL[g]}</h3>`:''}<div class="cx-x"><table class="cx-tb"><thead><tr><th>#</th><th>تیم</th><th>امتیاز</th><th>بازی</th><th>برد</th><th>باخت</th><th>تفاضل</th><th>مساوی</th></tr></thead><tbody>${G.rows.map((r,k)=>{const f=r.f-r.a;return `<tr class="${adv&&k<adv?'up':''}"><td>${fa(k+1)}</td><td class="nm">${esc(tname(u.teams[r.i]))}</td><td><b>${fa(r.pts)}</b></td><td>${fa(r.p)}</td><td>${fa(r.w)}</td><td>${fa(r.l)}</td><td dir="ltr">${fa(f)}</td><td>${fa(r.d)}</td></tr>`}).join('')}</tbody></table></div>`).join('')+`<p class="cx-e">هر برد ۲ امتیاز و مساوی ۱ امتیاز دارد. در امتیاز برابر، تفاضل و بعد مجموع امتیازهای شلم تعیین‌کننده است.${adv?' تیم‌های رنگی صعود می‌کنند.':''}</p>`,
  tree:d=>{const K=d.M.filter(m=>m.k==='k'),C={};K.filter(m=>!m.th).forEach(m=>(C[m.r]=C[m.r]||[]).push(m));const th=K.find(m=>m.th);
   return `<div class="cx-x"><div class="cx-k">${Object.values(C).map(L=>`<div class="cx-col"><h3 class="cx-c">${roundName(L[0])}</h3><div class="cx-cb">${L.map(m=>match(m,1)).join('')}</div></div>`).join('')}</div></div>${th?`<h3 class="cx-c">${roundName(th)}</h3><div class="cx-g">${match(th,1)}</div>`:''}`},
  podium:d=>d.pod.length?`<div class="cx-p"><div class="cx-cup">🏆</div><b>${esc(tname(u.teams[d.pod[0]]))}</b><span>قهرمان تورنومنت</span>${d.pod[1]!=null?`<small>🥈 ${esc(tname(u.teams[d.pod[1]]))}${d.pod[2]!=null?' · 🥉 '+esc(tname(u.teams[d.pod[2]])):''}</small>`:''}</div>`:''}};
return{GL,tname,build,plan,derive,calc,over,sum,seat,roundName,view}})();
/* tournament operations; S = {c: public state, H: hands of the match in question} */
const clean=(s,n)=>String(s==null?'':s).replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const E=m=>({err:m});
const int=(v,a,b,d)=>{v=Math.round(+v);return v>=a&&v<=b?v:d};
function teamsOf(L){if(!Array.isArray(L))return null;const T=L.map(t=>({p:[clean(t&&t.p&&t.p[0],24),clean(t&&t.p&&t.p[1],24)]}));for(const t of T)if(!t.p[0]&&t.p[1])t.p=[t.p[1],''];return T.every(t=>t.p[0])?T:null}
const rules=(s,o)=>{s=s||{};return{target:Math.round(int(s.target,100,20000,o.target)/5)*5,pen:[1,2,3].includes(+s.pen)?+s.pen:o.pen,joker:s.joker==null?o.joker:!!s.joker}};
function newCup(b){const teams=teamsOf(b.teams);if(!teams)return E('نام همهٔ تیم‌ها را بنویسید.');const nm=teams.map(CUP.tname);if(new Set(nm).size!==nm.length)return E('دو تیم نام یکسان دارند.');
 const o={n:teams.length,fmt:['rr','ko','gk'].includes(b.fmt)?b.fmt:'rr',legs:b.legs===2?2:1,ng:int(b.ng,1,16,2),adv:int(b.adv,1,8,2),third:!!b.third,tb:int(b.tb,1,30,4)};
 const d=CUP.build(o);if(d.err)return d;
 return{c:{name:clean(b.name,50)||'تورنومنت شلم',fmt:o.fmt,legs:o.legs,ng:o.ng,adv:o.adv,third:o.third,tb:o.tb,set:rules(b.set,{target:1165,pen:3,joker:false}),teams,matches:d.matches,groups:d.groups,R:{}}}}
/* a later match that already has a result must keep its two teams */
function guard(c,before){const a=CUP.derive(c,c.R);for(const m of a.M){const o=before.by[m.id];if(m.R&&(o.A!==m.A||o.B!==m.B))return 'این تغییر، تیم‌های بازی '+m.id+' را عوض می‌کند که شروع شده است. اول نتیجهٔ آن بازی را پاک کنید.'}return ''}
const tidy=(h,set)=>{const p=int(h&&h.p,0,3,-1),tot=h&&h.tot===200?200:165,bid=+(h&&h.bid),opp=+(h&&h.opp);if(p<0)return E('حاکم را انتخاب کنید.');
 if(!Number.isInteger(bid)||bid%5||bid<100||bid>tot)return E('مقدار خوانده‌شده درست نیست.');if(!Number.isInteger(opp)||opp%5||opp<0||opp>tot)return E('امتیاز تیم نخوانده درست نیست.');
 return{p,who:p%2,bid,tak:tot-opp,tot}};
/* role: 'm' manager, 's' scorer; returns {err} | {noop} | {H?: new hands of match b.m, wipe?} */
function cupOp(c,role,b,H){const op=b.op;
 if(op==='role')return{noop:1};
 if(op==='edit'){if(role!=='m')return E('فقط مدیر تورنومنت.');if(b.name!=null)c.name=clean(b.name,50)||c.name;if(b.team){const i=int(b.team.i,0,c.teams.length-1,-1),t=teamsOf([b.team]);if(i<0||!t)return E('نام تیم را بنویسید.');if(c.teams.some((x,k)=>k!==i&&CUP.tname(x)===CUP.tname(t[0])))return E('تیم دیگری همین نام را دارد.');c.teams[i]=t[0]}
  if(b.set){if(Object.keys(c.R).length&&(+b.set.target!==c.set.target||+b.set.pen!==c.set.pen))return E('بعد از شروع بازی‌ها امتیاز پایان و جریمه عوض نمی‌شود.');c.set=rules(b.set,c.set)}
  if(b.tb){const tb=int(b.tb,1,30,c.tb);if(tb!==c.tb){c.tb=tb;CUP.plan(c.matches,tb)}}return{}}
 if(op==='redraw'){if(role!=='m')return E('فقط مدیر تورنومنت.');const r=newCup(Object.assign({name:c.name,set:c.set,fmt:c.fmt,legs:c.legs,ng:c.ng,adv:c.adv,third:c.third,tb:c.tb,teams:c.teams},b.cup||{}));if(r.err)return r;for(const k in c)delete c[k];Object.assign(c,r.c);return{wipe:1}}
 const id=+b.m,before=CUP.derive(c,c.R),m=before.by[id];if(!m)return E('این بازی پیدا نشد.');const R=c.R[id],ko=m.k==='k';
 if(op==='tbl'){const t=int(b.tb,1,30,0);if(!t)return E('شمارهٔ میز درست نیست.');if(R)R.tb=t;c.matches.find(x=>x.id===id).tb=t;return{}}
 if(op==='clear'){if(role!=='m')return E('پاک کردن نتیجه فقط کار مدیر است.');if(!R)return{noop:1};delete c.R[id];const g=guard(c,before);return g?E(g):{H:[]}}
 if(!m.ready)return E('هنوز هر دو تیم این بازی معلوم نشده‌اند.');
 const put=(h,x)=>{const s=CUP.sum(h,c.set,ko);c.R[id]=Object.assign({},c.R[id]||{},s,x||{});const g=guard(c,before);return g?E(g):{H:h}};
 if(op==='start'){if(R)return{noop:1};c.R[id]={s:'live',t:[0,0],n:0,w:null,f:int(b.f,0,3,0)};return{H:[]}}
 if(op==='manual'){if(role!=='m')return E('ثبت نتیجهٔ نهایی فقط کار مدیر است.');const t=[+(b.t||[])[0],+(b.t||[])[1]];if(!t.every(v=>Number.isInteger(v)&&Math.abs(v)<=30000))return E('امتیازها را درست بنویسید.');if(ko&&t[0]===t[1])return E('بازی حذفی مساوی نمی‌شود.');
  c.R[id]=Object.assign({n:0},R||{},{s:'done',t,w:t[0]===t[1]?-1:t[0]>t[1]?0:1,man:1});const g=guard(c,before);return g?E(g):{}}
 if(op==='link'){if(R&&(R.n||R.s==='done'))return E('این بازی شروع شده است.');if(!/^[a-z0-9]{6}$/.test(String(b.room)))return E('کد اتاق درست نیست.');if(Object.values(c.R).some(r=>r.room===b.room))return E('این اتاق برای بازی دیگری است.');c.R[id]={s:'live',t:[0,0],n:0,w:null,room:b.room};return{H:[]}}
 if(op==='swap'){if(!R||!R.room)return E('این بازی اتاق آنلاین ندارد.');if(R.man)return E('نتیجه دستی ثبت شده است.');const h=(H||[]).map(x=>Object.assign({},x,{who:1-x.who}));return put(h,{sw:R.sw?0:1,swm:1})}
 if(['hand','fix','undo'].includes(op)){if(R&&R.room)return E('امتیاز این بازی خودکار از اتاق آنلاین می‌آید.');if(R&&R.man)return E('نتیجهٔ این بازی دستی ثبت شده است.');const h=(H||[]).slice();
  if(+b.n!==h.length)return E('این بازی روی گوشی دیگری جلو رفته؛ جدول تازه شد، دوباره نگاه کنید.');
  if(op==='undo'){if(!h.length)return{noop:1};h.pop();return put(h)}
  const x=tidy(b.h,c.set);if(x.err)return x;
  if(op==='hand'){if(R&&R.s==='done')return E('این بازی تمام شده است.');if(h.length>=80)return E('تعداد دست‌ها زیاد است.');h.push(x)}else{const k=int(b.i,0,h.length-1,-1);if(k<0)return E('این دست پیدا نشد.');h[k]=x}
  return put(h,R?null:{f:0})}
 return E('دستور ناشناخته.')}
/* copy an online room's score into its match; which side of the room is which team is told from the names */
const nk=s=>clean(s,24).replace(/[\s\u200c]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase();
function pullRoom(c,id,pub){const R=c.R[id];if(!R||!R.room||R.s==='done'||!pub||pub.st!=='play')return null;const before=CUP.derive(c,c.R),m=before.by[id];if(!m||!m.ready)return null;const hist=pub.hist||[];
 let sw=R.sw||0;if(!R.swm&&!R.n){const nm=(pub.seats||[]).map(u=>{const p=(pub.players||[]).find(x=>x.u===u);return p?nk(p.n):''}),A=c.teams[m.A].p.filter(Boolean).map(nk),B=c.teams[m.B].p.filter(Boolean).map(nk);
  const q=(T,s)=>[s,s+2].filter(i=>T.includes(nm[i])).length;sw=q(A,1)+q(B,0)>q(A,0)+q(B,1)?1:0}
 const h=hist.slice(0,80).map(x=>({who:(x.hk%2)^sw,pn:clean(x.hn,24),bid:x.bid,tak:x.tak,tot:x.T}));
 const rt=pub.sc||[0,0],t=sw?[rt[1],rt[0]]:[rt[0],rt[1]];let w=null;if(pub.win!=null){w=pub.win<0?-1:sw?1-pub.win:pub.win;if(w<0&&m.k==='k')w=null}
 const nx=Object.assign({},R,{t,n:hist.length,sw,go:1,s:w==null?'live':'done',w});if(JSON.stringify(nx)===JSON.stringify(R))return null;c.R[id]=nx;if(guard(c,before)){c.R[id]=R;return null}return h}
const SB_URL=Deno.env.get('SUPABASE_URL');
const SB_KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||Deno.env.get('SUPABASE_SECRET_KEY');
const db=createClient(SB_URL,SB_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,'Content-Type':'application/json'}});
const code=n=>{const al='abcdefghjkmnpqrstuvwxyz23456789';let s='';while(s.length<n)for(const x of crypto.getRandomValues(new Uint8Array(n)))if(x<248&&s.length<n)s+=al[x%31];return s};
const commit=async(id,ver,c,rows,wipe)=>{const {data,error}=await db.rpc('cup_commit',{p_id:id,p_old:ver,p_pub:c,p_rows:rows||[],p_wipe:!!wipe});if(error)throw new Error(error.message);return data===true};
const wait=()=>new Promise(s=>setTimeout(s,40+Math.random()*160));
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:CORS});
 try{
  const raw=await req.text();if(raw.length>60000)return J({err:'درخواست بزرگ است.'},413);let b;try{b=JSON.parse(raw)}catch(e){b=null}if(!b||typeof b!=='object')return J({err:'درخواست درست نیست.'},400);
  if(b.op==='create'){const {data:ud}=await db.auth.getUser((req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,''));if(!ud||!ud.user)return J({err:'ورود ناموفق بود؛ صفحه را دوباره باز کنید.'},401);
   const {count}=await db.from('cup_keys').select('id',{count:'exact',head:true}).eq('uid',ud.user.id).gte('created_at',new Date(Date.now()-864e5).toISOString());if(count>=20)return J({err:'امروز تورنومنت‌های زیادی ساخته‌اید؛ فردا دوباره امتحان کنید.'});
   const r=newCup(b.cup||{});if(r.err)return J(r);
   for(let t=0;t<5;t++){const id=code(7),mk=code(16),sk=code(12);const {error}=await db.from('cups').insert({id,pub:r.c,ver:1});if(error)continue;const {error:e2}=await db.from('cup_keys').insert({id,mk,sk,uid:ud.user.id});if(e2){await db.from('cups').delete().eq('id',id);return J({err:'ساخت تورنومنت ناموفق بود.'},500)}return J({id,mk,sk})}
   return J({err:'ساخت تورنومنت ناموفق بود.'},500)}
  const id=String(b.id||'');if(!/^[a-z0-9]{7}$/.test(id))return J({err:'کد تورنومنت درست نیست.'},400);
  let role='',sk;if(b.op!=='sync'){const {data:k}=await db.from('cup_keys').select('mk,sk').eq('id',id).maybeSingle();role=k&&b.k===k.mk?'m':k&&b.k===k.sk?'s':'';if(!role)return J({err:'لینک مدیریت یا ثبت امتیاز درست نیست.'},403);if(role==='m')sk=k.sk;if(b.op==='role')return J({role,sk})}
  for(let t=0;t<10;t++){
   const {data:row,error}=await db.from('cups').select('pub,ver').eq('id',id).maybeSingle();if(error)return J({err:error.message},500);if(!row)return J({err:'این تورنومنت پیدا نشد.'},404);const c=row.pub,rows=[];let r={};
   if(b.op==='sync'){const L=Object.keys(c.R).filter(m=>c.R[m].room&&c.R[m].s!=='done');if(!L.length)return J({noop:1});
    const {data:rs}=await db.from('sh_rooms').select('id,pub').in('id',L.map(m=>c.R[m].room));let n=0;for(const m of L){const x=(rs||[]).find(z=>z.id===c.R[m].room),h=x&&pullRoom(c,m,x.pub);if(h){rows.push([+m,{h}]);n++}}if(!n)return J({noop:1})}
   else{let H=[];if(['hand','fix','undo','swap'].includes(b.op)){const {data:x}=await db.from('cup_matches').select('data').eq('cup_id',id).eq('mid',int(b.m,1,9999,0)).maybeSingle();H=x&&x.data&&x.data.h||[]}
    if(b.op==='link'){const {data:x}=await db.from('sh_rooms').select('id').eq('id',String(b.room||'')).maybeSingle();if(!x)return J({err:'این اتاق پیدا نشد.'})}
    r=cupOp(c,role,b,H);if(r.err)return J(r);if(r.noop)return J({noop:1});if(r.H)rows.push([+b.m,{h:r.H}])}
   /* the version check makes hands and totals change together or not at all */
   if(await commit(id,row.ver,c,rows,r.wipe))return J({pub:c,ver:row.ver+1,h:r.H});await wait()}
  return J({err:'سرور شلوغ است؛ دوباره امتحان کنید.'},409);
 }catch(e){return J({err:String(e&&e.message||e)},500)}
});
