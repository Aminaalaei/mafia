/* Shelem tournament page: anyone with the link watches; the manager and scorer links carry a key after # */
const sb=window.supabase?window.supabase.createClient('https://ggsnwqzelpqdnkmjphcm.supabase.co','sb_publishable_m86xAbZyy4dFXodSJzVC8A_PC_Onbox'):null;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const fa=n=>(n<0?'−':'')+Math.abs(n).toLocaleString('fa-IR',{useGrouping:false});
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=s=>{s=String(s==null?'':s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[−–]/g,'-').replace(/[^\d-]/g,'');return /^-?\d+$/.test(s)?+s:null};
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const ID=(new URLSearchParams(location.search).get('c')||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const HERE=location.origin+location.pathname,GAME=HERE.replace(/cup\/(index\.html)?$/,'');
const PEN={3:'دوبل اگر رقیب بیشتر بگیرد',1:'همیشه یک‌برابر',2:'همیشه دوبل'},FMT={rr:'دوره‌ای',ko:'حذفی',gk:'گروهی و حذفی'};
let C=null,VER=0,ROLE='',KEY='',SK='',TAB='live',M=0,HANDS=null,F=null,BUSY=false;
function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,3800)}
async function fn(name,body){if(!sb)return{err:'اتصال برقرار نشد؛ صفحه را دوباره باز کنید.'};const bad='ارتباط با سرور برقرار نشد؛ دوباره امتحان کنید.';
 try{const {data,error}=await sb.functions.invoke(name,{body});if(error){let m=bad;try{const j=await error.context.json();if(j&&j.err)m=j.err}catch(e){}return{err:m}}return data||{}}catch(e){return{err:bad}}}
async function op(b){if(BUSY)return{err:'کمی صبر کنید…'};BUSY=true;const r=await fn('shelem-cup',Object.assign({id:ID,k:KEY},b));BUSY=false;if(r.err){toast(r.err);await load();return r}if(r.pub){if(r.h&&+b.m===M)HANDS=r.h;take(r.pub,r.ver)}return r}
async function signIn(){let {data:{session}}=await sb.auth.getSession();if(!session){const r=await sb.auth.signInAnonymously();session=r.data&&r.data.session}return !!session}
const copy=async(t,ok)=>{try{await navigator.clipboard.writeText(t);toast(ok||'لینک کپی شد.')}catch(e){prompt('کپی کنید:',t)}};
const share=(t,u)=>navigator.share?navigator.share({title:'تورنومنت شلم',text:t,url:u}).catch(()=>{}):copy(u);
const D=()=>CUP.derive(C,C.R),V=()=>CUP.view({fa,esc,teams:C.teams,multi:C.groups.length>1});

/* ---------- first page: my tournaments and the maker ---------- */
const mine=()=>LS.get('shelem-cups',{});
function keep(x){const m=mine();m[ID]=Object.assign({},m[ID],{n:C?C.name:'',t:Date.now()},x);LS.set('shelem-cups',m)}
const N=Object.assign({name:'',mode:'t',teams:[['',''],['',''],['',''],['','']],list:'',fmt:'gk',legs:1,ng:2,adv:2,third:true,tb:4,target:1165,pen:3,joker:false},LS.get('shelem-cup-draft',{}));
const names=()=>N.list.split(/[\n،,]+/).map(s=>s.trim()).filter(Boolean);
const count=()=>N.mode==='t'?N.teams.filter(t=>t[0].trim()||t[1].trim()).length:Math.floor(names().length/2);
const stp=(k,v,a,b)=>`<span class="stp"><button data-sk="${k}" data-d="-1" aria-label="کمتر" ${v<=a?'disabled':''}>−</button><b>${fa(v)}</b><button data-sk="${k}" data-d="1" aria-label="بیشتر" ${v>=b?'disabled':''}>+</button></span>`;
const seg=(k,o,v)=>`<div class="seg">${o.map(([x,t])=>`<button data-gk="${k}" data-v="${x}" class="${String(v)===String(x)?'on':''}" aria-pressed="${String(v)===String(x)}">${t}</button>`).join('')}</div>`;
function fmtHTML(){return `<div class="lbl">شکل مسابقه</div>${seg('fmt',[['rr','دوره‌ای<br><small>همه با همه</small>'],['ko','حذفی<br><small>بازنده بیرون</small>'],['gk','گروهی<br><small>بعد حذفی</small>']],N.fmt)}
 ${N.fmt==='gk'?`<div class="setrow" style="border:0"><span>تعداد گروه‌ها</span>${stp('ng',N.ng,1,16)}</div><div class="setrow"><span>صعودکننده از هر گروه</span>${stp('adv',N.adv,1,8)}</div>`:''}
 ${N.fmt!=='ko'?`<label class="setrow"><span>رفت و برگشت (هر دو تیم دو بار بازی کنند)</span><input type="checkbox" data-ck="legs" ${N.legs===2?'checked':''}></label>`:''}
 ${N.fmt!=='rr'?`<label class="setrow"><span>بازی رده‌بندی برای مقام سوم</span><input type="checkbox" data-ck="third" ${N.third?'checked':''}></label>`:''}
 <div class="setrow"><span>تعداد میزها<br><small class="mute">چند بازی هم‌زمان؟ تا ۳۰ میز</small></span>${stp('tb',N.tb,1,30)}</div><div id="calc"></div>`}
