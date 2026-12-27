const KINDS=['Eatery or carinderia','Sari-sari store','Mini mart','Bakery or sweets','Fruits and vegetables','Meat and fish','Cafe and snacks','Resort','Home kitchen','Other'];
const PLACES=[['Barangay Hall',125.15456,6.92245],['National High School',125.15785,6.9225],['Catholic Church',125.15691,6.91574],['Central Elementary',125.15682,6.92207]];
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const X0=125.156,Y0=6.923,KX=110400,KY=110600,toM=(lng,lat)=>[(lng-X0)*KX,-(lat-Y0)*KY],toL=(x,y)=>[X0+x/KX,Y0-y/KY];
const LS={get(k){try{return localStorage.getItem(k)||''}catch{return''}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let codes={},admin='';try{codes=JSON.parse(LS.get('kis-codes'))||{}}catch{}try{admin=sessionStorage.getItem('kis-admin')||''}catch{}
async function call(method,path,body,code){
  const h={};if(body)h['content-type']='application/json';if(admin)h['x-admin']=encodeURIComponent(admin);if(code)h['x-code']=encodeURIComponent(code);
  let r;try{r=await fetch('/api/'+path,{method,headers:h,body:body&&JSON.stringify(body)})}catch{throw Error('No internet connection. Try again.')}
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(d.error||'Something went wrong. Try again.'),{status:r.status});return d}
const setAdmin=v=>{admin=v;try{v?sessionStorage.setItem('kis-admin',v):sessionStorage.removeItem('kis-admin')}catch{}$('adm').textContent=v?'Sign out admin':'Site admin';if(!v)$('note').hidden=true};
let stores=[],cur=null,editing=null,items=[],spot=null,cart={},ready=false;

function makeMap(el,o={}){
  const L=(d,c,w,x='')=>`<path d="${d}" stroke="var(--${c})" stroke-width="${w}" ${x}/>`;
  el.innerHTML=`<svg aria-hidden="true"><g><path d="${GEO.kis}" style="fill:var(--kis)"/>${L(GEO.river,'water',1.5)}<path d="${GEO.lake}" style="fill:var(--water)"/>${L(GEO.path,'mut',1,'stroke-dasharray="3 4" opacity=".45"')}${L(GEO.small,'road',3)}${L(GEO.mid,'road',5)}${L(GEO.trunk,'ink',9)}${L(GEO.trunk,'sun',6)}</g></svg><div class="pins"></div><div class="zoom"><button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button></div><div class="src">© OpenStreetMap contributors, Overture Maps</div>`;
  const g=el.querySelector('g'),box=el.querySelector('.pins'),[zi,zo]=el.querySelectorAll('.zoom button');
  let cx=0,cy=600,s=.13,pins=[],sel=null,W=0,H=0;
  const pt=(x,y)=>[W/2+(x-cx)*s,H/2+(y-cy)*s];
  function draw(){
    if(!W)return;g.setAttribute('transform',`translate(${W/2} ${H/2}) scale(${s}) translate(${-cx} ${-cy})`);
    const used=[];
    for(const n of box.children){const [x,y]=pt(+n.dataset.x,+n.dataset.y);
      if(n.className.startsWith('pin'))n.style.transform=`translate(${x}px,${y}px)`;
      else{const w=n.textContent.length*7.6,pl=n.classList.contains('pl'),r=[x-w/2,y+3,x+w/2,y+19],hit=used.some(u=>r[0]<u[2]&&r[2]>u[0]&&r[1]<u[3]&&r[3]>u[1]);
        n.style.transform=`translate(${x}px,${y+4}px) translateX(-50%)`;n.style.visibility=hit||(pl&&s<.25)?'hidden':'';if(!hit)used.push(r)}}
  }
  function set(p,on){pins=p;sel=on;const foc=document.activeElement?.dataset?.id,had=box.contains(document.activeElement);
    box.innerHTML=p.map(a=>{const [x,y]=toM(a.lng,a.lat);return `<div class="lab" data-x="${x}" data-y="${y}">${esc(a.name)}</div><button type="button" class="pin${a.id===on?' on':''}" data-id="${esc(a.id)}" data-x="${x}" data-y="${y}" aria-label="${esc(a.name)}"><svg viewBox="0 0 32 40"><path d="M16 38C16 38 3 24 3 15a13 13 0 0 1 26 0c0 9-13 23-13 23z"/><circle cx="16" cy="15" r="5" fill="#fff"/></svg></button>`}).join('')+PLACES.map(a=>{const [x,y]=toM(a[1],a[2]);return `<div class="lab pl" data-x="${x}" data-y="${y}">${a[0]}</div>`}).join('');
    if(had)[...box.querySelectorAll('.pin')].find(b=>b.dataset.id===foc)?.focus();draw()}
  function zoom(k,px=W/2,py=H/2){const n=Math.min(2.5,Math.max(.07,s*k)),x=cx+(px-W/2)/s,y=cy+(py-H/2)/s;cx=x-(px-W/2)/n;cy=y-(py-H/2)/n;s=n;draw()}
  function go(lng,lat,z){[cx,cy]=toM(lng,lat);if(z)s=z;draw()}
  zi.onclick=()=>zoom(1.6);zo.onclick=()=>zoom(1/1.6);
  const P=new Map();let moved=0,down=null;
  const at=e=>{const r=el.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  el.addEventListener('pointerdown',e=>{if(e.target.closest('.zoom'))return;if(!P.size){moved=0;down=e.target}P.set(e.pointerId,at(e))});
  addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a)return;const b=at(e);
    if(P.size===2){const o=[...P].find(q=>q[0]!==e.pointerId)[1];zoom(Math.hypot(b[0]-o[0],b[1]-o[1])/Math.max(1,Math.hypot(a[0]-o[0],a[1]-o[1])),o[0],o[1]);moved=99}
    else{moved+=Math.hypot(b[0]-a[0],b[1]-a[1]);if(moved>6){cx-=(b[0]-a[0])/s;cy-=(b[1]-a[1])/s;cx=Math.max(-2300,Math.min(3200,cx));cy=Math.max(-3200,Math.min(3400,cy));draw()}}P.set(e.pointerId,b)});
  addEventListener('pointerup',e=>{if(!P.has(e.pointerId))return;const b=at(e);P.delete(e.pointerId);if(P.size||moved>6)return;
    if(o.pick)o.pick(...toL(cx+(b[0]-W/2)/s,cy+(b[1]-H/2)/s))});
  addEventListener('pointercancel',e=>P.delete(e.pointerId));
  box.addEventListener('click',e=>{const b=e.target.closest('.pin');if(b&&(moved<=6||!e.detail)&&o.open)o.open(b.dataset.id)});
  el.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.2:1/1.2,...at(e))},{passive:false});
  const ro=new ResizeObserver(()=>{const first=!W;W=el.clientWidth;H=el.clientHeight;if(first&&o.fit)s=Math.min(W/3300,H/3900);draw()});ro.observe(el);
  return{set,go};
}
const main=makeMap($('map'),{fit:true,open:id=>show(id)}),mini=makeMap($('vm')),pick=makeMap($('fm'),{pick(lng,lat){spot={lng:+lng.toFixed(6),lat:+lat.toFixed(6)};drawSpot()}});

