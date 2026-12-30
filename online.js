(()=>{
const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const cfg=window.CONFIG||{};
const sb=cfg.url&&cfg.key&&window.supabase?window.supabase.createClient(cfg.url,cfg.key):null;
let meta=get('sync')||{},user=null,msg='',conflict=null,timer,busy=false,rev=0;
const say=m=>{msg=m;const e=document.getElementById('syncmsg');if(e)e.textContent=m};
const empty=()=>!S.tx.length&&!S.loans.length&&!S.goals.length&&!S.stocks.length&&!S.assets.length&&!S.recur.length&&!S.debts.length&&S.worth.cash===undefined&&!Object.keys(S.budget).length;
function apply(r){put('backup_before_sync',S);for(const k in S){S[k]=r.data[k]??S[k];put(k,S[k])}meta={user:user.id,at:r.updated_at,dirty:false};put('sync',meta);editing=null;render()}
async function push(){const n=rev;const{data,error}=await sb.from('app_data').upsert({user_id:user.id,data:S,updated_at:new Date().toISOString()}).select('updated_at').single();if(error)throw error;meta={user:user.id,at:data.updated_at,dirty:n!==rev};put('sync',meta)}
async function sync(){
 if(!user||busy||conflict)return;busy=true;
 try{const{data:r,error}=await sb.from('app_data').select('data,updated_at').maybeSingle();if(error)throw error;
  const same=meta.user===user.id;
  if(!r)await push();
  else if(same&&r.updated_at===meta.at){if(meta.dirty)await push()}
  else if((same&&!meta.dirty)||empty())apply(r);
  else{conflict=r;render()}
  say(conflict?'ข้อมูลสองที่ไม่ตรงกัน เลือกด้านล่าง':'ซิงก์แล้ว '+new Date().toLocaleTimeString('th-TH'))}
 catch(e){say('ซิงก์ไม่สำเร็จ: '+e.message)}
 busy=false;if(meta.dirty&&!conflict&&navigator.onLine)later()}
function later(){clearTimeout(timer);timer=setTimeout(sync,2000)}
window.cloudChanged=()=>{rev++;meta.dirty=true;put('sync',meta);if(user)later()};
if(sb)sb.auth.onAuthStateChange((_,s)=>{const u=s?.user||null,changed=u?.id!==user?.id;user=u;if(changed){conflict=null;setTimeout(()=>{sync();render()})}});
addEventListener('online',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});

function account(){
 if(!sb)return card(h('h2',{},'☁️ ซิงก์และ AI สรุป'),h('small',{},'ยังไม่เปิดใช้ ต้องตั้งค่า Supabase'));
 const m=h('small',{id:'syncmsg'},msg);
 if(user)return card(h('h2',{},'บัญชีและซิงก์'),h('small',{},user.email),m,
  conflict?[btn('ใช้ข้อมูลบนคลาวด์',()=>{const r=conflict;conflict=null;apply(r)}),btn('ใช้ข้อมูลเครื่องนี้',async()=>{conflict=null;try{await push();say('ซิงก์แล้ว')}catch(e){say(e.message)}render()})]:btn('ซิงก์ตอนนี้',sync,'main'),
  btn('ออกจากระบบ',async()=>{await sb.auth.signOut()}));
 const em=field('email','อีเมล','email'),pw=field('pw','รหัสผ่าน (6 ตัวขึ้นไป)','password');
 const go=async fn=>{say('กำลังดำเนินการ');const{data,error}=await sb.auth[fn]({email:em.value,password:pw.value});say(error?error.message:data.session?'เข้าสู่ระบบแล้ว':'เช็กอีเมลเพื่อยืนยันบัญชี')};
 return card(h('h2',{},'บัญชีและซิงก์'),em,pw,btn('เข้าสู่ระบบ',()=>go('signInWithPassword'),'main'),btn('สมัครใหม่',()=>go('signUp')),m)}

function alerts(){
 const d=iso(),ym=d.slice(0,7),day=+d.slice(8),last=new Date(+d.slice(0,4),+d.slice(5,7),0).getDate(),out=[];
 S.loans.forEach(l=>{if(!l.due||l.paid>=l.n||S.tx.some(t=>l.id&&t.loan===l.id&&t.d.startsWith(ym)))return;const left=Math.min(l.due,last)-day;if(left<=3)out.push(l.name+(left<0?' เลยกำหนด '+(-left)+' วัน':left?' ครบกำหนดใน '+left+' วัน':' ครบกำหนดวันนี้'))});
 return out}
async function notify(){const a=alerts();if(!a.length||!('Notification'in window)||Notification.permission!=='granted'||get('notified')===iso())return;const r=await navigator.serviceWorker?.ready;r?.showNotification('สมุดเงิน',{body:a.join('\n'),icon:'icon.svg'});put('notified',iso())}
function reminders(){
 return card(h('h2',{},'🔔 แจ้งเตือน'),h('small',{},'ใส่วันที่ต้องจ่ายค่างวด'),
  S.loans.map(l=>{const i=h('input',{type:'number',min:1,max:31,value:l.due||'',placeholder:'วันที่',ariaLabel:'วันครบกำหนด '+l.name,style:'width:90px'});i.onchange=()=>{l.due=Math.min(31,Math.max(0,Math.floor(+i.value)))||0;save()};return row(l.name,i)}),
  btn('เปิดการแจ้งเตือน',async()=>{if(!('Notification'in window))return;await Notification.requestPermission();notify()},'main'))}

function slip(){
 const file=h('input',{type:'file',accept:'image/*',ariaLabel:'รูปสลิป'}),st=h('small',{},'ตรวจยอดก่อนบันทึก');
 const amt=field('a','ยอดเงิน','number'),cat=select('c',C.out.map(c=>[c,c]));
 file.onchange=async()=>{if(!file.files[0])return;st.textContent='กำลังอ่านสลิป';try{
  const{data:{text}}=await Tesseract.recognize(file.files[0],'tha+eng');
  const num='([\\d,]+\\.\\d{2})',m=text.match(new RegExp('(?:จ\\s*ํ?\\s*า?\\s*น\\s*ว\\s*น|Amount)[^\\d]{0,20}'+num,'i'));
  const all=(text.match(/[\d,]+\.\d{2}/g)||[]).map(x=>+x.replace(/,/g,'')).filter(x=>x>0);
  const v=m?+m[1].replace(/,/g,''):Math.max(0,...all);amt.value=v||'';st.textContent=v?'ตรวจยอดแล้วกดเพิ่มรายจ่าย':'อ่านยอดไม่ได้ กรอกเอง'}catch(e){st.textContent='อ่านไม่สำเร็จ กรอกเอง'}};
 return card(h('h2',{},'🧾 ลงรายการจากสลิป'),h('label',{className:'pick'},'📷 เลือกรูปสลิป',file),st,amt,cat,btn('เพิ่มรายจ่าย',()=>{if(!(+amt.value>0))return;S.tx.unshift({type:'out',amt:+amt.value,cat:cat.value,d:iso()});save()},'main'))}

function ai(){
 const out=h('p',{style:'white-space:pre-wrap'},''),b=btn('สรุปเดือนนี้',async()=>{
  if(!user){out.textContent='เข้าสู่ระบบก่อน';return}b.disabled=true;out.textContent='กำลังสรุป';
  const month={};S.tx.filter(t=>t.d.startsWith(iso().slice(0,7))).forEach(t=>{const k=(t.type==='in'?'รายรับ ':'รายจ่าย ')+t.cat;month[k]=(month[k]||0)+t.amt});
  const{data,error}=await sb.functions.invoke('summary',{body:{month,budget:{}}});
  out.textContent=error?'สรุปไม่สำเร็จ ตรวจการตั้งค่าฟังก์ชัน summary':data.text;b.disabled=false},'main');
 return card(h('h2',{},'AI สรุปการใช้เงิน'),h('small',{},'ส่งเฉพาะยอดรวมตามหมวด'),b,out)}

function fx(){
 const out=h('div',{});
 const load=async()=>{out.textContent='กำลังโหลด';const rows=[];let date='';try{for(const c of['USD','EUR','JPY','CNY']){const r=await(await fetch('https://api.frankfurter.dev/v1/latest?base='+c+'&symbols=THB')).json();date=r.date;rows.push(row(c==='JPY'?'100 JPY':'1 '+c,money(r.rates.THB*(c==='JPY'?100:1))))}out.replaceChildren(...rows,h('small',{},'อัตราอ้างอิง ณ '+date))}catch(e){out.textContent='โหลดไม่สำเร็จ'}};
 return card(h('h2',{},'💱 อัตราแลกเปลี่ยน'),btn('ดูอัตราล่าสุด',load),out)}

let fetching=false,edited=0,fetchedAt=0;
addEventListener('input',()=>edited=Date.now());
addEventListener('submit',()=>{edited=0;setTimeout(()=>autoPrices())});
function stockPrices(){
 const url=h('input',{type:'url',value:cfg.stockUrl||get('stockUrl')||'',placeholder:'ลิงก์ /exec?token=รหัสลับ',ariaLabel:'ลิงก์สคริปต์ Google Sheets',style:'width:100%'}),st=h('small',{},get('stockAt')?'อัปเดตอัตโนมัติทุก 5 นาที · ล่าสุด '+get('stockAt'):'อัปเดตอัตโนมัติทุก 5 นาที');
 url.onchange=()=>put('stockUrl',url.value.trim());
 const b=btn('อัปเดตราคา',async()=>{
  if(!url.value||!S.stocks.length){st.textContent=url.value?'บันทึกหุ้นอย่างน้อยหนึ่งตัวก่อน':'ใส่ลิงก์สคริปต์ก่อน';return}
  if(fetching)return;fetching=true;fetchedAt=Date.now();b.disabled=true;st.textContent='กำลังดึงราคา';
  try{const u=new URL(url.value.trim());u.searchParams.set('symbols',S.stocks.map(s=>s.sym).join(','));
   const r=await(await fetch(u)).json();if(r.error)throw new Error(r.error);
   const d=iso(),miss=[],before=JSON.stringify(S.stocks);
   S.stocks.forEach(s=>{const p=r.prices[s.sym];if(!p){miss.push(s.sym);return}s.hist=[...(s.hist||[{d:'ก่อนหน้า',p:s.p}]).filter(x=>x.d!==d),{d,p}].slice(-60);s.p=p;const i=r.info?.[s.sym];if(i){if(i.div>0)s.v=i.div;s.ccy=i.ccy;s.rate=i.rate;s.native=i.native;s.h52=i.high;s.l52=i.low;s.closes=i.closes;s.dates=i.dates;for(const k of ['e','b','de','g','ep','ea','ny','loss','ocf','ni','fcf','dp','dyr','liq','vol','dd','divs'])if(i[k]!=null)s[k]=i[k];s.asof=i.asof}});
   put('stockAt',new Date().toLocaleTimeString('th-TH'));
   if(b.dataset.quiet){if(JSON.stringify(S.stocks)!==before){try{localStorage.setItem('stocks',JSON.stringify(S.stocks))}catch(e){}window.cloudChanged?.();if(!document.activeElement?.matches('input,select,textarea'))render()}}else{save();alert(miss.length?'ไม่พบราคา: '+miss.join(', '):'อัปเดตราคาแล้ว')}}
  catch(e){st.textContent='ดึงราคาไม่สำเร็จ: '+e.message}
  fetching=false;b.disabled=false},'main');
 return card(h('h2',{},'ราคาจาก Google Sheets'),cfg.stockUrl?'':url,h('small',{},'หุ้นต่างประเทศใส่ US:AAPL, HK:0700 หรือ JP:7203 · ราคาแปลงเป็นบาท'),b,st)}
const stockPage=PAGES['วิเคราะห์หุ้น'];
let range='1Y';
function priceChart(s){
 const box=h('div',{}),n=s.closes?.length||0,dated=s.dates?.length===n;
 // สคริปต์ Google Sheets รุ่นเก่าส่งราคารายสัปดาห์แบบไม่มีวันที่
 const all=(s.closes||[]).map((v,i)=>({v:+v,d:dated?s.dates[i]:'',label:dated?thDate(s.dates[i]):i===n-1?'ล่าสุด':(n-1-i)+' สัปดาห์ก่อน'}));
 const R=[['1W','1 สัปดาห์',7,0],['1M','1 เดือน',31,5],['3M','3 เดือน',92,14],['6M','6 เดือน',183,27],['1Y','1 ปี',366,0]].filter(r=>dated||r[0]!=='1W');
 const draw=()=>{const r=R.find(x=>x[0]===range)||R.at(-1);
  let pts=all;
  if(dated){const from=new Date(Date.parse(all.at(-1).d)-r[2]*864e5).toISOString().slice(0,10);pts=all.filter(p=>p.d>=from)}else if(r[3])pts=all.slice(-r[3]);
  const refs=[];if(s.c>0)refs.push({v:s.c,name:'ต้นทุนเฉลี่ย',color:'#8b6fd6'});if(s.t>0)refs.push({v:s.t,name:'ราคาที่อยากซื้อ',color:'#e8a013'});
  const seg=h('div',{className:'subs',style:'margin-top:8px'},R.map(x=>btn(x[1],()=>{range=x[0];draw()},x===r?'on':'')));
  box.replaceChildren(lineChart(pts,refs,'กราฟราคา '+s.sym+' '+r[1]),seg)};
 if(n>1)draw();else box.append(h('small',{},'ยังไม่มีข้อมูลกราฟ กดอัปเดตราคาด้านบน'));
 const gain=s.c>0&&s.q>0?(s.p-s.c)*s.q:null;
 return card(h('h2',{},'📈 กราฟ '+s.sym),box,
  gain===null?h('small',{},'ใส่ต้นทุนและจำนวนหุ้น แล้วกดคำนวณ'):row((gain>0?'🟢 กำไร':gain<0?'🔴 ขาดทุน':'เท่าทุน')+' '+Math.abs((s.p-s.c)/s.c*100).toFixed(2)+'%',(gain>0?'+':'')+money(Math.round(gain*100)/100)),
  s.h52?row('สูง/ต่ำ 52 สัปดาห์',s.h52+' / '+s.l52):'',s.v?row('ปันผลรวม 1 ปี',money(s.v)):'',s.ccy&&s.ccy!=='THB'?row('ราคาตลาด',s.native+' '+s.ccy+' × '+s.rate.toFixed(4)):'',s.asof?h('small',{},'งบการเงินรอบ '+s.asof):'')}
// สัญญาณเทคนิคจากราคาปิดรายวัน
const sma=(a,n)=>a.length<n?null:a.slice(-n).reduce((x,y)=>x+y,0)/n;
// EMA เริ่มจากค่าเฉลี่ย n ตัวแรก
const ema=(a,n)=>{if(a.length<n)return[];const out=[a.slice(0,n).reduce((x,y)=>x+y,0)/n];for(const v of a.slice(n))out.push(out.at(-1)+(v-out.at(-1))*2/(n+1));return out};
// RSI แบบ Wilder
function rsi(a,n=14){if(a.length<=n)return null;let up=0,down=0;
 for(let i=1;i<a.length;i++){const d=a[i]-a[i-1],g=Math.max(d,0),l=Math.max(-d,0);
  if(i<=n){up+=g/n;down+=l/n}else{up=(up*(n-1)+g)/n;down=(down*(n-1)+l)/n}}
 return down?100-100/(1+up/down):up?100:50}
function macd(a){const fast=ema(a,12),slow=ema(a,26),line=slow.map((v,i)=>fast[i+14]-v),sig=ema(line,9);
 return sig.length?{line:line.at(-1),sig:sig.at(-1)}:null}
function technical(s){
 const c=(s.closes||[]).map(Number);
 if(!c.length||s.dates?.length!==c.length)return card(h('h2',{},'📊 สัญญาณเทคนิค'),h('small',{},'ยังไม่มีราคารายวัน กดอัปเดตราคาด้านบน'));
 const last=c.at(-1),s50=sma(c,50),s200=sma(c,200),r=rsi(c),m=macd(c);
 // นับเฉพาะข้อที่มีข้อมูล: true = บวก
 const marks=[s50===null?null:last>s50,s200===null?null:last>s200,s50===null||s200===null?null:s50>s200,m?m.line>m.sig:null].filter(x=>x!==null);
 const ok=marks.filter(Boolean).length,n=marks.length,q=n?ok/n:0;
 const word=!n?'ข้อมูลไม่พอ':q===1?'แข็งแรง':q>.5?'ค่อนข้างแข็งแรง':q===.5?'ก้ำกึ่ง':q>0?'ค่อนข้างอ่อนแรง':'อ่อนแรง';
 const color=!n?'var(--mute)':q>.5?'var(--ok)':q===.5?'var(--top)':'#e5737a';
 const above=[s50,s200].filter(v=>v!==null&&last<=v);
 const watch=r!==null&&r>70?'RSI สูง ระวังราคาพักตัว':r!==null&&r<30?'RSI ต่ำ ถูกขายมาก แต่ยังอาจลงต่อได้':above.length?'จับตา: ราคากลับขึ้นเหนือ '+Math.max(...above).toFixed(2):m&&m.line<=m.sig?'จับตา: MACD ตัดขึ้นเหนือ Signal':s50!==null?'จับตา: ราคายังยืนเหนือ '+s50.toFixed(2)+' ได้ไหม':'';
 const sum=h('div',{},h('small',{},'สรุปสัญญาณ'+(n?' · บวก '+ok+' จาก '+n:'')),h('b',{},word),h('small',{},watch));
 sum.style.cssText='display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-radius:12px;background:var(--bg);border-left:6px solid '+color;
 sum.children[1].style.fontSize='20px';
 const box=(name,value,note,good)=>{const e=h('div',{},h('small',{},name),h('b',{},value),h('small',{},note));
  e.style.cssText='display:flex;flex-direction:column;min-width:0;padding:10px 12px;border-radius:12px;border:1px solid var(--line)';
  e.children[2].style.color=good===true?'#2e8b57':good===false?'#d0505a':'var(--mute)';return e};
 const avg=(k,v)=>box('เฉลี่ย '+k+' วัน',v===null?'-':v.toFixed(2),v===null?'ข้อมูลไม่พอ':last>v?'ราคาอยู่เหนือ':last<v?'ราคาอยู่ต่ำกว่า':'ราคาเท่ากัน',v===null||last===v?null:last>v);
 const grid=h('div',{},avg(50,s50),avg(200,s200),
  box('แนวโน้ม',s50===null||s200===null?'-':s50>s200?'ขาขึ้น':s50<s200?'ขาลง':'ทรงตัว','SMA 50 เทียบ 200',s50===null||s200===null||s50===s200?null:s50>s200),
  box('MACD',m?m.line.toFixed(2):'-',!m?'ข้อมูลไม่พอ':m.line>m.sig?'เหนือ Signal':m.line<m.sig?'ต่ำกว่า Signal':'เท่า Signal',!m||m.line===m.sig?null:m.line>m.sig));
 grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0';
 const bar=h('div',{},h('span',{}));
 bar.style.cssText='position:relative;height:6px;border-radius:9px;margin:6px 0;background:linear-gradient(90deg,var(--ok) 30%,var(--line) 30% 70%,#e5737a 70%)';
 bar.firstChild.style.cssText='position:absolute;top:-3px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--ink);left:'+(r??50)+'%';
 const rs=h('div',{},h('small',{},'RSI 14 · '+(r===null?'ข้อมูลไม่พอ':r.toFixed(1)+(r>70?' ซื้อมาก':r<30?' ขายมาก':' ปกติ'))),r===null?'':bar);
 rs.style.cssText='padding:10px 12px;border-radius:12px;border:1px solid var(--line);margin-bottom:8px';
 return card(h('h2',{},'📊 สัญญาณเทคนิค '+s.sym),sum,grid,rs,h('small',{},'ราคาปิดถึง '+thDate(s.dates.at(-1))+' · ไม่ใช่คำแนะนำซื้อขาย'))}
// สแกนหุ้นจากรายชื่อที่กำหนด แยกอันดับไทยกับต่างประเทศ ด้วยเกณฑ์เดียวกับหน้าเปรียบเทียบ
const UNIVERSE=('ADVANC AOT AWC BANPU BBL BCP BCPG BDMS BEM BGRIM BH BJC BLA BTS CBG CENTEL CHG CK CKP COM7 CPALL CPF CPN CRC DELTA DOHOME EA EGCO ERW GLOBAL GPSC GULF GUNKUL HANA HMPRO ICHI IRPC ITC IVL JMART JMT KBANK KCE KKP KTB KTC LH M MAJOR MEGA MINT MTC OR OSP PLANB PRM PSL PTG PTT PTTEP PTTGC QH RATCH RCL SAWAD SCB SCC SCGP SIRI SISB SJWD SPALI SPRC STA STGT TASCO TCAP TFG THANI THCOM TIDLOR TIPH TISCO TLI TOA TOP TRUE TTA TTB TU TVO VGI WHA WHAUP AP AMATA BAM BA AAV ORI PSH SC NER SUPER '+
 '2S AAI ACE ADB AEONTS AGE AH AHC AIT AJ ALLA ALT AMANAH AMARIN AMATAV ANAN APCO APCS APURE AS ASAP ASIA ASIAN ASIMAR ASK ASP ASW AUCT AURA AYUD BAFS BBGI BCH BCT BE8 BEAUTY BEC BIZ BKI BPP BRI BROOK BRR BTG BWG CCET CCP CFRESH CGD CHASE CHAYO CHOTI CI CIMBT CIVIL CM CMAN CMR CNT COCOCO COTTO CPI CPL CPW CSC CSS CV DCC DDD DEMCO DMT DRT DUSIT EASTW ECL EE EKH EP EPG ESSO ETC FE FM FN FNS FORTH FPI FPT FSMART FTE GABLE GEL GFPT GRAMMY GYT HTC HUMAN III ILINK ILM INET INSET IP IRC IT ITD ITEL J JAS JCK JDF JR JTS KAMART KCAR KGI KSL KUMWEL LALIN LANNA LEE LHFG LHHOTEL LIT LOXLEY LPN LRH LST MALEE MATCH MATI MBAX MBK MC MCOT MCS MFC MFEC MICRO MILL ML MODERN MONO MOSHI MSC MST MTI NCH NDR NEP NETBAY NEX NKI NNCL NOBLE NRF NSL NTV NV NWR NYT OCC OGC ONEE PAP PATO PB PCC PCSGH PDG PDJ PF PG PHG PIMO PIN PJW PLAT PLUS PM PMTA POLY PORT PR9 PRAKIT PREB PRG PRI PRIME PRINC PROEN PROS PROUD PTECH PTL PYLON Q-CON QLT QTC RABBIT RBF RCI RJH RML ROCTEC ROJNA RPC RS RSP S S11 SA SABINA SAK SAM SAMART SAMTEL SAPPE SAT SAUCE SAV SAWANG SC SCAP SCCC SCM SCN SE-ED SEAFCO SEAOIL SECURE SELIC SENA SFLEX SGC SGP SHR SIAM SICT SINGER SINO SIS SITHAI SKE SKR SKY SMIT SMO SMPC SNC SNNP SO SPA SPC SPCG SPI SPVI SSC SSF SSP SSSC SST STANLY STEC STECON STPI SUC SUN SUSCO SUTHA SVI SVOA SYMC SYNEX SYNTEC TACC TAE TAKUNI TC TCC TEAM TEAMG TEGH TFM TFMAMA TGE THG THIP THRE THREL TIPCO TIGER TK TKC TKN TKS TKT TM TMD TMT TNDT TNITY TNL TNP TNR TOG TOPP TPA TPAC TPBI TPCH TPCS TPIPL TPIPP TPLAS TPOLY TPS TQM TR TRT TRU TRUBB TSC TSE TSTH TTCL TTW TVDH TVH TVT TWPC UAC UBE UBIS UEC UMI UP UPF UPOIC UTP UV UVAN VIBHA VIH VL VNG VPO WACOAL WARRIX WAVE WICE WIIK WIN WINMED WORK WP WPH XO XPG YGG YUASA ZEN ZIGA '+
 'US:AAPL US:MSFT US:GOOGL US:AMZN US:META US:NVDA US:TSLA US:AVGO US:AMD US:INTC US:QCOM US:TXN US:MU US:ORCL US:CRM US:ADBE US:CSCO US:IBM US:NFLX US:DIS US:CMCSA US:T US:VZ US:JPM US:BAC US:WFC US:C US:GS US:MS US:V US:MA US:PYPL US:AXP US:BLK US:JNJ US:PFE US:MRK US:ABBV US:LLY US:UNH US:TMO US:ABT US:BMY US:KO US:PEP US:PG US:WMT US:COST US:TGT US:HD US:LOW US:MCD US:SBUX US:NKE US:XOM US:CVX US:COP US:CAT US:DE US:BA US:HON US:GE US:UPS US:LMT US:F US:GM US:NEE US:DUK US:SO US:O '+
 'HK:0700 HK:9988 HK:3690 HK:1810 HK:0005 HK:0941 HK:1299 HK:0388 HK:2318 HK:0939 HK:1398 HK:0883 JP:7203 JP:6758 JP:9984 JP:8306 JP:9432 JP:6861 JP:7974 JP:8058 JP:4502 JP:7267');
const css=document.createElement('style');
css.textContent='.scan .seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;margin:8px 0;border-radius:99px;background:var(--bg)}.scan .seg.three{grid-template-columns:repeat(3,1fr)}.scan .seg button{border:0;background:none;padding:7px 4px;font-size:.85rem}.scan .seg button.on{background:var(--top);color:var(--on);font-weight:700}.scan .head{display:flex;justify-content:space-between;align-items:center;gap:8px}.scan .head h2{margin:0}.scan .head .main{width:auto;margin:0;padding:6px 12px;font-size:.85rem}.scan .rank{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;margin:0 0 8px;padding:10px 12px;border-radius:16px;background:var(--bg);text-align:left;white-space:normal}.scan .no{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--line);font-weight:700}.scan .r1 .no{background:#ffd54a;color:#3a2f00}.scan .r2 .no{background:#d5dbe3;color:#2d3440}.scan .r3 .no{background:#e8b48a;color:#4a2a12}.scan .rank b{font-size:1.05rem}.scan .rank small{display:block;color:var(--mute)}.scan .chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.scan .chips span{padding:1px 8px;border-radius:99px;border:1px solid var(--line);background:var(--card);font-size:.75rem}.scan .chips span.bad{border-color:#e5737a;color:#e5737a;font-weight:700}.scan .bar{display:block;height:4px;margin-top:6px;border-radius:9px;background:var(--line);overflow:hidden}.scan .bar i{display:block;height:100%;background:var(--ok)}.scan .end{text-align:right;white-space:nowrap}.scan h3{font-size:.95rem;margin:14px 0 8px}.scan details{margin:6px 0;color:var(--mute);font-size:.85rem}.scan progress{width:100%;height:8px;accent-color:var(--ok)}';
document.head.append(css);
let scanning=false,scanMsg='',done=0,total=0,area='th',kind='score';
const symbolsOf=t=>[...new Set(t.toUpperCase().split(/[\s,]+/).filter(x=>/^([A-Z]{2}:)?[A-Z0-9&.\-]{1,12}$/.test(x)))].slice(0,700);
const abroad=sym=>sym.includes(':');
function drawScan(){const old=document.getElementById('scan');if(!old)return;old.replaceWith(scanner())}
async function scan(){
 const link=cfg.stockUrl||get('stockUrl'),list=symbolsOf(UNIVERSE);
 if(scanning)return;
 if(!link){scanMsg='ใส่ลิงก์สคริปต์ก่อน';drawScan();return}
 scanning=true;done=0;total=list.length;scanMsg='';drawScan();
 const found=[],parts=[],miss=[];let next=0;
 // ใช้ข้อมูลที่สคริปต์ดึงเก็บไว้ก่อน แล้วดึงสดเฉพาะตัวที่ยังไม่มี
 let bulk={prices:{},info:{}};
 try{const u=new URL(link);u.searchParams.set('action','all');const r=await(await fetch(u)).json();if(r.prices)bulk=r}catch(e){}
 const todo=list.filter(sym=>{if(!bulk.prices[sym])return true;
  found.push({...S.stocks.find(x=>x.sym===sym),...bulk.info[sym],sym,p:bulk.prices[sym],v:bulk.info[sym].div});done++;return false});
 for(let i=0;i<todo.length;i+=10)parts.push(todo.slice(i,i+10));
 // ดึงหนึ่งชุด คืนรายชื่อตัวที่ดึงไม่ได้
 const pull=async part=>{
  try{const u=new URL(link);u.searchParams.set('symbols',part.join(','));
   const r=await(await fetch(u)).json();if(r.error)throw new Error(r.error);
   return part.filter(sym=>{if(!r.prices[sym])return true;found.push({...S.stocks.find(x=>x.sym===sym),...r.info[sym],sym,p:r.prices[sym],v:r.info[sym].div});return false})}
  catch(e){return part}};
 // ดึงพร้อมกัน 3 ชุด ให้เสร็จเร็วขึ้น
 const worker=async()=>{while(next<parts.length){const part=parts[next++];
  miss.push(...await pull(part));done+=part.length;drawScan()}};
 await Promise.all([worker(),worker(),worker()]);
 // ตัวที่พลาด ลองใหม่อีก 2 รอบ ทีละชุดเล็กและเว้นจังหวะ
 let left=miss;
 for(let round=1;round<=2&&left.length;round++){
  const again=[];
  for(let i=0;i<left.length;i+=5){
   scanMsg='ลองใหม่รอบ '+round+' · '+Math.min(i+5,left.length)+'/'+left.length;drawScan();
   await new Promise(ok=>setTimeout(ok,2000));
   again.push(...await pull(left.slice(i,i+5)))}
  left=again}
 const failed=left.length;
 // ต้องมีข้อมูลอย่างน้อย 5 เกณฑ์ กันหุ้นข้อมูลน้อยได้คะแนนสูงเกินจริง
 await fill(link,found);
 const scored=scoreStocks(found),ranked=scored.filter(x=>x.n>=5),lack=scored.filter(x=>x.n<5).map(x=>x.sym);
 const byDy=(a,b)=>(b.dy||0)-(a.dy||0);
 // หุ้นที่มีป้ายเตือนอยู่แท็บป้ายเตือนที่เดียว ไม่ซ้ำกับตามเกณฑ์และปันผล
 const lists={score:ranked.filter(x=>!warnings(x)),div:scored.filter(x=>x.dy>0&&!warnings(x)).sort(byDy),warn:scored.filter(x=>warnings(x)).sort(byDy)};
 const top=want=>Object.fromEntries(Object.entries(lists).map(([k,l])=>[k,l.filter(x=>abroad(x.sym)===want).slice(0,k==='warn'?undefined:30).map((x,i)=>{const data={...found.find(s=>s.sym===x.sym)};if(i>=10){delete data.closes;delete data.dates}return{...x,data}})]));
 if(scored.length)put('scan6',{d:iso(),th:top(false),world:top(true),count:found.length,size:list.length,lack});
 scanMsg=(scored.length?'':'ยังจัดอันดับไม่ได้ ')+(failed?'ดึงไม่สำเร็จ '+failed+' ตัว':'');
 scanning=false;drawScan()}
// เติมตัวที่ยังขาด: ลอง Yahoo ซ้ำทีละชุด แล้วใช้ Finnhub กับหุ้นอเมริกา
async function fill(link,found){
 const need=x=>x.e==null||x.b==null;
 const again=found.filter(need);
 for(let i=0;i<again.length;i+=10){
  scanMsg='ลองดึงตัวที่ขาดซ้ำ '+Math.min(i+10,again.length)+'/'+again.length;drawScan();
  const part=again.slice(i,i+10);
  try{const u=new URL(link);u.searchParams.set('symbols',part.map(x=>x.sym).join(','));
   const r=await(await fetch(u)).json();
   part.forEach(x=>Object.assign(x,r.info?.[x.sym]))}catch(e){}}
}
function scanner(){
 const saved=get('scan6'),b=btn(scanning?'กำลังสแกน':'🔄 สแกนใหม่',scan,'main');b.disabled=scanning;
 const tabs=h('div',{className:'seg'},[['th','🇹🇭 หุ้นไทย'],['world','🌏 ต่างประเทศ']].map(([k,n])=>btn(n,()=>{area=k;drawScan()},area===k?'on':'')));
  const kinds=h('div',{className:'seg three'},[['score','🏆 ตามเกณฑ์'],['div','💰 ปันผล'],['warn','⚠️ ป้ายเตือน']].map(([k,n])=>btn(n,()=>{kind=k;drawScan()},kind===k?'on':'')));
 const list=saved?.[area]?.[kind]||[];
 const rank=(x,i)=>{
  const fill=h('i',{});fill.style.width=Math.round(x.sc*100)+'%';
  const chip=(t,bad)=>h('span',{className:bad?'bad':''},t);
  return h('button',{type:'button',className:kind==='warn'?'rank':'rank r'+(i+1),onclick:()=>{
    const{div,...s}=x.data;if(!S.stocks.some(y=>y.sym===s.sym))S.stocks.push(s);pick=s.sym;save();scrollTo(0,0)}},
   h('span',{className:'no'},i+1),
   h('span',{},h('b',{},x.sym),h('small',{},money(x.data.p)),
    h('span',{className:'chips'},chip('P/E '+(x.pe?x.pe.toFixed(1):'-'),x.pe>0&&x.pe<4),chip('ปันผล '+(x.dy!=null?x.dy.toFixed(1)+'%':'-'),x.dy>12),(l=>l===null?'':chip('เสี่ยง'+['ต่ำ','กลาง','สูง'][l],l===2))(riskLevel(riskList(x.data,[]))),x.liq!=null&&x.liq<1e6?chip('สภาพคล่องต่ำ',true):''),
    kind==='score'?h('span',{className:'bar'},fill):''),
   h('span',{className:'end'},h('b',{},kind==='score'?x.ok+'/'+x.n:kind==='div'?x.dy.toFixed(1)+'%':'⚠️'),h('small',{},kind==='score'?'ผ่านเกณฑ์':kind==='div'?'ปันผล':'ควรเช็ก')))};
 // แท็บป้ายเตือนแยกตามสาเหตุ หุ้นหนึ่งตัวอยู่กลุ่มเดียว
 const hiDy=x=>x.dy>12,loPe=x=>x.pe>0&&x.pe<4,loLiq=x=>x.liq!=null&&x.liq<1e6,many=x=>hiDy(x)+loPe(x)+loLiq(x);
 // แสดง 10 ตัวก่อน ที่เหลือกดปุ่มเพื่อดู
 const all=(window.showAll||(window.showAll={}))[kind];
 let left=all?Infinity:10;
 const rows=kind!=='warn'?list.slice(0,left).map(rank):[['💰 ปันผลสูงผิดปกติ',x=>many(x)===1&&hiDy(x)],['📉 P/E ต่ำผิดปกติ',x=>many(x)===1&&loPe(x)],['💧 สภาพคล่องต่ำ',x=>many(x)===1&&loLiq(x)],['❗ เข้าหลายข้อ',x=>many(x)>1]].flatMap(([name,is])=>{
  const g=list.filter(is);const part=g.slice(0,left);left-=part.length;return part.length?[h('h3',{},name+' ('+g.length+' ตัว)'),...part.map(rank)]:[]});
 const more=list.length>10?btn(all?'ย่อเหลือ 10 ตัว ▴':'ดูเพิ่มอีก '+(list.length-10)+' ตัว ▾',()=>{window.showAll[kind]=!all;drawScan()},'main'):'';
 const progress=scanning?[h('progress',{max:total,value:done}),h('small',{},'กำลังสแกน '+done+'/'+total+' ตัว เปิดแอปค้างไว้')]:'';
 b.textContent=scanning?'กำลังสแกน':'🔄 สแกนใหม่';
 const c=card(h('div',{className:'head'},h('h2',{},'🏆 อันดับหุ้น'),b),
  h('small',{},saved?'ข้อมูลวันที่ '+thDate(saved.d)+' · สแกนได้ '+saved.count+' จาก '+saved.size+' ตัว':'ยังไม่เคยสแกน'),tabs,kinds,progress,
  h('small',{},{score:'เรียงตามจำนวนเกณฑ์ที่ผ่าน (สูงสุด 30 อันดับ)',div:'เรียงตามปันผลย้อนหลัง 1 ปี (สูงสุด 30 อันดับ)',warn:'ตัวที่ตัวเลขผิดปกติ แยกตามสาเหตุ'}[kind]),
  rows.length?rows:h('p',{},saved?'ไม่มีหุ้นในหมวดนี้':'กด "สแกนใหม่" เพื่อเริ่ม'),more,h('small',{},scanMsg),
  saved?.lack?.length?h('details',{},h('summary',{},'ข้อมูลไม่พอ '+saved.lack.length+' ตัว'),saved.lack.slice(0,30).join(', ')+(saved.lack.length>30?' …':'')+' · กรอกตัวเลขเองในฟอร์มวิเคราะห์หุ้น แล้วสแกนใหม่'):'',
  h('small',{},'คัดจากรายชื่อในแอปเท่านั้น ไม่ใช่คำแนะนำซื้อขาย'));
 c.id='scan';c.classList.add('scan');return c}
// สแกนเองวันละครั้งเมื่อเปิดแอป
setTimeout(()=>{if(navigator.onLine&&(cfg.stockUrl||get('stockUrl'))&&(get('scan6')?.d!==iso()||get('scan6')?.size!==symbolsOf(UNIVERSE).length))scan()},3000);
PAGES['วิเคราะห์หุ้น']=()=>{const[saved,...rest]=stockPage(),s=S.stocks.find(x=>x.sym===pick)||S.stocks.find(x=>x.closes?.length>1);
 return[stockPrices(),scanner(),saved,...(s?[priceChart(s),technical(s)]:[]),...rest]};

PAGES['ออนไลน์']=()=>(sb?[account(),reminders(),slip(),ai(),fx()]:[reminders(),slip(),fx(),account()]).map(c=>(c.classList.add('tool'),c));
const home=PAGES['ภาพรวม'];
PAGES['ภาพรวม']=()=>{const a=alerts();return[...(a.length?[card(h('h2',{},'ต้องดูแล'),a.map(x=>h('div',{},x)))]:[]),...home()]};
render();notify();
// ดึงราคาเอง: ตอนเปิดแอป ทุก 5 นาที และตอนกลับมาที่แอป (พักไว้ถ้าเพิ่งพิมพ์ เพื่อไม่ให้ข้อความหาย)
function autoPrices(){
 if(document.hidden||!navigator.onLine||!(cfg.stockUrl||get('stockUrl'))||!S.stocks.length||Date.now()-edited<120000)return;
 const q=stockPrices().querySelector('button');q.dataset.quiet=1;q.click()}
setTimeout(autoPrices);setInterval(autoPrices,300000);
document.addEventListener('visibilitychange',()=>{if(Date.now()-fetchedAt>60000)autoPrices()});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