function calcBox(){const el=$('#calc');if(!el)return;const n=count(),b=n<2?{err:'دست‌کم دو تیم وارد کنید.'}:CUP.build({n,fmt:N.fmt,legs:N.legs,ng:N.ng,adv:N.adv,third:N.third,tb:N.tb});
 el.innerHTML=b.err?`<div class="calc bad">${esc(b.err)}</div>`:`<div class="calc"><b>${fa(n)} تیم · ${fa(b.matches.length)} بازی · ${fa(Math.max(...b.matches.map(m=>m.wv)))} نوبت</b>${N.mode==='l'&&names().length%2?'<br>تعداد اسم‌ها فرد است؛ یک نفر بی‌یار می‌ماند.':''}</div>`}
function teamsHTML(){return `<div class="lbl">تیم‌ها</div>${seg('mode',[['t','تیم‌ها معلوم‌اند'],['l','🎲 یارکشی تصادفی']],N.mode)}<div style="margin-top:10px">${N.mode==='t'?N.teams.map((t,i)=>`<div class="tr"><span class="mute">${fa(i+1)}</span><input type="text" data-tm="${i}" data-j="0" maxlength="24" value="${esc(t[0])}" placeholder="بازیکن اول" aria-label="بازیکن اول تیم ${fa(i+1)}"><input type="text" data-tm="${i}" data-j="1" maxlength="24" value="${esc(t[1])}" placeholder="یار او" aria-label="بازیکن دوم تیم ${fa(i+1)}"><button data-rmt="${i}" aria-label="حذف تیم ${fa(i+1)}">✕</button></div>`).join('')+`<button class="ghost full" data-addt="1" ${N.teams.length>=64?'disabled':''}>+ تیم دیگر</button>`:`<textarea id="nl" rows="8" placeholder="هر اسم در یک خط">${esc(N.list)}</textarea><p class="mute" style="font-size:13px;margin:4px 0">هر اسم را در یک خط بنویسید؛ موقع ساخت، یارها تصادفی انتخاب می‌شوند.</p>`}</div>`}
function home(){const L=Object.entries(mine()).sort((a,b)=>b[1].t-a[1].t).slice(0,12);
 $('#app').innerHTML=`${L.length?`<div class="panel"><h2>تورنومنت‌های شما</h2>${L.map(([id,x])=>`<a class="lnk" href="?c=${esc(id)}"><b>${esc(x.n||id)}</b><br><small class="mute">${x.r==='m'?'مدیر':x.r==='s'?'ثبت‌کنندهٔ امتیاز':'بیننده'} · ${new Date(x.t).toLocaleDateString('fa-IR')}</small></a>`).join('')}</div>`:''}
 <div class="panel"><h2>ساخت تورنومنت</h2><label class="mute" for="cnm">نام تورنومنت</label><input type="text" id="cnm" maxlength="50" value="${esc(N.name)}" placeholder="مثلاً جام شلم زمستان">
 ${teamsHTML()}${fmtHTML()}
 <details style="margin-top:8px"><summary>قوانین امتیاز</summary><div class="setrow" style="border:0"><span>امتیاز پایان هر بازی</span><input type="text" inputmode="numeric" id="tg" value="${fa(N.target)}"></div><div class="setrow"><span>جریمهٔ نرسیدن به خوانده</span><select id="pn" style="max-width:210px">${[3,1,2].map(k=>`<option value="${k}" ${N.pen===k?'selected':''}>${PEN[k]}</option>`).join('')}</select></div></details>
 <div class="lbl">نوع بازی</div>${seg('joker',[['false','بدون جوکر · ۱۶۵'],['true','با جوکر · ۲۰۰']],N.joker)}
 <button class="btn full" id="mk" style="min-height:56px;font-size:18px">قرعه‌کشی و ساخت تورنومنت</button></div>
 <div class="panel"><form id="jf" class="row"><input type="text" id="cc" maxlength="7" placeholder="کد ۷ حرفی تورنومنت" autocomplete="off" style="direction:ltr;flex:1"><button class="ghost">دیدن</button></form><a class="ghost full" href="${esc(GAME)}">♠ رفتن به شلم آنلاین</a></div>`;calcBox();
 $('#jf').onsubmit=e=>{e.preventDefault();const c=$('#cc').value.toLowerCase().replace(/[^a-z0-9]/g,'');if(c.length===7)location.href='?c='+c;else toast('کد ۷ حرفی را درست بنویسید.')};$('#mk').onclick=make}
