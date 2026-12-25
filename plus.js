// รายการทั้งหมด · CSV · ความมั่งคั่งสุทธิ
(()=>{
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
render();
})();
