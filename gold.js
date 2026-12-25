// ติดตามทองและดอลลาร์
(()=>{
let m=load('market',{gb:58300,gs:58500,gd:'2026-12-25',usd:34.06,ud:'2026-12-24',hist:[]}),editLot=null,note='',busy=false,tried=false;
const keep=()=>{const d=iso();m.hist=[...(m.hist||[]).filter(x=>x.d!==d),{d,g:m.gb,u:m.usd}].slice(-60);try{localStorage.setItem('market',JSON.stringify(m))}catch(e){}};
const num=s=>+String(s).replace(/,/g,'');
const here=()=>['ทองและดอลลาร์','ความมั่งคั่ง'].includes(Object.keys(PAGES)[tab])&&!document.activeElement?.matches('input,select,textarea');
// ดึงราคาครั้งเดียวต่อการเปิดแอป ใช้ร่วมกับหน้าความมั่งคั่ง
window.updateMarket=()=>{if(!tried){tried=true;setTimeout(update)}};
// ทองแท่ง 1 บาท = 15.244 กรัม ทองรูปพรรณ = 15.16 กรัม
const grams=t=>t==='orn'?15.16:15.244;
window.unitPrice=(l,p)=>l.kind!=='gold'?p.usd:(l.gt==='orn'&&p.ob)||p.gb;
async function update(){
 if(busy)return;busy=true;note='กำลังดึงราคา';render();const bad=[];
 try{const r=await(await fetch('https://api.chnwt.dev/thai-gold-api/latest')).json(),b=r.response.price.gold_bar;
  if(!(num(b.buy)>0&&num(b.sell)>0))throw 0;m.gb=num(b.buy);m.gs=num(b.sell);const o=r.response.price.gold;m.ob=num(o?.buy)>0?num(o.buy):m.ob;m.gd=r.response.update_date}catch(e){bad.push('ทอง')}
 try{const r=await(await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=THB')).json();
  if(!(r.rates.THB>0))throw 0;m.usd=r.rates.THB;m.ud=r.date}catch(e){bad.push('ดอลลาร์')}
 if(bad.length<2)keep();
 note=bad.length?'ดึงราคา'+bad.join('และ')+'ไม่สำเร็จ กรอกเองด้านล่างได้':'อัปเดตแล้ว';busy=false;if(here())render()}
const SIZES=[['0.125','ครึ่งสลึง'],['0.25','1 สลึง'],['0.5','2 สลึง'],['1','1 บาท'],['g','กรอกเป็นกรัม']];
const round=n=>Math.round(n*100)/100;
const title=l=>l.kind!=='gold'?'💵 '+l.qty.toLocaleString('th-TH')+' ดอลลาร์':(l.gt==='orn'?'📿 ทองรูปพรรณ ':'🥇 ทองแท่ง ')+(l.size==='g'?l.grams+' กรัม':l.size?SIZES.find(x=>x[0]===l.size)[1]+(l.count>1?' × '+l.count:''):round(l.qty)+' บาท');
const pct=(now,cost)=>(now-cost)/cost*100;
const result=(now,cost)=>{const p=pct(now,cost);return(p>0?'🟢 กำไร ':p<0?'🔴 ขาดทุน ':'เท่าทุน ')+Math.abs(p).toFixed(2)+'%'};
function lotCard(l,i){
 const now=unitPrice(l,m),cost=l.price*l.qty,value=now*l.qty,d=value-cost;
 return card(h('h2',{},title(l)),
  row('จ่ายไป',money(round(cost))),row('ตอนนี้มีค่า',money(round(value))),row(result(now,l.price),(d>0?'+':'')+money(round(d))),
  l.gt==='orn'&&!m.ob?h('small',{},'ยังไม่มีราคารับซื้อรูปพรรณ ใช้ราคาทองแท่งแทนก่อน กดอัปเดตราคา'):'',
  d<0?h('small',{},'ต้องขึ้นอีก '+pct(l.price,now).toFixed(2)+'% จึงเท่าทุน'):'',
  h('div',{style:'display:flex;gap:6px;justify-content:flex-end'},btn('แก้ไข',()=>{editLot=l;render();document.getElementById('lotform').scrollIntoView()}),del(S.assets,i)))}
PAGES['ทองและดอลลาร์']=()=>{
 updateMarket();
 const prices=card(h('h2',{},'ราคาล่าสุด'),row('ทองแท่ง รับซื้อ',money(m.gb)),row('ทองแท่ง ขายออก',money(m.gs)),m.ob?row('ทองรูปพรรณ รับซื้อ',money(m.ob)):'',h('small',{},'ราคาทองวันที่ '+m.gd),
  row('1 ดอลลาร์',money(m.usd)),h('small',{},'อัตรากลาง วันที่ '+m.ud),btn('อัปเดตราคา',update,'main'),h('small',{},note));
 const manual=h('details',{className:'card'},h('summary',{style:'cursor:pointer;font-weight:600'},'กรอกราคาเอง'),
  [['gb','ทองแท่ง รับซื้อ'],['ob','ทองรูปพรรณ รับซื้อ'],['gs','ทองแท่ง ขายออก'],['usd','บาทต่อดอลลาร์']].map(([k,t])=>{const i=h('input',{type:'number',step:'any',min:0,value:m[k]||'',style:'width:100%'});
   i.onchange=()=>{if(+i.value>0){m[k]=+i.value;m[k==='usd'?'ud':'gd']=iso();keep();render()}};return h('label',{},h('small',{},t),i)}));
 const ed=S.assets.includes(editLot)?editLot:null;
 const kind=select('kind',[['gold','ทองคำ'],['usd','ดอลลาร์']]);
 const size=select('size',SIZES);size.value='1';
 const gt=select('gt',[['bar','ทองคำแท่ง'],['orn','ทองรูปพรรณ']]);
 const count=field('count','จำนวนชิ้น','number'),grams=field('grams','น้ำหนัก (กรัม)','number'),total=field('total','เงินที่จ่ายทั้งหมด (บาท)','number');
 const rate=field('rate','ราคาที่ซื้อ (บาทต่อดอลลาร์)','number'),usd=field('usd','จำนวนดอลลาร์','number');
 count.min=count.step='1';count.value=1;grams.step=rate.step='any';grams.min='0.001';rate.min='0.0001';
 const wrap=(t,el)=>{el.style.width='100%';return h('label',{},h('small',{},t),el)};
 const rows={gt:wrap('ชนิดทอง',gt),size:wrap('ขนาดน้ำหนัก',size),count:wrap('จำนวนชิ้น',count),grams:wrap('น้ำหนัก (กรัม)',grams),total:wrap('เงินที่จ่ายทั้งหมด (บาท)',total),rate:wrap('ราคาที่ซื้อ (บาทต่อดอลลาร์)',rate),usd:wrap('จำนวนดอลลาร์',usd)};
 // ช่องที่ซ่อนต้องปิดใช้งาน ไม่งั้นฟอร์มจะไม่ยอมบันทึก
 const show=()=>{const gold=kind.value==='gold',g=size.value==='g';const on={gt:gold,size:gold,count:gold&&!g,grams:gold&&g,total:gold,rate:!gold,usd:!gold};
  for(const k in rows){rows[k].hidden=!on[k];rows[k].querySelector('input,select').disabled=!on[k]}};
 kind.onchange=size.onchange=show;
 if(ed){kind.value=ed.kind;
  if(ed.kind==='gold'){gt.value=ed.gt||'bar';size.value=ed.size||'g';count.value=ed.count||1;grams.value=ed.size?ed.grams||'':+(ed.qty*grams(ed.gt)).toFixed(3);total.value=round(ed.price*ed.qty)}
  else{rate.value=ed.price;usd.value=ed.qty}}
 show();
 const f=form(ed?'แก้ไขที่ซื้อไว้':'เพิ่มที่ซื้อไว้',[kind,...Object.values(rows),ed?btn('ยกเลิก',()=>{editLot=null;render()}):''],v=>{let x;
  if(v.kind==='gold'){const g=v.size==='g',qty=g?+v.grams/grams(v.gt):+v.size*+v.count;x={kind:'gold',gt:v.gt,size:v.size,count:g?1:+v.count,grams:g?+v.grams:null,qty,price:+v.total/qty}}
  else x={kind:'usd',price:+v.rate,qty:+v.usd};
  if(ed)Object.assign(ed,x);else S.assets.push(x);editLot=null});
 f.id='lotform';
 const sums=[['gold','ทองรวม'],['usd','ดอลลาร์รวม']].map(([k,t])=>{const a=S.assets.filter(l=>l.kind===k);if(a.length<2)return'';
  const cost=a.reduce((s,l)=>s+l.price*l.qty,0),value=a.reduce((s,l)=>s+unitPrice(l,m)*l.qty,0);return card(row(t,result(value,cost)),row('ต้นทุน '+money(round(cost)),'ตอนนี้ '+money(round(value))))});
 const hist=(m.hist||[]).slice(-7).reverse();
 const news=(t,q)=>h('a',{href:'https://news.google.com/search?hl=th&gl=TH&ceid=TH:th&q='+encodeURIComponent(q),target:'_blank',rel:'noopener',style:'color:inherit;display:block;padding:6px 0'},t);
 return[prices,...S.assets.map(lotCard),...sums,f,manual,
  hist.length?card(h('h2',{},'ราคาย้อนหลัง'),hist.map(x=>row(x.d,'ทอง '+x.g.toLocaleString('th-TH')+' · $ '+x.u))):'',
  card(h('h2',{},'ข่าวที่มีผล'),news('📰 ราคาทอง','ราคาทองวันนี้'),news('📰 ค่าเงินบาทและดอลลาร์','ค่าเงินบาท ดอลลาร์'),news('📰 ดอกเบี้ยเฟด','เฟด ดอกเบี้ย'),h('small',{},'ราคาที่ร้านรับซื้อหรือธนาคารแลกจริงอาจต่างจากนี้'))]};
render();
})();