const draft=()=>LS.set('shelem-cup-draft',N);
const rnd=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n,mix=a=>{for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
function cupIn(){let T;if(N.mode==='t')T=N.teams.map(t=>t.map(s=>s.trim())).filter(t=>t[0]||t[1]);else{const L=mix(names());T=[];for(let i=0;i+1<L.length;i+=2)T.push([L[i],L[i+1]])}
 return{name:N.name,teams:mix(T).map(p=>({p})),fmt:N.fmt,legs:N.legs,ng:N.ng,adv:N.adv,third:N.third,tb:N.tb,set:{target:N.target,pen:N.pen,joker:N.joker}}}
async function make(){const c=cupIn();if(c.teams.length<2){toast('دست‌کم دو تیم وارد کنید.');return}if(N.mode==='l'&&names().length%2){toast('تعداد اسم‌ها فرد است؛ یک نفر اضافه یا کم کنید.');return}
 $('#mk').disabled=true;if(!await signIn()){toast('ورود ناموفق بود؛ اینترنت را بررسی کنید.');$('#mk').disabled=false;return}const r=await fn('shelem-cup',{op:'create',cup:c});if(r.err){toast(r.err);$('#mk').disabled=false;return}
 const m=mine();m[r.id]={n:c.name||'تورنومنت شلم',t:Date.now(),k:r.mk,r:'m'};LS.set('shelem-cups',m);try{localStorage.removeItem('shelem-cup-draft')}catch(e){}location.href='?c='+r.id+'&new=1'}
document.addEventListener('input',e=>{const t=e.target;if(ID&&!t.closest('#rd'))return;if(t.id==='cnm')N.name=t.value;else if(t.id==='nl')N.list=t.value;else if(t.dataset.tm)N.teams[+t.dataset.tm][+t.dataset.j]=t.value;else if(t.id==='tg'){const v=num(t.value);if(v>=100)N.target=v}else return;draft();calcBox()});
document.addEventListener('change',e=>{const t=e.target;if(ID&&!t.closest('#rd'))return;if(t.id==='pn')N.pen=+t.value;else if(t.dataset.ck==='legs')N.legs=t.checked?2:1;else if(t.dataset.ck==='third')N.third=t.checked;else return;draft();calcBox()});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||(ID&&!b.closest('#rd')))return;const d=b.dataset;
 if(d.gk)N[d.gk]=d.gk==='joker'?d.v==='true':d.v;else if(d.sk){const [a,z]={tb:[1,30],ng:[1,16],adv:[1,8]}[d.sk];N[d.sk]=Math.max(a,Math.min(z,N[d.sk]+ +d.d))}else if(d.addt)N.teams.push(['','']);else if(d.rmt!=null)N.teams.splice(+d.rmt,1);else return;
 draft();ID?render():home();if(d.addt){const i=$$('[data-j="0"]').pop();if(i)i.focus()}});

/* ---------- the tournament ---------- */
function take(pub,ver){if(ver<VER)return;const ch=ver!==VER;VER=ver;C=pub;if(ch){render();if(M&&!$('#sh').hidden)loadHands()}}
async function load(){const {data,error}=await sb.from('cups').select('pub,ver').eq('id',ID).maybeSingle();if(error){if(!C)$('#app').innerHTML='<div class="panel"><h2>اتصال برقرار نشد</h2><p class="mute">اینترنت را بررسی کنید؛ صفحه خودش دوباره امتحان می‌کند.</p></div>';return}
 if(!data){$('#app').innerHTML='<div class="panel"><h2>این تورنومنت پیدا نشد</h2><p class="mute">لینک را دوباره از برگزارکننده بگیرید.</p><a class="btn" href="'+esc(location.pathname)+'">صفحهٔ تورنومنت‌ها</a></div>';return}take(data.pub,data.ver)}