const phone=v=>{let d=String(v).replace(/[^\d+]/g,'').replace(/^\+?63/,'0').replace(/\+/g,'');if(/^9\d{9}$/.test(d))d='0'+d;return/^09\d{9}$|^0[2-8]\d{7,9}$/.test(d)?d:null};
const nice=d=>/^09/.test(d)?d.replace(/(\d{4})(\d{3})(\d{4})/,'$1 $2 $3'):String(d??'');
const intl=d=>'+63'+String(d??'').replace(/\D/g,'').replace(/^0/,'');
const peso=n=>'₱'+Number(n).toLocaleString('en-PH',{maximumFractionDigits:2});
const addr=s=>[s.purok,s.street,'Kisante, Makilala, North Cotabato 9401'].filter(Boolean).join(', ');
const menu=s=>Array.isArray(s.items)?s.items:[];
let tt;function toast(t,label,fn){clearTimeout(tt);const b=$('toast');b.textContent=t;if(fn){const x=document.createElement('button');x.textContent=label;x.onclick=()=>{b.hidden=true;fn()};b.append(x)}b.hidden=false;(document.querySelector('dialog[open]')||document.body).append(b);tt=setTimeout(()=>b.hidden=true,fn?9000:3500)}
async function copy(t,m){try{await navigator.clipboard.writeText(t);toast(m)}catch{toast('Copy was blocked. Press and hold the text to copy it.')}}
const opt=a=>a.map(k=>`<option>${k}</option>`).join('');
$('kind').innerHTML='<option value="">All kinds</option>'+opt(KINDS);$('f-kind').innerHTML=opt(KINDS);

