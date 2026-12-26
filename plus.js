// รายการทั้งหมด · CSV · ความมั่งคั่งสุทธิ
(()=>{
let q='',kind='',ym='',limit=50;
PAGES['รายการทั้งหมด']=()=>{
 const out=h('div',{});
 const find=()=>S.tx.filter(t=>(!kind||t.type===kind)&&(!ym||t.d.startsWith(ym))&&(!q||[t.cat,t.name,t.d,t.amt].join(' ').toLowerCase().includes(q.toLowerCase()))).sort((a,b)=>b.d.localeCompare(a.d));
 const day=d=>new Date(d+'T00:00').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit'});
 const stat=(label,v,c)=>h('div',{className:'stat '+c},h('small',{},label),h('b',{},v.toLocaleString('th-TH',{maximumFractionDigits:2})));
 const item=t=>{const[icon,...name]=t.cat.split(' ');return h('div',{className:'tx'},h('span',{className:'ico',style:'background:'+color(t.cat)+'40;border:2px solid '+color(t.cat)},icon),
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

function wealth(){
 const m=load('market',{gb:58300,usd:34.06,gd:'2026-12-25',ud:'2026-12-24'});
 const set=typeof S.worth.cash==='number',cash=set?Math.round((S.worth.cash+ledger()-S.worth.base)*100)/100:ledger();
 const stocks=S.stocks.reduce((a,s)=>a+(s.q||0)*(s.p||0),0);
 const asset=k=>S.assets.filter(l=>l.kind===k).reduce((a,l)=>a+l.qty*unitPrice(l,m),0);
 const gold=asset('gold'),usd=asset('usd');
 const debt=S.loans.reduce((a,l)=>a+l.per*Math.max(0,l.n-l.paid),0)+S.debts.reduce((a,d)=>a+d.bal,0);
 const net=Math.round((cash+stocks+gold+usd-debt)*100)/100;
 return{m,set,cash,stocks,gold,usd,debt,net}}
window.wealth=wealth;
// เก็บยอดสุทธิวันละจุด ไว้วาดกราฟย้อนหลัง
function snapshot(w){
 if(!(w.set||S.tx.length||S.loans.length||w.stocks||w.gold||w.usd))return;
 const d=iso();S.nw=[...S.nw.filter(x=>x.d!==d),{d,v:w.net}].slice(-365);
 try{localStorage.setItem('nw',JSON.stringify(S.nw))}catch(e){}}

PAGES['ความมั่งคั่ง']=()=>{
 updateMarket();
 const w=wealth(),{m,set,cash,stocks,gold,usd,debt,net}=w;snapshot(w);
 const saved=S.goals.reduce((a,g)=>a+(g.saved||0),0);
 const i=h('input',{type:'number',step:'0.01',value:cash,inputMode:'decimal',ariaLabel:'เงินสดและเงินฝาก'});
 i.onchange=()=>{S.worth=i.value===''?{}:{cash:+i.value,base:ledger()};save()};
 const missing=S.stocks.filter(s=>!s.q).map(s=>s.sym);
 const parts=[['เงินสดและเงินฝาก',cash,'#9cc9a0'],['หุ้น',stocks,'#a99be0'],['ทอง',gold,'#e8b923'],['ดอลลาร์',usd,'#72c4d9']];
 const total=parts.reduce((a,p)=>a+Math.max(0,p[1]),0);
 let at=0;const cone=parts.filter(p=>p[1]>0).map(p=>p[2]+' '+at+'% '+(at+=p[1]/total*100)+'%').join();
 const hist=S.nw.map(x=>({v:x.v,label:thDate(x.d)}));
 return[sumCard(row('ความมั่งคั่งสุทธิ',money(net))),
  card(h('h2',{},'สัดส่วนทรัพย์สิน'),h('div',{className:'donut',style:'background:'+(total?'conic-gradient('+cone+')':'var(--line)')},h('span',{},money(Math.round(total*100)/100))),
   parts.map(([t,v,c])=>row([h('i',{className:'dot',style:'background:'+c}),t],(total&&v>0?Math.round(v/total*100)+'% · ':'')+money(Math.round(v*100)/100))),
   row('หนี้คงเหลือ','−'+money(debt)),h('small',{},'ราคาทอง ณ '+m.gd),
   saved?h('small',{},'เงินออมตามเป้าหมาย '+money(saved)+' ถือว่ารวมอยู่ในเงินสดและเงินฝากแล้ว'):'',
   missing.length?h('small',{},'ยังไม่ใส่จำนวนหุ้น '+missing.length+' ตัว'):''),
  card(h('h2',{},'ความมั่งคั่งย้อนหลัง'),hist.length>1?lineChart(hist,[],'กราฟความมั่งคั่งสุทธิ'):h('small',{},'แอปเริ่มเก็บยอดวันละครั้ง กราฟจะขึ้นเมื่อมีข้อมูลอย่างน้อย 2 วัน')),
  h('div',{className:'card cashcard'},h('h2',{},'เงินสดและเงินฝากจริงตอนนี้'),h('label',{className:'cashbox'},h('span',{},'฿'),i),h('small',{},'กรอกครั้งเดียว แอปบวกลบให้เอง'),set?btn('ใช้ยอดคงเหลือในแอป '+money(ledger()),()=>{S.worth={};save()}):'')]};
snapshot(wealth());

const cfg=window.CONFIG||{};
render();
})();
