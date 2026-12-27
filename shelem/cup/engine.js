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
if(typeof module!=='undefined')module.exports=CUP;