function list(){
  const q=$('q').value.trim().toLowerCase(),k=$('kind').value;
  const r=stores.filter(s=>(!k||s.kind===k)&&(!q||[s.name,s.kind,addr(s),...menu(s).map(i=>i.name)].join(' ').toLowerCase().includes(q))).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  $('count').textContent=!ready?'Loading stores…':r.length===1?'1 store':r.length+' stores';
  $('list').innerHTML=r.map(s=>`<article class="store"><div><h3>${esc(s.name)}</h3><p>${esc(addr(s))}</p><p class="tel">${esc(nice(s.phone))}</p><p class="row"><span class="tag">${esc(s.kind)}</span>${s.delivers?'<span class="tag">Delivers</span>':''}${s.status==='live'?'':'<span class="mut">Waiting for approval</span>'}</p></div><button class="go" data-id="${esc(s.id)}" aria-label="Order from ${esc(s.name)}">Order</button></article>`).join('')||(ready?`<div class="empty"><h3>${stores.length?'No store matches':'No stores yet'}</h3><p>${stores.length?'Try another word or kind of store.':'Register the first food store in Kisante.'}</p></div>`:'');
  main.set(r,cur);
}
$('q').oninput=$('kind').onchange=list;
$('list').onclick=e=>{const b=e.target.closest('[data-id]');if(b)show(b.dataset.id)};

function show(id){const s=stores.find(x=>x.id===id);if(!s)return;if(cur!==id){cart={};$('free').value=''}cur=id;fill(s);if(!$('view').open)$('view').showModal();$('view').scrollTop=0;mini.go(s.lng,s.lat,.35);main.set(stores,id);main.go(s.lng,s.lat)}
function fill(s){
  $('vn').textContent=s.name;$('vk').textContent=s.kind+(s.delivers?', delivers':'');$('va').textContent=addr(s);$('vh').textContent=s.hours||'Open hours not listed. Ask when you call.';
  $('vt').textContent=nice(s.phone);$('vc').href='tel:'+intl(s.phone);$('vd').href=`https://www.google.com/maps/search/?api=1&query=${+s.lat},${+s.lng}`;
  $('vw').hidden=s.status==='live';$('vw').textContent='Waiting for approval. Customers cannot see this store yet.';
  $('vapp').hidden=!admin||s.status==='live';$('vr').textContent='Delete store';
  const m=menu(s);$('freeL').hidden=!!m.length;
  $('vi').innerHTML=m.map((i,n)=>`<div class="item"><span>${esc(i.name)}</span><b>${i.price==null?'Ask price':peso(i.price)}</b><span class="qty"><button data-n="${n}" data-d="-1" aria-label="One less ${esc(i.name)}">−</button><b>${cart[i.name]||0}</b><button data-n="${n}" data-d="1" aria-label="One more ${esc(i.name)}">+</button></span></div>`).join('')||'<p class="mut">This store has not listed its food yet. Write your order below and ask for the price.</p>';
  mini.set([s],s.id);msg();
}
function msg(){const s=stores.find(x=>x.id===cur);if(!s)return;const m=menu(s).filter(i=>cart[i.name]);let l;
  if(menu(s).length){l=m.map(i=>`${cart[i.name]} x ${i.name}${i.price==null?'':' = '+peso(i.price*cart[i.name])}`);if(m.length){const ask=m.some(i=>i.price==null);l.push(`Total: ${peso(m.reduce((a,i)=>a+(i.price||0)*cart[i.name],0))}${ask?' plus items to be priced':''}`)}}else l=$('free').value.trim()?[$('free').value.trim()]:[];
  const none=!l.length,t=none?'Choose your food and your order message appears here.':[`Hello ${s.name}, I would like to order:`,...l,$('cn').value.trim()&&'Name: '+$('cn').value.trim(),$('ca').value.trim()&&'Deliver to / pick up: '+$('ca').value.trim(),'Please confirm. Thank you!'].filter(Boolean).join('\n');
  $('msg').textContent=t;$('vo').disabled=none;$('vo').style.opacity=$('vs').style.opacity=none?.45:1;
  if(none||!/^09/.test(s.phone)){$('vs').removeAttribute('href')}else $('vs').href=`sms:${intl(s.phone)}?body=${encodeURIComponent(t)}`;$('vs').hidden=!/^09/.test(s.phone)}
