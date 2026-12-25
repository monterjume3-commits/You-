// ติดตามทองและดอลลาร์
(()=>{
let m=load('market',{gb:58300,gs:58500,gd:'2026-12-25',usd:34.06,ud:'2026-12-24',hist:[]}),editLot=null,note='',busy=false,tried=false;
const keep=()=>{const d=iso();m.hist=[...(m.hist||[]).filter(x=>x.d!==d),{d,g:m.gb,u:m.usd}].slice(-60);try{localStorage.setItem('market',JSON.stringify(m))}catch(e){}};
const num=s=>+String(s).replace(/,/g,'');
const here=()=>Object.keys(PAGES)[tab]==='ทองและดอลลาร์';
async function update(){
 if(busy)return;busy=true;note='กำลังดึงราคา';render();const bad=[];
 try{const r=await(await fetch('https://api.chnwt.dev/thai-gold-api/latest')).json(),b=r.response.price.gold_bar;
  if(!(num(b.buy)>0&&num(b.sell)>0))throw 0;m.gb=num(b.buy);m.gs=num(b.sell);m.gd=r.response.update_date}catch(e){bad.push('ทอง')}
 try{const r=await(await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=THB')).json();
  if(!(r.rates.THB>0))throw 0;m.usd=r.rates.THB;m.ud=r.date}catch(e){bad.push('ดอลลาร์')}
 if(bad.length<2)keep();
 note=bad.length?'ดึงราคา'+bad.join('และ')+'ไม่สำเร็จ กรอกเองด้านล่างได้':'อัปเดตแล้ว';busy=false;if(here())render()}
const pct=(now,cost)=>(now-cost)/cost*100;
const result=(now,cost)=>{const p=pct(now,cost);return(p>0?'🟢 กำไร ':p<0?'🔴 ขาดทุน ':'เท่าทุน ')+Math.abs(p).toFixed(2)+'%'};
function lotCard(l,i){
 const now=l.kind==='gold'?m.gb:m.usd,cost=l.price*l.qty,value=now*l.qty,d=value-cost;
 return card(h('h2',{},l.kind==='gold'?'🥇 ทอง '+l.qty+' บาททอง':'💵 '+l.qty.toLocaleString('th-TH')+' ดอลลาร์'),
  row('ซื้อที่',money(l.price)),row('ราคาตอนนี้',money(now)),row(result(now,l.price),(d>0?'+':'')+money(Math.round(d*100)/100)),
  d<0?h('small',{},'ต้องขึ้นอีก '+pct(l.price,now).toFixed(2)+'% จึงเท่าทุน'):'',
  h('div',{style:'display:flex;gap:6px;justify-content:flex-end'},btn('แก้ไข',()=>{editLot=l;render();document.getElementById('lotform').scrollIntoView()}),del(S.assets,i)))}
PAGES['ทองและดอลลาร์']=()=>{
 if(!tried){tried=true;setTimeout(update)}
 const prices=card(h('h2',{},'ราคาล่าสุด'),row('ทองแท่ง รับซื้อ',money(m.gb)),row('ทองแท่ง ขายออก',money(m.gs)),h('small',{},'ราคาทองวันที่ '+m.gd),
  row('1 ดอลลาร์',money(m.usd)),h('small',{},'อัตรากลาง วันที่ '+m.ud),btn('อัปเดตราคา',update,'main'),h('small',{},note));
 const manual=h('details',{className:'card'},h('summary',{style:'cursor:pointer;font-weight:600'},'กรอกราคาเอง'),
  [['gb','ทองแท่ง รับซื้อ'],['gs','ทองแท่ง ขายออก'],['usd','บาทต่อดอลลาร์']].map(([k,t])=>{const i=h('input',{type:'number',step:'any',min:0,value:m[k],style:'width:100%'});
   i.onchange=()=>{if(+i.value>0){m[k]=+i.value;m[k==='usd'?'ud':'gd']=iso();keep();render()}};return h('label',{},h('small',{},t),i)}));
 const ed=S.assets.includes(editLot)?editLot:null;
 const kind=select('kind',[['gold','ทองคำแท่ง'],['usd','ดอลลาร์']]);
 const price=field('price','ราคาที่ซื้อ (บาทต่อหน่วย)','number'),qty=field('qty','จำนวน (บาททอง หรือ ดอลลาร์)','number');
 price.step=qty.step='any';
 if(ed){kind.value=ed.kind;price.value=ed.price;qty.value=ed.qty}
 const f=form(ed?'แก้ไขที่ซื้อไว้':'เพิ่มที่ซื้อไว้',[kind,price,qty,ed?btn('ยกเลิก',()=>{editLot=null;render()}):''],v=>{const x={kind:v.kind,price:+v.price,qty:+v.qty};if(ed)Object.assign(ed,x);else S.assets.push(x);editLot=null});
 f.id='lotform';
 const sums=[['gold','ทองรวม',m.gb],['usd','ดอลลาร์รวม',m.usd]].map(([k,t,now])=>{const a=S.assets.filter(l=>l.kind===k);if(a.length<2)return'';
  const cost=a.reduce((s,l)=>s+l.price*l.qty,0),value=a.reduce((s,l)=>s+now*l.qty,0);return card(row(t,result(value,cost)),row('ต้นทุน '+money(cost),'ตอนนี้ '+money(value)))});
 const hist=(m.hist||[]).slice(-7).reverse();
 const news=(t,q)=>h('a',{href:'https://news.google.com/search?hl=th&gl=TH&ceid=TH:th&q='+encodeURIComponent(q),target:'_blank',rel:'noopener',style:'color:inherit;display:block;padding:6px 0'},t);
 return[prices,...S.assets.map(lotCard),...sums,f,manual,
  hist.length?card(h('h2',{},'ราคาย้อนหลัง'),hist.map(x=>row(x.d,'ทอง '+x.g.toLocaleString('th-TH')+' · $ '+x.u))):'',
  card(h('h2',{},'ข่าวที่มีผล'),news('📰 ราคาทอง','ราคาทองวันนี้'),news('📰 ค่าเงินบาทและดอลลาร์','ค่าเงินบาท ดอลลาร์'),news('📰 ดอกเบี้ยเฟด','เฟด ดอกเบี้ย'),h('small',{},'ราคาที่ร้านรับซื้อหรือธนาคารแลกจริงอาจต่างจากนี้'))]};
render();
})();
