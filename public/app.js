'use strict';
const $ = id => document.getElementById(id);
function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
document.querySelector('nav').onclick = event => {
  const button = event.target.closest('[data-tab]');
  if (!button) return;
  for (const tab of document.querySelectorAll('[data-tab]')) {
    const active = tab === button;
    $(tab.dataset.tab).hidden = !active;
    tab.setAttribute('aria-pressed',String(active));
  }
};
const orderLabel = element('label','Anak ke- dari pasangan ini (opsional)');
const orderInput = element('input');
orderInput.name = 'anakKe'; orderInput.type = 'text'; orderInput.inputMode = 'numeric';
orderInput.pattern = '[1-9][0-9]*'; orderInput.maxLength = 15;
orderInput.placeholder = 'Contoh: 2'; orderInput.title = 'Isi bilangan bulat mulai dari 1.';
orderLabel.append(orderInput);
$('form').elements.tanggalLahir.closest('label').after(orderLabel);
function compareBirthOrder(a,b) {
  const first = Number(a.anakKe) || Infinity;
  const second = Number(b.anakKe) || Infinity;
  return first === second ? 0 : first - second;
}
const phoneLabel = element('label','No. telepon/WA (opsional)');
const phoneInput = element('input');
phoneInput.name = 'telepon'; phoneInput.type = 'tel'; phoneInput.maxLength = 40;
phoneInput.pattern = String.raw`(?=.*[0-9])[+0-9 \(\)\-]+`;
phoneInput.title = 'Gunakan angka, spasi, tanda tambah, tanda kurung, atau tanda hubung.';
phoneLabel.append(phoneInput,element('small','Nomor yang diisi dapat dilihat semua pengunjung.'));
$('form').elements.alamatDomisili.closest('label').after(phoneLabel);
let people, links, addGroup;
function familyRefs_(raw) {
  if (!raw || !raw.startsWith('rel:')) return [raw || '', '', '', ''];
  const r = JSON.parse(raw.slice(4));
  if (!Array.isArray(r) || ![4,5].includes(r.length) || !r.slice(0,4).every(v=>typeof v === 'string')) throw Error('Hubungan tidak valid.');
  if (r.length === 5 && !Array.isArray(r[4])) throw Error('Riwayat pernikahan tidak valid.');
  return r;
}