$('vi').onclick=e=>{const b=e.target.closest('[data-n]');if(!b)return;const i=menu(stores.find(x=>x.id===cur))[b.dataset.n];cart[i.name]=Math.max(0,Math.min(99,(cart[i.name]||0)+ +b.dataset.d));b.parentNode.querySelector('b').textContent=cart[i.name];msg()};
$('free').oninput=msg;for(const i of['cn','ca']){$(i).value=LS.get('kis-'+i);$(i).oninput=()=>{LS.set('kis-'+i,$(i).value);msg()}}
$('vp').onclick=()=>copy($('vt').textContent,'Number copied');$('vo').onclick=()=>copy($('msg').textContent,'Order copied');
$('vx').onclick=()=>$('view').close();$('view').onclose=()=>{cur=null;list()};
let askFn;function ask(title,label,type,fn){$('an').textContent=title;$('al').textContent=label;$('ai').type=type;$('ai').value='';$('aerr').textContent='';askFn=fn;$('ask').showModal()}
$('ax').onclick=()=>$('ask').close();
$('af').onsubmit=async e=>{e.preventDefault();const v=$('ai').value.trim();if(!v)return;try{await askFn(v);$('ask').close()}catch(x){$('aerr').textContent=x.message}};
const saveCodes=()=>LS.set('kis-codes',JSON.stringify(codes));
function allow(s,fn){if(admin||codes[s.id])return fn();ask('Enter store code','The code given when this store was registered','text',async v=>{const d=await call('POST','mine',{[s.id]:v});if(!d.stores.length)throw Error('Wrong store code.');codes[s.id]=v;saveCodes();setTimeout(fn)})}
$('ve').onclick=()=>{const s=stores.find(x=>x.id===cur);allow(s,()=>{$('view').close();form(s)})};
$('vr').onclick=()=>{const s=stores.find(x=>x.id===cur);allow(s,async()=>{if($('vr').textContent!=='Tap again to delete'){$('vr').textContent='Tap again to delete';return}
  try{await call('DELETE','stores/'+s.id,null,codes[s.id]);delete codes[s.id];saveCodes();$('view').close();await refresh();toast(s.name+' deleted')}catch(x){toast(x.message)}})};
$('vapp').onclick=async()=>{const s=stores.find(x=>x.id===cur);try{await call('PUT','stores/'+s.id,{...s,status:'live'});await refresh();toast(s.name+' is now public')}catch(x){toast(x.message)}};
$('adm').onclick=()=>{if(admin){setAdmin('');refresh();return}ask('Site admin','Admin password','password',async v=>{admin=v;try{await call('GET','stores')}catch(x){admin='';throw x}setAdmin(v);refresh()})};
$('here').onclick=()=>{if(!navigator.geolocation)return toast('This phone cannot share its location. Tap the map instead.');navigator.geolocation.getCurrentPosition(p=>{const {latitude:a,longitude:b,accuracy:c}=p.coords;if(!(a>6.885&&a<6.955&&b>125.13&&b<125.19))return toast('You are outside Kisante. Tap the map instead.');spot={lat:+a.toFixed(6),lng:+b.toFixed(6)};pick.go(b,a,.6);drawSpot();toast('Pin placed within about '+Math.round(c)+' m. Check it on the map.')},()=>toast('Location was not allowed. Tap the map instead.'),{enableHighAccuracy:true,timeout:15000})};

const F=['name','kind','purok','street','phone','hours'];
function form(s,vals){
  editing=s?.id||null;const v=vals||s||{kind:KINDS[0]};for(const k of F)$('f-'+k).value=k==='phone'&&!vals?nice(v.phone):v[k]||'';
  $('f-del').checked=!!v.delivers;$('f-ok').checked=!!s;$('website').value='';items=menu(v).map(i=>({...i}));if(!items.length)items=[{name:'',price:null}];
  spot=v.lat?{lat:v.lat,lng:v.lng}:null;$('en').textContent=editing?'Edit store':'Register a store';$('ferr').textContent='';rows();$('edit').showModal();$('edit').scrollTop=0;
  spot?pick.go(spot.lng,spot.lat,.4):pick.go(125.1562,6.9226,.3);drawSpot()}