async function sync(){if(!C||document.hidden)return;if(Object.values(C.R).some(r=>r.room&&r.s!=='done')){const r=await fn('shelem-cup',{op:'sync',id:ID});if(r.pub)take(r.pub,r.ver)}}
const can=()=>ROLE==='m'||ROLE==='s';
const LINK={v:()=>HERE+'?c='+ID,s:()=>HERE+'?c='+ID+'#k='+SK,m:()=>HERE+'?c='+ID+'#k='+KEY};
let LATE=false;
function render(){if(!C)return;const app=$('#app'),ae=document.activeElement;if(ae&&app.contains(ae)&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)&&ae.type!=='checkbox'){LATE=true;sheet();return}LATE=false;
 const d=D(),v=V(),ko=d.M.some(m=>m.k==='k'),T=[['live','میزها'],['plan','برنامه']];if(C.groups.length)T.push(['table','جدول']);if(ko)T.push(['tree','حذفی']);if(ROLE==='m')T.push(['admin','مدیریت']);if(!T.some(t=>t[0]===TAB))TAB='live';
 const sx=$('.cx-x')?$('.cx-x').scrollLeft:0;document.title=C.name;
 app.innerHTML=`<div class="panel"><h2 class="cn">${esc(C.name)}</h2><div class="mute">${FMT[C.fmt]} · ${fa(C.teams.length)} تیم · ${fa(C.tb)} میز · تا ${fa(C.set.target)}${C.set.joker?' · با جوکر':''}</div><div class="bar"><i style="width:${d.done/d.total*100}%"></i></div><div class="mute" style="font-size:13px;margin-top:4px">${fa(d.done)} از ${fa(d.total)} بازی تمام شده</div>${v.podium(d)}
 <button class="btn tq full" data-a="sv">📣 فرستادن لینک برای بیننده‌ها و بازیکن‌ها</button></div>
 <div class="tabs" role="tablist">${T.map(t=>`<button role="tab" data-tab="${t[0]}" aria-selected="${TAB===t[0]}" class="${TAB===t[0]?'on':''}">${t[1]}</button>`).join('')}</div>
 <div class="panel" id="body">${TAB==='live'?v.live(d):TAB==='plan'?v.plan(d):TAB==='table'?v.table(d,C.fmt==='gk'?C.adv:0):TAB==='tree'?v.tree(d):admin(d)}</div>
 <p class="mute" style="text-align:center;font-size:13px">${ROLE==='m'?'شما مدیر این تورنومنت هستید.':ROLE==='s'?'شما می‌توانید امتیاز ثبت کنید: روی بازی بزنید.':'نتیجه‌ها خودکار تازه می‌شوند. برای جزئیات روی هر بازی بزنید.'}</p>`;
 if($('.cx-x'))$('.cx-x').scrollLeft=sx;if(TAB==='admin')calcBox();sheet()}
document.addEventListener('focusout',()=>setTimeout(()=>{if(LATE)render()},150));
function admin(){return `<h2>لینک‌ها</h2><p class="mute" style="margin:0">لینک هر گروه را فقط برای خودشان بفرستید.</p>
 <div class="setrow" style="border:0"><span>بیننده‌ها و بازیکن‌ها<br><small class="mute">فقط دیدن</small></span><button data-a="cv">کپی</button></div>
 <div class="setrow"><span>ثبت‌کننده‌های امتیاز سر میزها<br><small class="mute">ثبت دست‌ها و ساخت اتاق آنلاین</small></span><button data-a="cs">کپی</button></div>
 <div class="setrow"><span>لینک مدیریت<br><small class="mute">برای گوشی دیگر خودتان نگه دارید؛ همهٔ اختیارها را دارد</small></span><button data-a="cm">کپی</button></div>
 <h2 style="margin-top:18px">تنظیمات</h2><div class="lbl">نام تورنومنت</div><div class="row"><input type="text" id="en" maxlength="50" value="${esc(C.name)}" class="grow" style="width:auto"><button data-a="en">ذخیره</button></div>
 <div class="setrow" style="margin-top:12px"><span>تعداد میزها<br><small class="mute">میز و نوبت بازی‌ها دوباره چیده می‌شود</small></span><span class="stp"><button data-a="tb-" ${C.tb<=1?'disabled':''} aria-label="کمتر">−</button><b>${fa(C.tb)}</b><button data-a="tb+" ${C.tb>=30?'disabled':''} aria-label="بیشتر">+</button></span></div>
 <details><summary>اصلاح نام بازیکن‌ها</summary>${C.teams.map((t,i)=>`<div class="tr"><span class="mute">${fa(i+1)}</span><input type="text" id="e${i}a" maxlength="24" value="${esc(t.p[0])}" aria-label="بازیکن اول"><input type="text" id="e${i}b" maxlength="24" value="${esc(t.p[1])}" aria-label="بازیکن دوم"><button data-a="et" data-i="${i}" aria-label="ذخیره">✓</button></div>`).join('')}</details>
 <details id="rd" ${RD?'open':''}><summary>قرعه‌کشی دوباره</summary><p class="mute" style="margin:0">تیم‌ها دوباره قرعه‌کشی می‌شوند و <b>همهٔ نتیجه‌های ثبت‌شده پاک می‌شود</b>.</p>${RD?teamsHTML()+fmtHTML():''}<button class="btn red full" data-a="rd">قرعه‌کشی دوباره</button></details>`}