const pairKey = (a,b)=>JSON.stringify([a,b].sort());
let marriages;
function marriageText(m) {
  const status = {unknown:'Status belum diisi',active:'Berlangsung',divorced:'Bercerai',ownerDied:'Wafat: '+people.get(m.owner).nama,spouseDied:'Wafat: '+people.get(m.spouse).nama};
  return 'Pernikahan ke-'+m.order+' bagi '+people.get(m.owner).nama+' · '+status[m.status]+(m.start?' · Nikah '+m.start:'')+(m.end?' · Berakhir '+m.end:'');
}
function marriageEditor(group,refs,self) {
  const section = element('fieldset'); section.append(element('legend','Riwayat pernikahan'));
  const rows = element('div'), add = element('button','+ Tambah pernikahan'); add.type='button';
  const entries = new Map();
  function insert(m) {
    const row = element('fieldset');
    function field(title,control) { const label=element('label',title); label.append(control); row.append(label); return control; }
    const spouse = field('Pasangan terdaftar',element('select')); spouse.required=true;
    spouse.add(new Option('Pilih anggota',''));
    for (const [id,p] of people) if (id!==self) spouse.add(new Option(p.nama,id));
    spouse.value=m.spouse;
    const order=field('Urutan pernikahan pada profil ini',element('input')); order.type='number'; order.min='1'; order.required=true; order.value=m.order;
    const status=field('Status pernikahan',element('select'));
    for (const [value,text] of Object.entries({unknown:'Belum diketahui',active:'Berlangsung',ownerDied:'Anggota ini wafat',spouseDied:'Pasangan wafat',divorced:'Bercerai'})) status.add(new Option(text,value));
    status.value=m.status;
    const start=field('Tanggal pernikahan (opsional)',element('input')); start.type='date'; start.value=m.start;
    const end=field('Tanggal wafat atau perceraian (opsional)',element('input')); end.type='date'; end.value=m.end;
    function sync() { end.disabled=['unknown','active'].includes(status.value); end.min=start.value; }
    start.onchange=status.onchange=sync; sync();
    const remove=element('button','Lepas catatan ini'); remove.type='button'; remove.onclick=()=>{row.remove();entries.delete(row);};
    row.append(remove); rows.append(row);
    entries.set(row,()=>({spouse:spouse.value,order:Number(order.value),status:status.value,start:start.value,end:end.disabled?'':end.value}));
  }
  for (const m of refs[4] || []) insert(m);
  for (const m of marriages.values()) if(m.spouse===self && m.owner!==self) section.append(element('p',marriageText(m)+' · Edit melalui profil '+people.get(m.owner).nama));
  add.onclick=()=>insert({spouse:'',order:1+Math.max(0,...Array.from(entries.values(),fn=>fn().order)),status:'unknown',start:'',end:''});
  section.append(rows,add); group.append(section);
  return {add,records:()=>Array.from(entries.values(),fn=>fn())};
}
function relationForm(raw, self) {
  const refs = familyRefs_(raw);
  const group = element('fieldset');
  group.append(element('legend','Hubungan keluarga'),element('p','Untuk menantu, pilih anak keluarga utama pada kolom Pasangan dari. Isi hubungan lain yang juga berlaku.'));
  const selects = ['Anak dari (orang tua pertama)','Orang tua kedua','Pasangan dari','Ayah/Ibu dari anak yang sudah terdaftar'].map((title,i)=>{
    const label = element('label',title), select = element('select');
    select.add(new Option('— Pilih jika ada —',''));
    for (const [id, m] of people) if (id !== self) select.add(new Option(m.nama,id));
    if (refs[i] && !people.has(refs[i])) select.add(new Option('Referensi lama: '+refs[i],refs[i]));
    select.value = refs[i]; label.append(select); group.append(label); return select;
  });
  const pairLabel=element('label','Pasangan orang tua');
  const pairs=element('select'); pairs.add(new Option('Pilih masing-masing orang tua / baru satu diketahui',''));
  const choices=new Set();
  function offer(a,b) {
    if(!a || !b || a===self || b===self) return;
    const key=pairKey(a,b); if(choices.has(key)) return; choices.add(key);
    pairs.add(new Option(people.get(a).nama+' dan '+people.get(b).nama,key));
  }
  for(const [id,rel] of links) { for(const spouse of rel.partners) offer(id,spouse); if(rel.parents.size===2) offer(...rel.parents); }
  const syncPair=()=>{pairs.value=pairKey(selects[0].value,selects[1].value); if(pairs.selectedIndex<0) pairs.value='';};
  selects[0].onchange=selects[1].onchange=syncPair; syncPair();
  pairs.onchange=()=>{if(pairs.value) [selects[0].value,selects[1].value]=JSON.parse(pairs.value); else {selects[0].value='';selects[1].value='';}};
  pairLabel.append(pairs); selects[0].closest('label').before(pairLabel);
  const history=marriageEditor(group,refs,self);
  return {group,addMarriage:()=>history.add.click(),value() {
    const values = selects.map(s=>s.value);
    const records=history.records(); if(records.length) return 'rel:'+JSON.stringify([...values,records]);
    return values.slice(1).some(Boolean) ? 'rel:'+JSON.stringify(values) : values[0];
  }};
}
function indexFamily(rows) {
  marriages=new Map();
  people = new Map(rows.map(m=>[String(m.id),m]));
  links = new Map([...people.keys()].map(id=>[id,{parents:new Set(),partners:new Set(),kids:new Set()}]));
  function connect(parent,child) {
    if (links.has(parent) && links.has(child)) {
      links.get(child).parents.add(parent); links.get(parent).kids.add(child);
    }
  }
  for (const [id,m] of people) {
    const [first,second,spouse,,records=[]] = familyRefs_(String(m.parentId || ''));
    for(const m of records) if(links.has(m.spouse)) {
      marriages.set(pairKey(id,m.spouse),{...m,owner:id}); links.get(id).partners.add(m.spouse); links.get(m.spouse).partners.add(id);
    }
    connect(first,id); connect(second,id);
    if (links.has(spouse)) { links.get(id).partners.add(spouse); links.get(spouse).partners.add(id); }
  }
  for (const [id,m] of people) connect(id,familyRefs_(String(m.parentId || ''))[3]);
}
function appendFamily(box,member,compact) {
  const rel = links.get(String(member.id));
  const names = ids=>Array.from(ids,id=>people.get(id).nama).join(', ');
  const spouse = names(rel.partners) || member.pasangan;
  if (!compact && spouse && spouse !== '-') box.append(element('p','Pasangan: '+spouse));
  for (const id of rel.parents) {
    const p = people.get(id);
    box.append(element('p',({Perempuan:'Ibu','Laki-laki':'Ayah'}[p.gender] || 'Orang tua')+': '+p.nama));
  }
  if (!compact && rel.kids.size) box.append(element('p','Anak: '+names(rel.kids)));
  const inLaws = new Set();
  for (const spouseId of rel.partners) for (const id of links.get(spouseId).parents) inLaws.add(id);
  if (inLaws.size) box.append(element('p','Menantu dari: '+names(inLaws)));
}
const searchBar = element('div', null, 'member-search');
const search = element('input');
search.type = 'search';
search.placeholder = 'Cari nama anggota…';
search.setAttribute('aria-label', 'Cari nama anggota');
search.setAttribute('aria-controls', 'list');
const clearSearch = element('button', '×');
clearSearch.type = 'button';
clearSearch.setAttribute('aria-label', 'Hapus pencarian');
const results = element('small');
results.setAttribute('role', 'status');
searchBar.append(search, clearSearch, results);
$('list').before(searchBar);
function filterMembers() {
  const query = search.value.trim().toLocaleLowerCase('id');
  let matches = 0;
  for (const item of $('list').children) {
    if (!item.dataset.memberName) continue;
    item.hidden = !item.dataset.memberName.includes(query);
    if (!item.hidden) matches++;
  }
  clearSearch.hidden = !search.value;
  results.textContent = query ? (matches ? matches+' anggota ditemukan' : 'Tidak ada anggota dengan nama tersebut.') : '';
}
search.oninput = filterMembers;
clearSearch.onclick = () => { search.value = ''; filterMembers(); search.focus(); };
filterMembers();
function showOnTree(id) {
  const target = $('tree').querySelector('[data-member-id="'+CSS.escape(String(id))+'"]');
  if (!target) return;
  document.querySelector('[data-tab="diagram"]').click();
  for(let parent=target.parentElement; parent; parent=parent.parentElement) {
    if(parent.hidden && parent.classList.contains('descendant-panel')) {
      $('tree').querySelector('[aria-controls="'+parent.id+'"]').click();
    }
  }
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'center',inline:'center'});
  target.classList.add('found-member');
  window.setTimeout(() => target.classList.remove('found-member'), 4000);
}
$('tree').parentElement.classList.add('tree-canvas');
const familyStyles = element('style');
familyStyles.textContent = `
#tree .branch-toggle {display:block;margin:.6rem auto 0;padding:.45rem .75rem;color:#234638;background:#eaf2eb;border:1px solid #829786;border-radius:.6rem}
@media screen {#tree:not(.export-tree) .descendant-panel[hidden],#tree:not(.export-tree) .marriage-branches:not(:has(> li:not([hidden]))) {display:none}}
#tree.export-tree .branch-toggle {display:none}
@media print {#tree .branch-toggle {display:none} #tree .descendant-panel[hidden] {display:flex!important}}

.family-metrics,.family-charts {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr));gap:1rem;margin:1rem 0}
.metric,.stat-chart {padding:1.2rem;border:1px solid #cbd9cf;border-radius:1rem;background:white}
.metric {background:#eaf2eb;color:#234638}.metric strong {display:block;font-size:2rem}
.stat-chart h3 {margin:0 0 1rem}.composition-body {display:flex;align-items:center;gap:1rem;flex-wrap:wrap}
.family-donut {width:7rem;aspect-ratio:1;border-radius:50%;position:relative}.family-donut::after {content:'';position:absolute;inset:24%;background:white;border-radius:50%}
.family-legend {padding:0;margin:0;list-style:none;flex:1;min-width:11rem}.family-legend li {display:flex;align-items:center;gap:.5rem;margin:.6rem 0}.family-legend i {width:.75rem;height:.75rem;border-radius:50%}.family-legend b {margin-left:auto}
.generation-row {display:grid;grid-template-columns:auto 1fr 3ch;align-items:center;gap:.6rem;margin:.7rem 0}.generation-row b {text-align:right}.generation-track {height:.65rem;background:#eaf2eb;border-radius:1rem;overflow:hidden}.generation-track span {height:100%;display:block;background:#39775f;border-radius:inherit}

.member-search {display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin:1rem 0}
.member-search input {width:min(100%,25rem);flex:1 1 12rem;max-width:25rem}
.member-search input::-webkit-search-cancel-button {display:none}
.member-search small {color:#345641}
.tree-canvas,#tree {background:#EAF2EB}
#tree .card,#list .card {background:#FFF4DC;border-color:#829786;color:#234638}
#list .card[hidden] {display:none}
#tree ul::before,#tree li::before,#tree li::after {border-color:#476653}
#tree .found-member {outline:4px solid #946B22;outline-offset:2px}
`;
document.head.append(familyStyles);
function phoneContact(member) {
  const text = String(member.telepon).trim();
  const row = element('p','No. telepon/WA: ');
  let number = text.replace(/[\s().-]/g,'');
  if (number.startsWith('+')) number = number.slice(1);
  else if (number.startsWith('00')) number = number.slice(2);
  else if (number.startsWith('0')) number = '62'+number.slice(1);
  else if (/^8\d{8,11}$/.test(number)) number = '62'+number;
  if (/^[1-9]\d{7,14}$/.test(number)) {
    const link = element('a',text);
    link.href = 'https://wa.me/'+number;
    link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label','Buka WhatsApp '+member.nama+' di '+text);
    link.style.cssText = 'color:#175d49;text-decoration:underline;font-weight:600';
    row.append(link);
  } else row.append(text);
  return row;
}
function card(member, compact) {
  const box = element('article',null,'card');
  if (compact) {
    box.dataset.memberId = String(member.id);
    box.tabIndex = -1;
  } else {
    box.dataset.memberName = String(member.nama).toLocaleLowerCase('id');
  }
  const heading = element('div',null,'person');
  const initial = element('span',String(member.nama).charAt(0),'avatar');
  const src = String(member.fotoUrl || '');
  if (/^(https?:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(src)) {
    const img = element('img',null,'avatar');
    img.alt = ''; img.onerror = () => img.replaceWith(initial); img.src = src;
    heading.append(img);
  } else heading.append(initial);
  const info = element('div');
  const birth = [member.tempatLahir,String(member.tanggalLahir || '').split(/[T ]/)[0]].filter(x=>x && x !== '-').join(', ');
  info.append(element('b',member.nama),element('p',birth || '–'));
  heading.append(info); box.append(heading);
  if (member.anakKe) box.append(element('p','Anak ke-'+member.anakKe));
  appendFamily(box,member,compact);
  box.append(element('p','Domisili: '+(member.alamatDomisili || '–')));
  if (!compact) {
    if (member.telepon) box.append(phoneContact(member));
    for(const spouse of links.get(String(member.id)).partners) {
      const record=marriages.get(pairKey(String(member.id),spouse));
      if(record) box.append(element('p',people.get(spouse).nama+' · '+marriageText(record)));
    }
    const locate = element('button','Lihat di diagram');
    locate.type = 'button';
    locate.onclick = () => showOnTree(member.id);
    box.append(locate, document.createTextNode(' '));
    const add=element('button','+ Tambah pernikahan'); add.type='button'; add.onclick=()=>openEdit(member,true); box.append(add);
    const edit = element('button','Edit informasi');
    edit.type = 'button';
    edit.onclick = () => openEdit(member);
    box.append(edit, document.createTextNode(' '));
    const remove = element('button','Hapus anggota');
    remove.type = 'button';
    remove.onclick = () => openRemoval(member);
    box.append(remove);
  }
  return box;
}
function openRemoval(member) {
  const dialog = element('dialog');
  const form = element('form');
  const title = element('h2','Hapus permanen '+member.nama+'?');
  const label = element('label','PIN admin');
  const pin = element('input');
  pin.type = 'password'; pin.required = true; pin.maxLength = 128;
  const cancel = element('button','Batal'); cancel.type = 'button';
  const submit = element('button','Hapus permanen');
  const status = element('p'); status.setAttribute('role','status');
  label.append(pin);
  form.append(title,element('p','Baris anggota ini akan dihapus dari Google Sheet.'),label,cancel,submit,status);
  dialog.append(form); document.body.append(dialog);
  dialog.setAttribute('aria-label',title.textContent);
  dialog.onclose = () => dialog.remove();
  cancel.onclick = () => dialog.close();
  dialog.oncancel = event => { if (submit.disabled) event.preventDefault(); };
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = cancel.disabled = true;
    const body = JSON.stringify({action:'deleteMember',id:String(member.id),nama:member.nama,pin:pin.value});
    pin.value = ''; status.textContent = 'Menghapus…';
    try {
      await request({method:'POST',headers:{'Content-Type':'application/json'},body});
      dialog.close(); await load();
      if ($('retry').hidden) $('notice').textContent = 'Anggota telah dihapus.';
    } catch (err) {
      status.textContent = err.message;
      submit.disabled = cancel.disabled = false;
    }
  };
  dialog.showModal(); cancel.focus();
}
function openEdit(member,addMarriage=false) {
  const dialog = element('dialog');
  dialog.style.cssText = 'width:min(32rem,94vw);max-height:90vh;overflow:auto;border:1px solid #aabdb2;border-radius:.8rem';
  const form = element('form');
  const fields = element('fieldset');
  const title = element('h2','Edit informasi anggota');
  dialog.setAttribute('aria-label',title.textContent);
  const initial = new Map();
  for (const key of ['nama','gender','tempatLahir','tanggalLahir','anakKe','pasangan','alamatDomisili','telepon']) {
    const label = $('form').elements[key].closest('label').cloneNode(true);
    const control = label.querySelector('input,select,textarea');
    control.removeAttribute('id');
    control.disabled = false;
    let value = String(member[key] ?? '');
    if (value === '-') value = '';
    if (key === 'tanggalLahir' && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      control.type = 'text';
      control.title = 'Untuk mengubah tanggal, gunakan YYYY-MM-DD';
    }
    if (control.tagName === 'SELECT' && !Array.from(control.options).some(o=>o.value === value)) {
      control.add(new Option(value || 'Belum diisi',value));
    }
    control.value = value; initial.set(key,control.value); fields.append(label);
  }
  const relation = relationForm(String(member.parentId || ''),String(member.id));
  fields.append(relation.group);
  const originalRelation = relation.value();
  if(addMarriage) relation.addMarriage();
  const fileLabel = element('label','Ganti foto (opsional)');
  const file = element('input'); file.type = 'file'; file.accept = 'image/*'; fileLabel.append(file);
  const preview = element('img',null,'avatar'); preview.alt = 'Pratinjau foto anggota'; preview.hidden = true;
  let selectedPhoto = Promise.resolve('');
  file.onchange = () => {
    preview.hidden = true; status.textContent = '';
    const selected = file.files[0];
    const pending = selected ? photoData(selected) : Promise.resolve('');
    selectedPhoto = pending;
    pending.then(src => { if (pending === selectedPhoto && src) { preview.src = src; preview.hidden = false; } })
      .catch(err => { if (pending === selectedPhoto) status.textContent = err.message; });
  };
  const pinLabel = element('label','PIN admin');
  const pin = element('input'); pin.type = 'password'; pin.required = true; pinLabel.append(pin);
  const submit = element('button','Simpan perubahan');
  const cancel = element('button','Batal'); cancel.type = 'button';
  const status = element('p'); status.setAttribute('role','status');
  fields.append(fileLabel,preview,pinLabel,submit,cancel); form.append(title,fields,status);
  dialog.append(form); document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  cancel.onclick = () => dialog.close();
  dialog.oncancel = event => { if (fields.disabled) event.preventDefault(); };
  form.onsubmit = async event => {
    event.preventDefault();
    if (fields.disabled) return;
    const changes = {};
    for (const [key,old] of initial) {
      const value = form.elements[key].value.trim();
      if (value !== old) changes[key] = value;
    }
    if (relation.value() !== originalRelation) changes.parentId = relation.value();
    if (!Object.keys(changes).length && !file.files.length) { status.textContent = 'Belum ada perubahan.'; return; }
    fields.disabled = true; status.textContent = 'Menyimpan perubahan…';
    try {
      const data = {action:'editMember',id:String(member.id),editVersion:member.editVersion,changes,pin:pin.value};
      if (file.files.length) data.fotoBase64 = await selectedPhoto;
      await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      dialog.close(); await load();
      if ($('retry').hidden) $('notice').textContent = 'Informasi anggota berhasil diperbarui.';
    } catch (err) {
      fields.disabled = false; pin.value = ''; status.textContent = err.message;
    }
  };
  dialog.showModal();
}
function planBranches(people,links,marriages) {
  const plans=new Map(), levels=new Map(), active=new Set();
  function generation(id) {
    if(levels.has(id)) return levels.get(id);
    if(active.has(id)) throw Error('Hubungan orang tua membentuk lingkaran.');
    active.add(id); let level=1;
    for(const p of links.get(id).parents) level=Math.max(level,1+generation(p));
    active.delete(id); levels.set(id,level); return level;
  }
  for(const id of people.keys()) { generation(id); plans.set(id,new Map()); }
  function anchor(a,b) {
    if(!b) return a;
    const delta=levels.get(a)-levels.get(b) || links.get(a).partners.size-links.get(b).partners.size || links.get(a).kids.size-links.get(b).kids.size;
    return delta>0 ? a : delta<0 ? b : [a,b].sort()[0];
  }
  const companions=new Set();
  function branch(a,b='') {
    const owner=anchor(a,b), other=b ? (owner===a ? b : a) : '';
    const groups=plans.get(owner);
    if(!groups.has(other)) groups.set(other,{other,kids:[],record:other && marriages.get(pairKey(owner,other))});
    if(other) companions.add(other);
    return groups.get(other);
  }
  for(const [id,rel] of links) {
    for(const spouse of rel.partners) branch(id,spouse);
    if(rel.parents.size) branch(...rel.parents).kids.push(people.get(id));
  }
  const roots=[];
  for(const [id,groups] of plans) {
    if(!links.get(id).parents.size && (groups.size || !companions.has(id))) roots.push(people.get(id));
    for(const group of groups.values()) group.kids.sort(compareBirthOrder);
  }
  return {plans,roots,depth:Math.max(0,...levels.values())};
}
function renderBranches(tree,model) {
  const queue=model.roots.map(member=>({member,list:tree}));
  let sequence=0;
  function childrenBelow(container,kids,controlHost,grouped=false) {
    const sub=element('ul'); container.append(sub);
    const panel=grouped ? container : sub;
    panel.id='descendants-'+(++sequence);
    panel.classList.add('descendant-panel');
    const toggle=element('button',null,'branch-toggle');
    toggle.type='button'; toggle.setAttribute('aria-controls',panel.id);
    function expand(open) {
      panel.hidden=!open;
      toggle.setAttribute('aria-expanded',String(open));
      toggle.textContent=open ? '▴ Tutup cabang' : '▾ Lihat '+kids.length+' anak';
    }
    toggle.onclick=()=>expand(panel.hidden);
    controlHost.append(toggle); expand(false);
    for(const child of kids) queue.push({member:child,list:sub});
  }
  for(let i=0;i<queue.length;i++) {
    const {member,list}=queue[i], id=String(member.id);
    const groups=[...model.plans.get(id).values()].sort((a,b)=>(a.record?.order || Infinity)-(b.record?.order || Infinity));
    const item=element('li'); list.append(item);
    const row=element('div',null,'family-generation');
    row.style.cssText='display:flex;align-items:center;width:max-content';
    const ownerCard=card(member,true), partnerCards=new Map();
    row.append(ownerCard); item.append(row);
    const partners=groups.filter(group=>group.other);
    const named=String(member.pasangan || '').trim();
    if(!links.get(id).partners.size && named && !['-','–','—'].includes(named)) partners.push({name:named});
    if(partners.length) {
      const bar=element('span'); bar.style.cssText='width:16px;border-top:2px solid #476653'; row.append(bar);
      const column=element('div'); column.style.cssText='display:grid'; row.append(column);
      for(const [index,group] of partners.entries()) {
        const partner=element('div'); partner.style.cssText='position:relative;display:flex;align-items:center;padding:.2rem 0'; column.append(partner);
        if(partners.length>1){const spine=element('span'); spine.style.cssText='position:absolute;border-left:2px solid #476653;left:0;top:'+(index===0?'50%':'0')+';bottom:'+(index===partners.length-1?'50%':'0');partner.append(spine);}
        const link=element('small',group.other && !links.get(id).partners.has(group.other)?'Orang tua':'Pasangan');
        link.style.cssText='width:68px;text-align:center;border-top:2px solid #476653;height:0;font-size:11px;color:#175d49';
        const box=group.other?card(people.get(group.other),true):element('article',group.name,'card');
        if(group.record) box.append(element('small',marriageText(group.record)));
        partnerCards.set(group.other,box); partner.append(link,box);
      }
    }
    const families=groups.filter(group=>group.kids.length);
    if(!families.length) continue;
    if(families.length===1 && (partners.length===0 || (partners.length===1 && families[0].other))) {
      childrenBelow(item,families[0].kids,partnerCards.get(families[0].other) || ownerCard); continue;
    }
    const branches=element('ul',null,'marriage-branches'); item.append(branches);
    for(const group of families) {
      const branch=element('li'); branches.append(branch);
      const label=group.other?'Anak '+member.nama+' dan '+people.get(group.other).nama:'Anak '+member.nama+' · satu orang tua tercatat';
      const caption=element('small',label); caption.style.cssText='padding:.25rem .65rem;border:1px solid #c5dacf;border-radius:.5rem;color:#175d49;background:#eff7f2;max-width:22rem;text-align:center';
      branch.append(caption); childrenBelow(branch,group.kids,partnerCards.get(group.other) || ownerCard,true);
    }
  }
}
function countGenerations(relations) {
  // Pasangan dan orang tua bersama berada pada tingkat yang sama.
  const peers = new Map();
  for (const [id, rel] of relations) peers.set(id, new Set(rel.partners));
  for (const {parents} of relations.values()) {
    const ids = [...parents];
    for (const id of ids.slice(1)) {
      peers.get(ids[0]).add(id);
      peers.get(id).add(ids[0]);
    }
  }
  const groups = new Map(), families = [];
  for (const id of peers.keys()) {
    if (groups.has(id)) continue;
    const family = {size:0, children:new Set(), pending:0, level:1};
    families.push(family);
    const queue = [id]; groups.set(id, family);
    for (let i=0; i<queue.length; i++) {
      family.size++;
      for (const other of peers.get(queue[i])) {
        if (!groups.has(other)) { groups.set(other,family); queue.push(other); }
      }
    }
  }
  for (const [id, rel] of relations) {
    const child = groups.get(id);
    for (const parentId of rel.parents) {
      const parent = groups.get(parentId);
      if (!parent.children.has(child)) { parent.children.add(child); child.pending++; }
    }
  }
  const ready = families.filter(f => !f.pending), counts = [];
  for (let i=0; i<ready.length; i++) {
    const family = ready[i], level = family.level-1;
    counts[level] = (counts[level] || 0) + family.size;
    for (const child of family.children) {
      child.level = Math.max(child.level, family.level+1);
      if (--child.pending === 0) ready.push(child);
    }
  }
  return counts;
}
function renderStatistics(rows) {
  const panel = $('ringkasan'), counts = countGenerations(links);
  const metrics = element('div',null,'family-metrics');
  for (const [label,value] of [['Total anggota terdaftar',rows.length],['Jumlah generasi',counts.length]]) {
    const tile = element('div',null,'metric');
    tile.append(element('span',label),element('strong',value)); metrics.append(tile);
  }
  panel.replaceChildren(element('h2','Ringkasan Keturunan'),metrics);
  if (!rows.length) { panel.append(element('p','Belum ada anggota terdaftar.')); return; }
  const charts = element('div',null,'family-charts');
  const composition = element('section',null,'stat-chart');
  composition.append(element('h3','Komposisi anggota'));
  const body = element('div',null,'composition-body'), donut = element('div',null,'family-donut');
  donut.setAttribute('aria-hidden','true');
  const legend = element('ul',null,'family-legend'), stops = [];
  const totals = [0,0,0];
  for (const member of rows) {
    const gender = String(member.gender || '').trim().toLowerCase();
    totals[gender === 'laki-laki' ? 0 : gender === 'perempuan' ? 1 : 2]++;
  }
  let used = 0;
  const percent = new Intl.NumberFormat('id-ID',{style:'percent',maximumFractionDigits:1});
  for (const [i,label] of ['Laki-laki','Perempuan','Belum diisi'].entries()) {
    const n = totals[i], color = ['#266c57','#ae7429','#738186'][i];
    if (i === 2 && !n) continue;
    const start = used/rows.length*100; used += n;
    stops.push(color+' '+start+'% '+(used/rows.length*100)+'%');
    const item = element('li'), dot = element('i'); dot.style.background = color;
    item.append(dot,element('span',label),element('b',n+' ('+percent.format(n/rows.length)+')')); legend.append(item);
  }
  donut.style.background = 'conic-gradient('+stops.join(',')+')';
  body.append(donut,legend); composition.append(body);
  const distribution = element('section',null,'stat-chart');
  distribution.append(element('h3','Anggota per generasi'));
  const max = Math.max(1,...counts);
  counts.forEach((n,i) => {
    const row = element('div',null,'generation-row'), track = element('div',null,'generation-track');
    const bar = element('span'); bar.style.width = (n/max*100)+'%'; track.append(bar);
    row.append(element('span','Generasi '+(i+1)),track,element('b',n)); distribution.append(row);
  });
  const unresolved = rows.length-counts.reduce((a,b)=>a+b,0);
  if (unresolved) distribution.append(element('p','Generasi belum dapat ditentukan: '+unresolved+' anggota.'));
  charts.append(composition,distribution); panel.append(charts);
}
function render(rows) {
  indexFamily(rows);
  if(people.size!==rows.length) throw Error('Ada ID anggota yang sama.');
  const tree=element('ul');
  const model=planBranches(people,links,marriages);
  renderBranches(tree,model);
  const empty = () => element('p','Belum ada data.');
  $('tree').replaceChildren(rows.length ? tree : empty());
  $('list').replaceChildren(...(rows.length ? rows.map(m=>card(m,false)) : [empty()]));
  filterMembers();
  const oldLabel = $('parents').closest('label');
  const nextGroup = relationForm(addGroup?.value() || '','');
  oldLabel.style.display = 'none';
  if (addGroup) addGroup.group.replaceWith(nextGroup.group); else oldLabel.after(nextGroup.group);
  addGroup = nextGroup;
  renderStatistics(rows);
  $('count').textContent = rows.length+' Anggota';
  $('pdf').disabled = !rows.length;
}
async function request(options) {
  const response = await fetch('/api/anggota',{cache:'no-store',...options});
  const raw = await response.text();
  let result;
  try {
    result = JSON.parse(raw);
  } catch {
    if (response.status === 404) throw new Error('Rute /api/anggota tidak ditemukan (HTTP 404). Periksa Root Directory Vercel dan pastikan folder api ikut diunggah.');
    throw new Error('Rute /api/anggota mengembalikan teks atau halaman web (HTTP '+response.status+'). Periksa deployment dan log fungsi Vercel.');
  }
  if (!response.ok) throw new Error(result?.error || 'Server mengembalikan HTTP '+response.status+'.');
  if (options?.method === 'POST' ? result?.ok !== true : !Array.isArray(result?.members)) {
    throw new Error('Isi respons /api/anggota tidak sesuai dengan format aplikasi.');
  }
  return result;
}
async function load() {
  $('parents').disabled = true; $('save').disabled = true;
  $('retry').hidden = true; $('notice').textContent = 'Memuat daftar anggota… Formulir sudah bisa diisi.';
  try {
    render((await request()).members);
    $('notice').textContent = ''; $('parents').disabled = false; $('save').disabled = false;
  } catch (err) {
    $('notice').textContent = err.message+' Isian tetap tersedia. Klik Muat ulang data sebelum menyimpan.';
    $('retry').hidden = false;
  }
}
$('retry').onclick = load;
async function photoData(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    try { await img.decode(); } catch { throw new Error('Foto tidak dapat dibaca. Pilih foto JPG atau PNG dari galeri.'); }
    const scale = Math.min(1,320/Math.max(img.width,img.height));
    const canvas = element('canvas'); canvas.width = Math.max(1,Math.round(img.width*scale));
    canvas.height = Math.max(1,Math.round(img.height*scale));
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    for (const quality of [0.75,0.55,0.35,0.18]) {
      const jpeg = canvas.toDataURL('image/jpeg',quality);
      if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= 47000) return jpeg;
    }
    throw new Error('Foto masih terlalu besar. Pilih gambar yang lebih kecil.');
  } finally { URL.revokeObjectURL(url); }
}
let photo = Promise.resolve('');
$('photo').onchange = () => {
  const file = $('photo').files[0]; $('preview').hidden = true;
  const pending = file ? photoData(file) : Promise.resolve('');
  photo = pending;
  pending.then(src=>{
    if (photo === pending && src) { $('preview').src = src; $('preview').hidden = false; }
  }).catch(()=>{ if (photo === pending) $('message').textContent = 'Foto tidak terbaca. Pilih gambar lain.'; });
};
$('form').onsubmit = async event => {
  event.preventDefault();
  if ($('fields').disabled || $('save').disabled) return;
  const data = Object.fromEntries(new FormData($('form')));
  data.parentId = addGroup.value();
  for (const key of Object.keys(data)) data[key] = data[key].trim();
  if (!data.nama || !data.diinputOleh) { $('message').textContent = 'Isi nama anggota dan penginput.'; return; }
  $('fields').disabled = true; $('message').textContent = 'Menyimpan…';
  try {
    data.fotoBase64 = await photo;
    await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  } catch (err) {
    $('fields').disabled = false;
    $('message').textContent = 'Belum terkonfirmasi. '+err.message+' Periksa Sheet sebelum mengirim ulang.'; return;
  }
  $('form').reset(); addGroup.group.remove(); addGroup=null; photo = Promise.resolve(''); $('preview').hidden = true;
  $('fields').disabled = false; $('message').textContent = 'Anggota berhasil disimpan.'; await load();
};
function setupTreeZoom() {
  const tree = $('tree');
  const controls = element('div');
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Ukuran diagram');
  controls.style.cssText = 'display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin:.5rem 0';
  const value = element('output','100%');
  value.setAttribute('aria-label','Ukuran diagram saat ini');
  value.style.cssText = 'min-width:4ch;text-align:center;font-variant-numeric:tabular-nums';
  let percent = 100;
  function button(text,label,action) {
    const btn = element('button',text);
    btn.type = 'button'; btn.title = label; btn.setAttribute('aria-label',label);
    btn.style.cssText = 'min-width:44px;min-height:44px';
    btn.onclick = action;
    return btn;
  }
  function apply(next) {
    percent = Math.max(25,Math.min(200,next));
    tree.style.zoom = String(percent/100);
    value.textContent = percent+'%';
    smaller.disabled = percent === 25;
    larger.disabled = percent === 200;
  }
  const smaller = button('−','Perkecil diagram',()=>apply(percent-25));
  const larger = button('+','Perbesar diagram',()=>apply(percent+25));
  const reset = button('Ukuran asli','Kembali ke ukuran asli',()=>apply(100));
  controls.append(smaller,value,larger,reset);
  tree.parentElement.before(controls);
}
setupTreeZoom();
const pdfMode = element('select');
pdfMode.setAttribute('aria-label','Format PDF F4');
pdfMode.add(new Option('2 halaman F4 · Seluruh keluarga','all'));
pdfMode.add(new Option('1 halaman F4 · Cabang yang dibuka','open'));
$('pdf').before(pdfMode);
const pdfStatus = element('small'); pdfStatus.setAttribute('role','status'); $('pdf').after(pdfStatus);
function printFamilies(full) {
  const blocks = [];
  for (const row of $('tree').querySelectorAll('.family-generation')) {
    if (!full && row.closest('[hidden]')) continue;
    const cards = [...row.querySelectorAll('article')], owner = cards[0];
    const member = people.get(owner.dataset.memberId);
    const root = !row.closest('.descendant-panel');
    for (const host of cards) {
      const toggle = host.querySelector('.branch-toggle');
      if (host === owner && !toggle && (cards.length > 1 || !root)) continue;
      const title = [member.nama];
      if (host !== owner) title.push(people.get(host.dataset.memberId)?.nama || host.firstChild.textContent);
      const children = [];
      if (toggle && (full || toggle.getAttribute('aria-expanded') === 'true')) {
        const panel = $(toggle.getAttribute('aria-controls'));
        const list = panel.matches('ul') ? panel : panel.querySelector(':scope > ul');
        for (const li of list.children) {
          const child = people.get(li.querySelector(':scope > .family-generation > article').dataset.memberId);
          children.push(child.nama);
        }
      }
      if (host === owner && !children.length && !root && cards.length === 1) continue;
      blocks.push({names:title,children,root});
    }
  }
  return blocks;
}
function familyPDF(full) {
  const groups = printFamilies(full);
  if (!groups.length) throw Error('Buka diagram setelah data anggota selesai dimuat.');
  const pdf = new window.jspdf.jsPDF({orientation:'landscape',format:[330,210],unit:'mm',compress:true});
  const pages = full && groups.length>1 ? 2 : 1;
  const ancestor = (groups.find(g=>g.root) || groups[0]).names.join(' & ');
  const margin=16, pageWidth=pdf.internal.pageSize.getWidth(), pageHeight=pdf.internal.pageSize.getHeight();
  pdf.setFontSize(10);
  const header=pdf.splitTextToSize(ancestor,pageWidth-2*margin-20);
  const contentTop=margin+10+header.length*4.5;
  const available=pageHeight-margin-contentTop;
  // Lay out whole family groups in reading order, balancing columns and pages.
  const columns = Math.min(groups.length,3*pages);
  const perPage = Math.ceil(columns/pages);
  const width = (pageWidth-2*margin-(perPage-1)*5)/perPage;
  let layouts, buckets, font;
  for (font=12; ; font*=0.93) {
    const line = font*0.46;
    layouts = groups.map(g=>{
      pdf.setFont('helvetica','bold'); pdf.setFontSize(font);
      const cell=(width-(g.names.length-1)*4)/g.names.length;
      const names=g.names.map(name=>pdf.splitTextToSize(String(name),cell-5));
      const headHeight=Math.max(...names.map(lines=>lines.length))*line+3;
      pdf.setFont('helvetica','normal');
      const kids=g.children.map(c=>pdf.splitTextToSize(c,width-11));
      return {names,cell,kids,headHeight,height:headHeight+2+line*kids.reduce((n,k)=>n+k.length,0)};
    });
    function pack(limit) {
      const result=[[]]; let height=0;
      for (const box of layouts) {
        if (height && height+box.height+2>limit) { result.push([]); height=0; }
        result[result.length-1].push(box); height+=box.height+2;
      }
      return result;
    }
    let low=Math.max(...layouts.map(b=>b.height+2)), high=layouts.reduce((h,b)=>h+b.height+2,0);
    for(let i=0;i<22;i++){ const mid=(low+high)/2; if(pack(mid).length>columns) low=mid; else high=mid; }
    if(high<=available-0.01) { buckets=pack(high+0.001); break; }
    if(font<5) throw Error('Data terlalu padat. Pilih satu halaman dan buka cabang yang ingin dicetak.');
  }
  // Ensure a populated second page even when all groups are equally compact.
  while(buckets.length<columns) {
    const at=buckets.findIndex(col=>col.length>1); if(at<0) break;
    buckets.splice(at+1,0,buckets[at].splice(Math.ceil(buckets[at].length/2)));
  }
  for(let page=0; page<pages; page++) {
    if(page) pdf.addPage([330,210],'landscape');
    pdf.setTextColor('#234638'); pdf.setFont('helvetica','bold'); pdf.setFontSize(16);
    pdf.text('Silsilah Keluarga',margin,margin+2); pdf.setFontSize(10); pdf.setFont('helvetica','normal');
    header.forEach((text,i)=>pdf.text(text,margin,margin+8+i*4.5));
    pdf.text((page+1)+' / '+pages,pageWidth-margin,margin+2,{align:'right'});
    for(let col=0;col<perPage;col++) {
      const x=margin+col*(width+5); let y=contentTop; const line=font*0.46;
      for(const box of buckets[page*perPage+col] || []) {
        if(y+box.height>pageHeight-margin+0.01) throw Error('Kelompok keluarga melewati batas cetak.');
        pdf.setFontSize(font); pdf.setFont('helvetica','bold'); pdf.setDrawColor('#829786');
        box.names.forEach((lines,i)=>{
          const left=x+i*(box.cell+4);
          if(i) pdf.line(left-4,y+box.headHeight/2,left,y+box.headHeight/2);
          pdf.setFillColor('#EAF2EB'); pdf.roundedRect(left,y,box.cell,box.headHeight,1,1,'F');
          lines.forEach((text,j)=>pdf.text(text,left+box.cell/2,y+line*(j+1),{align:'center'}));
        });
        y+=box.headHeight; pdf.setFont('helvetica','normal'); pdf.setDrawColor('#829786');
        for(const child of box.kids){
          pdf.line(x+3,y,x+3,y+line*.6); pdf.line(x+3,y+line*.6,x+6,y+line*.6);
          const top=y; for(const txt of child){ pdf.text(txt,x+8,y+line*.85); y+=line; }
          if(child!==box.kids[box.kids.length-1]) pdf.line(x+3,top+line*.6,x+3,y);
        }
        y+=4;
      }
    }
  }
  return pdf;
}
$('pdf').onclick = () => {
  try {
    const pdf=familyPDF(pdfMode.value==='all');
    pdf.save('SilsilahKu-Nama-Pasangan-F4-'+pdf.getNumberOfPages()+'-halaman.pdf');
    pdfStatus.textContent='PDF F4 siap · '+pdf.getNumberOfPages()+' halaman';
  } catch(error) { pdfStatus.textContent='Gagal membuat PDF. '+error.message; }
};
load();