function drawSpot(){pick.set(spot?[{id:'x',name:$('f-name').value||'Store',...spot}]:[],'x');$('pinT').textContent=spot?'Pin placed. Tap again to move it.':'Tap the map where the store stands.'}
function rows(){$('menu').innerHTML=items.map((i,n)=>`<div class="mrow"><input id="m-${n}" data-n="${n}" data-k="name" maxlength="60" aria-label="Food name" placeholder="Food name" value="${esc(i.name)}"><input id="p-${n}" data-n="${n}" data-k="price" inputmode="decimal" aria-label="Price in pesos" placeholder="₱ price" value="${esc(i.price)}"><button type="button" data-x="${n}" aria-label="Remove food">×</button></div>`).join('')}
$('menu').oninput=e=>{items[e.target.dataset.n][e.target.dataset.k]=e.target.value};
$('menu').onclick=e=>{const b=e.target.closest('[data-x]');if(b){items.splice(b.dataset.x,1);rows()}};
$('more').onclick=()=>{items.push({name:'',price:null});rows();$('m-'+(items.length-1)).focus()};
$('add').onclick=()=>form();$('ex').onclick=()=>$('edit').close();
const vals=()=>({...Object.fromEntries(F.map(k=>[k,$('f-'+k).value.trim()])),delivers:$('f-del').checked,agreed:$('f-ok').checked,website:$('website').value,items,...spot});
$('f').onsubmit=async e=>{e.preventDefault();const v=vals(),bad=(t,i)=>{$('ferr').textContent=t;$(i)?.focus()};
  if(!v.name)return bad('Enter the store name.','f-name');if(!v.purok&&!v.street)return bad('Enter the purok, or the street and landmark.','f-purok');
  if(!(v.phone=phone(v.phone)))return bad('Enter a Philippine number, such as 09XX XXX XXXX or 064 XXX XXXX.','f-phone');if(!spot)return bad('Tap the map to place the store.');
  v.items=[];for(const i of items){const n=String(i.name).trim(),p=String(i.price??'').replace(/[₱,\s]/g,'');if(!n)continue;if(p&&!(+p>=0))return bad('The price of '+n+' must be a number.');
    if(v.items.some(x=>x.name===n))return bad(n+' is listed twice.');v.items.push({name:n,price:p===''?null:+p})}
  if(!v.agreed)return bad('Ask the store owner to agree first, then tick the box.','f-ok');
  $('save').disabled=true;$('save').textContent='Saving…';
  try{const d=editing?await call('PUT','stores/'+editing,v,codes[editing]):await call('POST','stores',v);$('edit').close();$('q').value='';$('kind').value='';
    if(d.code){codes[d.id]=d.code;saveCodes()}await refresh();
    if(d.code){$('dn').textContent=d.status==='live'?'Store is now public':'Store sent for approval';$('dc').textContent=d.code.match(/.{4}/g).join('-');$('done').showModal()}
    else toast(d.status==='live'?v.name+' saved':v.name+' saved. It will show again after approval.')}catch(x){bad(x.message)}
  $('save').disabled=false;$('save').textContent='Save store'};
$('dcopy').onclick=()=>copy($('dc').textContent,'Code copied');$('dx').onclick=()=>$('done').close();

async function refresh(){
  try{const d=await call('GET','stores'),all=new Map(d.stores.map(s=>[s.id,s]));
    if(!admin&&Object.keys(codes).length)try{for(const s of(await call('POST','mine',codes)).stores)all.set(s.id,s)}catch{}
    stores=[...all.values()];ready=true;const n=stores.filter(s=>s.status!=='live').length;
    $('note').hidden=!(admin&&n);$('note').textContent=`${n} waiting for your approval. Call the store, open it, then tap Approve store.`;
    list();const s=stores.find(x=>x.id===cur);if(s)fill(s);else if(cur)$('view').close()}
  catch(x){if(x.status===403&&admin){setAdmin('');return refresh()}$('note').hidden=false;$('note').textContent=x.message;if(!ready)$('count').textContent='Stores could not load.'}
}
addEventListener('online',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.querySelector('dialog[open]'))refresh()});
setAdmin(admin);list();refresh();
