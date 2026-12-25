// รายการทั้งหมด · รายการประจำ · CSV · ความมั่งคั่งสุทธิ
(()=>{
const nextYm=ym=>{let[y,m]=ym.split('-').map(Number);m++;if(m>12){m=1;y++}return y+'-'+String(m).padStart(2,'0')};
const dueDate=(ym,day)=>{const[y,m]=ym.split('-').map(Number);return ym+'-'+String(Math.min(day,new Date(y,m,0).getDate())).padStart(2,'0')};
// สร้างรายการที่ถึงกำหนด รวมเดือนที่ข้ามไป
window.runRecurring=()=>{let changed=false;const today=iso();
 for(const r of S.recur){let ym=r.next;
  while(dueDate(ym,r.day)<=today){
   if(!S.tx.some(t=>t.rec===r.id+':'+ym))S.tx.unshift({type:r.type,amt:r.amt,cat:r.cat,d:dueDate(ym,r.day),name:r.name,rec:r.id+':'+ym});
   ym=nextYm(ym)}
  if(ym!==r.next){r.next=ym;changed=true}}
 if(changed)save()};

let q='',kind='',ym='',limit=50;
PAGES['รายการทั้งหมด']=()=>{
 const out=h('div',{});
 const find=()=>S.tx.filter(t=>(!kind||t.type===kind)&&(!ym||t.d.startsWith(ym))&&(!q||[t.cat,t.name,t.d,t.amt].join(' ').toLowerCase().includes(q.toLowerCase()))).sort((a,b)=>b.d.localeCompare(a.d));
 const day=d=>new Date(d+'T00:00').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit'});
 const stat=(label,v,c)=>h('div',{className:'stat '+c},h('small',{},label),h('b',{},v.toLocaleString('th-TH',{maximumFractionDigits:2})));
 const item=t=>{const[icon,...name]=t.cat.split(' ');return h('div',{className:'tx'},h('span',{className:'ico'},icon),
  h('div',{className:'info'},h('b',{},t.name||name.join(' ')),h('small',{},day(t.d))),
  h('div',{className:'end'},h('b',{className:t.type},(t.type==='in'?'+':'−')+money(t.amt)),acts(btn('แก้ไข',()=>{editing=t;tab=0;render();scrollTo(0,0)}),del(S.tx,S.tx.indexOf(t)))))};
 const draw=()=>{const a=find(),inc=sum(a.filter(t=>t.type==='in')),exp=sum(a.filter(t=>t.type==='out'));
  out.replaceChildren(h('div',{className:'stats'},stat('รายรับ',inc,'in'),stat('รายจ่าย',exp,'out'),stat('คงเหลือ',Math.round((inc-exp)*100)/100,'')),
  card(h('h2',{},'พบ '+a.length+' รายการ'),a.slice(0,limit).map(item),a.length>limit?btn('ดูเพิ่ม',()=>{limit+=50;draw()}):''))};
 const s=h('input',{type:'search',value:q,placeholder:'🔍 ค้นหารายการ',ariaLabel:'ค้นหารายการ'});s.oninput=()=>{q=s.value;limit=50;draw()};
 const seg=h('div',{className:'seg'},[['','ทั้งหมด'],['in','รายรับ'],['out','รายจ่าย']].map(([v,label])=>{const b=btn(label,()=>{kind=v;[...seg.children].forEach(x=>x.classList.toggle('main',x===b));draw()},kind===v?'main':'');return b}));
 const mo=h('input',{type:'month',value:ym,ariaLabel:'เลือกเดือน'});mo.onchange=()=>{ym=mo.value;draw()};
 draw();
 return[h('div',{className:'card filters'},s,seg,mo,btn('⬇️ ส่งออก CSV',()=>csv(find()))),out]};

function csv(list){
 // กันข้อความที่ Excel จะตีความเป็นสูตร
 const cell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
 const text='\ufeff'+[['วันที่','ประเภท','หมวด','จำนวนเงิน','ชื่อรายการ'],...list.map(t=>[t.d,t.type==='in'?'รายรับ':'รายจ่าย',t.cat,t.amt,t.name])].map(r=>r.map(cell).join(',')).join('\r\n');
 const a=h('a',{href:URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),download:'money-'+iso()+'.csv'});
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

PAGES['รายการประจำ']=()=>{
 const type=select('type',[['out','รายจ่าย'],['in','รายรับ']]),cat=select('cat',[]);
 const fill=()=>cat.replaceChildren(...C[type.value].map(c=>h('option',{},c)));type.onchange=fill;fill();
 const day=h('input',{name:'day',type:'number',min:1,max:31,required:true,placeholder:'ทุกวันที่ (1–31)',ariaLabel:'ทุกวันที่'});
 const start=h('input',{name:'start',type:'month',required:true,value:iso().slice(0,7),ariaLabel:'เริ่มเดือน'});
 const f=form('เพิ่มรายการประจำ',[field('name','ชื่อ เช่น ค่าเช่า'),type,field('amt','จำนวนเงิน','number'),cat,day,h('label',{},h('small',{},'เริ่มเดือน'),start)],v=>{
  S.recur.push({id:Date.now().toString(36),name:v.name,type:v.type,amt:+v.amt,cat:v.cat,day:+v.day,next:v.start});setTimeout(runRecurring)});
 return[...S.recur.map((r,i)=>card(row(h('h2',{},r.name),acts(del(S.recur,i))),row((r.type==='in'?'+':'−')+money(r.amt),'ทุกวันที่ '+r.day),h('small',{},r.cat+' ครั้งถัดไป '+dueDate(r.next,r.day)))),f,
  h('small',{},'รายการจะถูกลงให้เมื่อเปิดแอปในหรือหลังวันกำหนด ลบรายการประจำแล้ว รายการที่ลงไปแล้วยังอยู่')]};

PAGES['ความมั่งคั่ง']=()=>{
 const m=load('market',{gb:58300,usd:34.06,gd:'2026-12-25',ud:'2026-12-24'});
 const set=typeof S.worth.cash==='number',cash=set?Math.round((S.worth.cash+ledger()-S.worth.base)*100)/100:ledger();
 const stocks=S.stocks.reduce((a,s)=>a+(s.q||0)*(s.p||0),0);
 const asset=k=>S.assets.filter(l=>l.kind===k).reduce((a,l)=>a+l.qty*(k==='gold'?m.gb:m.usd),0);
 const gold=asset('gold'),usd=asset('usd');
 const debt=S.loans.reduce((a,l)=>a+l.per*Math.max(0,l.n-l.paid),0);
 const saved=S.goals.reduce((a,g)=>a+(g.saved||0),0);
 const i=h('input',{type:'number',step:'0.01',value:cash,inputMode:'decimal',ariaLabel:'เงินสดและเงินฝาก'});
 i.onchange=()=>{S.worth=i.value===''?{}:{cash:+i.value,base:ledger()};save()};
 const missing=S.stocks.filter(s=>!s.q).map(s=>s.sym);
 return[sumCard(row('ความมั่งคั่งสุทธิ',money(cash+stocks+gold+usd-debt))),
  card(row('เงินสดและเงินฝาก',money(cash)),row('หุ้น',money(stocks)),row('ทอง',money(gold)),row('ดอลลาร์',money(usd)),row('หนี้คงเหลือ','−'+money(debt)),h('small',{},'ราคาทอง ณ '+m.gd),
   saved?h('small',{},'เงินออมตามเป้าหมาย '+money(saved)+' ถือว่ารวมอยู่ในเงินสดและเงินฝากแล้ว'):'',
   missing.length?h('small',{},'ยังไม่ใส่จำนวนหุ้น '+missing.length+' ตัว'):''),
  h('div',{className:'card cashcard'},h('h2',{},'เงินสดและเงินฝากจริงตอนนี้'),h('label',{className:'cashbox'},h('span',{},'฿'),i),h('small',{},'กรอกครั้งเดียว แอปบวกลบให้เอง'),set?btn('ใช้ยอดคงเหลือในแอป '+money(ledger()),()=>{S.worth={};save()}):'')]};

const cfg=window.CONFIG||{};
if(!(cfg.url&&cfg.key&&window.supabase))runRecurring();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!(cfg.url&&cfg.key))runRecurring()});
render();
})();