let RD=false;
document.addEventListener('toggle',e=>{if(e.target.id!=='rd'||e.target.open===RD)return;RD=e.target.open;if(RD)Object.assign(N,{mode:'t',teams:C.teams.map(t=>t.p.slice()),fmt:C.fmt,legs:C.legs,ng:C.ng,adv:C.adv,third:C.third,tb:C.tb,target:C.set.target,pen:C.set.pen,joker:C.set.joker,name:C.name});render()},true);

/* ---------- one match ---------- */
async function loadHands(){const id=M,{data}=await sb.from('cup_matches').select('data').eq('cup_id',ID).eq('mid',id).maybeSingle();if(id===M){HANDS=data&&data.data&&data.data.h||[];sheet()}}
function openM(id){M=id;HANDS=null;F={p:null,bid:'',opp:'',tot:C.set.joker?200:165,k:null};$('#sh').hidden=false;document.documentElement.style.overflow='hidden';$('#shp').scrollTop=0;$('#shp')._h='';$('#shp').innerHTML='';sheet();loadHands()}
function closeM(){if($('#sh').hidden)return;M=0;$('#sh').hidden=true;document.documentElement.style.overflow='';render()}
const pv=()=>{const bid=num(F.bid),opp=num(F.opp),T=F.tot;const bad=(v,a)=>v!=null&&(v<a||v>T||v%5!==0);if(bad(bid,100))return{t:'خوانده باید مضرب ۵ و بین ۱۰۰ و '+fa(T)+' باشد.',e:1};if(bad(opp,0))return{t:'امتیاز باید مضرب ۵ و بین ۰ و '+fa(T)+' باشد.',e:1};if(F.p==null||bid==null||opp==null)return{t:''};
 const r=CUP.calc({who:F.p%2,bid,tak:T-opp,tot:T},C.set.pen),m=D().by[M];return{ok:1,t:m.na+': '+(r[0]>0?'+':'')+fa(r[0])+' · '+m.nb+': '+(r[1]>0?'+':'')+fa(r[1])}};
function pvShow(){const p=pv(),el=$('#pv');if(!el)return;el.textContent=p.t;el.className='pv'+(p.e?' neg':'');$('#hs').disabled=!p.ok||BUSY}
function sheet(){const el=$('#shp');if(!M||!C||$('#sh').hidden)return;const m=D().by[M];if(!m){closeM();return}const R=m.R,ed=can(),v=V(),H=HANDS||[],S=i=>CUP.seat(C,m,i);
 let run=[0,0];const rows=H.map((h,k)=>{const r=CUP.calc(h,C.set.pen);run=[run[0]+r[0],run[1]+r[1]];return `<tr data-k="${k}"><td>${ed&&!R.room?'✎ ':''}${fa(k+1)}</td><td>${esc(h.pn||(h.p!=null?S(h.p):''))}</td><td>${fa(h.bid)}</td><td>${fa(h.tot-h.tak)}</td>${[0,1].map(i=>`<td class="${r[i]<0?'neg':''}"><span dir="ltr">${r[i]>0?'+':''}${fa(r[i])}</span><small dir="ltr">${fa(run[i])}</small></td>`).join('')}</tr>`}).reverse().join('');
 const form=ed&&m.ready&&!(R&&(R.room||R.man))&&(F.k!=null||!(R&&R.s==='done'))&&R,n=H.length;let h=`<div class="shd"><h2>بازی ${fa(m.id)}</h2><button class="ghost" data-a="x">بستن</button></div><div class="mute" style="margin-bottom:8px">${v.where(m)} · نوبت ${fa(m.wv)} · میز ${fa(R&&R.tb||m.tb)}${R?R.s==='done'?' · تمام شد':' · زنده':''}</div>
 <div class="vs">${[0,1].map(i=>`<div class="${R&&R.s==='done'&&R.w===i?'w':''}">${R&&R.s==='done'&&R.w===i?'🏆 ':''}${esc(i?m.nb:m.na)}<b dir="ltr">${R?fa(R.t[i]):'—'}</b></div>`).join('')}</div>`;
 if(R&&R.room&&(ed||R.go))h+=`<a class="btn tq full" href="${esc(GAME)}?r=${esc(R.room)}&cup=${ID}">${R.s==='done'?'دیدن میز آنلاین':'👁 رفتن به میز آنلاین'}</a>`;
 if(R&&R.room&&ed&&R.s!=='done')h+=`<button class="ghost full" data-a="rl">📋 فرستادن لینک اتاق برای بازیکن‌ها</button><p class="cx-e">در اتاق، یارها باید روبه‌روی هم بنشینند. امتیازها خودکار به جدول می‌آیند.</p>${R.n?'<button class="ghost full" data-a="sw">⇄ امتیاز دو تیم جابه‌جاست؛ عوض کن</button>':''}`;
 if(!m.ready)h+='<p class="mute">تیم‌های این بازی بعد از تمام شدن بازی‌های قبلی معلوم می‌شوند.</p>';
 else if(!R&&ed)h+=`<div class="box"><div class="lbl">بازی چطور ثبت شود؟</div><button class="btn full" data-a="st">📝 سر میز بازی می‌کنند؛ دست‌به‌دست ثبت می‌کنم</button><button class="btn tq full" data-a="ro">🌐 آنلاین بازی می‌کنند؛ اتاق بساز</button></div>`;
 else if(!R)h+='<p class="mute">این بازی هنوز شروع نشده است.</p>';
 if(form){const dl=((R.f||0)+n)%4;h+=`<div class="box"><div class="setrow" style="border:0"><b>${F.k!=null?'اصلاح دست '+fa(F.k+1):'دست '+fa(n+1)}</b>${F.k==null?`<span class="mute">♦ پخش با <b style="color:var(--gold2)">${esc(S(dl))}</b></span>`:''}</div>
  <div class="seg">${[165,200].map(t=>`<button data-tot="${t}" class="${F.tot===t?'on':''}">${t===200?'با جوکر · ۲۰۰':'بدون جوکر · ۱۶۵'}</button>`).join('')}</div>
  <div class="lbl">حاکم این دست کیست؟</div><div class="who4">${[0,1,2,3].map(i=>`<button data-p="${i}" class="${F.p===i?'on':''}">${esc(S(i))}<small>${i%2?'تیم دوم':'تیم اول'}</small></button>`).join('')}</div>
  <div class="two"><div><label class="lbl" for="fb" style="display:block">خوانده</label><input class="big" type="text" inputmode="numeric" autocomplete="off" id="fb" value="${esc(F.bid)}" placeholder="۱۲۰"></div><div><label class="lbl" for="fo" style="display:block">تیم نخوانده گرفت</label><input class="big" type="text" inputmode="numeric" autocomplete="off" id="fo" value="${esc(F.opp)}" placeholder="۴۵"></div></div>
  <div class="pv" id="pv"></div><button class="btn full" id="hs" data-a="hs">${F.k!=null?'ذخیرهٔ اصلاح':'ثبت دست'}</button>${F.k!=null?'<button class="ghost full" data-a="hx">انصراف</button>':''}</div>`}
 if(n)h+=`<div class="box hd"><div class="lbl">دست‌ها${ed&&!R.room?' (برای اصلاح، روی دست بزنید)':''}</div><div class="cx-x"><table><thead><tr><th>#</th><th>حاکم</th><th>خواند</th><th>رقیب گرفت</th><th>${esc(m.na)}</th><th>${esc(m.nb)}</th></tr></thead><tbody>${rows}</tbody></table></div>${ed&&!R.room&&F.k==null?'<button class="ghost full" data-a="ud">برگرداندن آخرین دست</button>':''}</div>`;
 if(ed)h+=`<div class="box"><details><summary>کارهای دیگر</summary><div class="setrow" style="border:0"><span>میز</span><span class="stp"><button data-a="t-" aria-label="میز قبلی">−</button><b>${fa(R&&R.tb||m.tb)}</b><button data-a="t+" aria-label="میز بعدی">+</button></span></div>${ROLE==='m'&&m.ready?`<div class="lbl">ثبت نتیجهٔ نهایی بدون دست‌ها (یا برد فنی)</div><div class="two"><input type="text" inputmode="text" id="ma" placeholder="${esc(m.na)}" aria-label="امتیاز ${esc(m.na)}"><input type="text" id="mb" placeholder="${esc(m.nb)}" aria-label="امتیاز ${esc(m.nb)}"></div><button class="ghost full" data-a="mn">ثبت نتیجهٔ نهایی</button>`:''}${ROLE==='m'&&R?'<button class="btn red full" data-a="cl">پاک کردن نتیجهٔ این بازی</button>':''}</details></div>`;
 if(el._h===h)return;const ae=document.activeElement,id=ae&&el.contains(ae)&&ae.id,op=!!el.querySelector('details[open]'),keepV=['ma','mb'].map(i=>[i,$('#'+i)?$('#'+i).value:'']),y=el.scrollTop,sel=id&&ae.selectionStart;el._h=h;el.innerHTML=h;
 if(op&&el.querySelector('details'))el.querySelector('details').open=true;keepV.forEach(([i,x])=>{if($('#'+i))$('#'+i).value=x});if(id&&$('#'+id)){$('#'+id).focus({preventScroll:true});try{$('#'+id).setSelectionRange(sel,sel)}catch(e){}}el.scrollTop=y;pvShow()}
$('#sh').addEventListener('input',e=>{if(e.target.id==='fb')F.bid=e.target.value;else if(e.target.id==='fo')F.opp=e.target.value;else return;pvShow()});
async function makeRoom(){const nm=prompt('اسم شما در اتاق (سازندهٔ اتاق):',LS.get('shelem-name',''));if(!nm||!nm.trim())return;LS.set('shelem-name',nm.trim().slice(0,20));const plays=confirm('خودتان هم بازیکن این میز هستید؟\n\nتأیید: بله، بازی می‌کنم\nلغو: نه، فقط گرداننده‌ام');
 toast('در حال ساخت اتاق…');if(!await signIn()){toast('ورود ناموفق بود.');return}const r=await fn('shelem',{op:'create',name:nm,joker:C.set.joker});if(r.err){toast(r.err);return}const {data:{session}}=await sb.auth.getSession();
 for(const s of[{k:'target',v:C.set.target},{k:'pen',v:C.set.pen}]){const x=await fn('shelem',Object.assign({op:'set',room:r.code},s));if(x.err){toast(x.err);return}}
 if(!plays)await fn('shelem',{op:'seat',room:r.code,u:session.user.id,s:-1});
 const l=await op({op:'link',m:M,room:r.code});if(!l.err){const m=LS.get('shelem-cup-rooms',{});m[r.code]=ID;LS.set('shelem-cup-rooms',m);toast('اتاق ساخته شد؛ لینکش را برای بازیکن‌ها بفرستید.')}}
document.addEventListener('click',async e=>{if(e.target.id==='sh'){closeM();return}const t=e.target.closest('button,tr[data-k]');if(!t||!ID||!C)return;const d=t.dataset,a=d.a;
 if(d.m){openM(+d.m);return}if(d.tab){TAB=d.tab;if(document.activeElement)document.activeElement.blur();render();return}
 if(d.tot){F.tot=+d.tot;sheet();return}if(d.p!=null){F.p=+d.p;sheet();return}
 if(d.k!=null&&t.tagName==='TR'){const R=C.R[M];if(!can()||!R||R.room||R.man)return;const h=HANDS[+d.k];F={p:h.p,bid:fa(h.bid),opp:fa(h.tot-h.tak),tot:h.tot,k:+d.k};sheet();$('#shp').scrollTop=0;return}
 if(!a)return;const val=i=>$('#'+i).value.trim(),tb=C.R[M]&&C.R[M].tb||(M&&C.matches.find(x=>x.id===M)||{}).tb,n=(HANDS||[]).length;
 if(a==='x')closeM();
 else if(a==='sv')share('جدول و نتیجه‌های زندهٔ '+C.name,LINK.v());
 else if(a==='cv')copy(LINK.v());else if(a==='cs')copy(LINK.s());else if(a==='cm')copy(LINK.m());
 else if(a==='en'){if(!(await op({op:'edit',name:val('en')})).err)toast('ذخیره شد.')}
 else if(a==='et'){const i=+d.i;if(!(await op({op:'edit',team:{i,p:[val('e'+i+'a'),val('e'+i+'b')]}})).err)toast('ذخیره شد.')}
 else if(a==='tb-'||a==='tb+')op({op:'edit',tb:C.tb+(a==='tb+'?1:-1)});
 else if(a==='rd'){if(!confirm('همهٔ نتیجه‌ها پاک و تیم‌ها دوباره قرعه‌کشی شوند؟ این کار برگشت ندارد.'))return;const c=cupIn();c.name=C.name;if(!(await op({op:'redraw',cup:c})).err){RD=false;TAB='plan';render();toast('قرعه‌کشی انجام شد.')}}
 else if(a==='st')op({op:'start',m:M,f:0});else if(a==='ro')makeRoom();
 else if(a==='rl')share('میز شلم: بازی '+M+' در '+C.name,GAME+'?r='+C.R[M].room+'&cup='+ID);
 else if(a==='sw')op({op:'swap',m:M});else if(a==='hx'){F={p:null,bid:'',opp:'',tot:F.tot,k:null};sheet()}
 else if(a==='hs'){if(HANDS==null||!pv().ok)return;if(document.activeElement)document.activeElement.blur();t.disabled=true;const r=await op({op:F.k!=null?'fix':'hand',m:M,n,i:F.k,h:{p:F.p,bid:num(F.bid),opp:num(F.opp),tot:F.tot}});if(!r.err){F={p:null,bid:'',opp:'',tot:F.tot,k:null};$('#shp').scrollTop=0;const R=C.R[M];toast(R&&R.s==='done'?'🏆 بازی تمام شد؛ جدول تازه شد.':'دست ثبت شد.')}sheet();pvShow()}
 else if(a==='ud'){if(confirm('آخرین دست حذف شود؟'))op({op:'undo',m:M,n})}
 else if(a==='t-'||a==='t+')op({op:'tbl',m:M,tb:Math.max(1,Math.min(30,tb+(a==='t+'?1:-1)))});
 else if(a==='mn'){const x=num(val('ma')),y=num(val('mb'));if(x==null||y==null){toast('امتیاز هر دو تیم را بنویسید.');return}if(!(await op({op:'manual',m:M,t:[x,y]})).err){$('#ma')&&($('#ma').value='');$('#mb')&&($('#mb').value='');toast('نتیجه ثبت شد.')}}
 else if(a==='cl'){if(confirm('نتیجه و دست‌های این بازی پاک شود؟ این کار برگشت ندارد.'))op({op:'clear',m:M})}});

(async()=>{if(!sb){$('#app').innerHTML='<div class="panel"><h2>اتصال برقرار نشد</h2><p class="mute">اینترنت را بررسی کنید و صفحه را دوباره باز کنید.</p></div>';return}
 if(!ID){home();return}
 const m=(location.hash.match(/k=([a-z0-9]+)/)||[])[1],old=mine()[ID]||{};KEY=m||old.k||'';const fresh=new URLSearchParams(location.search).get('new');
 if(m||fresh)try{history.replaceState(null,'','?c='+ID)}catch(e){}
 if(KEY){const r=await fn('shelem-cup',{op:'role',id:ID,k:KEY});if(r.role){ROLE=r.role;SK=r.sk||KEY}else if(m)toast(r.err||'لینک درست نیست.');else if(old.r)ROLE=old.r}
 if(fresh&&ROLE==='m')TAB='plan';await load();if(C)keep(ROLE?{k:KEY,r:ROLE}:{});
 if(fresh)toast('تورنومنت ساخته شد؛ لینک‌ها در بخش «مدیریت» هستند.');
 sb.channel('cup-'+ID).on('postgres_changes',{event:'UPDATE',schema:'public',table:'cups',filter:'id=eq.'+ID},p=>{if(p.new&&p.new.pub)take(p.new.pub,p.new.ver)}).subscribe(s=>{const on=s==='SUBSCRIBED';$('#pill').textContent=on?'● زنده':'در حال اتصال…';$('#pill').className='pill'+(on?' on':'');if(on)load()});
 sync();setInterval(sync,12000);setInterval(()=>{if(!document.hidden)load()},45000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){load();sync()}})})();
