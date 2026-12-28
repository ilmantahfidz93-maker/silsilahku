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
const orderLabel = element('label','Anak ke- (opsional)');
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
  if (!Array.isArray(r) || r.length !== 4 || !r.every(v=>typeof v === 'string')) throw Error('Hubungan tidak valid.');
  return r;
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
  return {group, value() {
    const values = selects.map(s=>s.value);
    return values.slice(1).some(Boolean) ? 'rel:'+JSON.stringify(values) : values[0];
  }};
}
function indexFamily(rows) {
  people = new Map(rows.map(m=>[String(m.id),m]));
  links = new Map([...people.keys()].map(id=>[id,{parents:new Set(),partners:new Set(),kids:new Set()}]));
  function connect(parent,child) {
    if (links.has(parent) && links.has(child)) {
      links.get(child).parents.add(parent); links.get(parent).kids.add(child);
    }
  }
  for (const [id,m] of people) {
    const [first,second,spouse] = familyRefs_(String(m.parentId || ''));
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
function card(member, compact) {
  const box = element('article',null,'card');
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
    if (member.telepon) box.append(element('p','No. telepon/WA: '+member.telepon));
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
function openEdit(member) {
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
function coupleNode(member) {
  const main = card(member,true);
  const partners = Array.from(links.get(String(member.id)).partners,id=>card(people.get(id),true));
  const name = String(member.pasangan || '').trim();
  if (!partners.length && name && !['-','–','—'].includes(name)) {
    const named = element('article',null,'card');
    named.append(element('b',name)); partners.push(named);
  }
  if (!partners.length) return main;
  const pair = element('div',null,'couple-node');
  pair.style.cssText = 'display:inline-flex;align-items:center;width:max-content;vertical-align:middle';
  const column = element('div');
  column.style.cssText = 'display:grid;gap:.5rem;position:relative';
  const bridge = element('span');
  bridge.style.cssText = 'display:block;width:18px;border-top:2px solid #17745a';
  pair.append(main,bridge,column);
  partners.forEach((partner,i)=>{
    const row = element('div');
    row.style.cssText = 'position:relative;display:flex;align-items:center';
    if (partners.length > 1) {
      const spine = element('span');
      spine.style.cssText = 'position:absolute;left:0;border-left:2px solid #17745a;top:'+(i===0?'50%':'-.5rem')+';bottom:'+(i===partners.length-1?'50%':'0');
      row.append(spine);
    }
    const line = element('span','Pasangan');
    line.style.cssText = 'position:relative;display:block;box-sizing:border-box;width:64px;height:0;border-top:2px solid #17745a;color:#175d49;font:11px/1.5 sans-serif;text-align:center';
    row.append(line,partner); column.append(row);
  });
  return pair;
}
function render(rows) {
  indexFamily(rows);
  const children = new Map(rows.map(m=>[String(m.id),[]]));
  if (children.size !== rows.length) throw new Error('Ada ID anggota yang sama. Periksa Sheet Anggota.');
  const roots = [];
  for (const m of rows) {
    const [parent] = links.get(String(m.id)).parents;
    (parent && children.has(parent) ? children.get(parent) : roots).push(m);
  }
  for (const siblings of children.values()) siblings.sort(compareBirthOrder);
  const tree = element('ul');
  const branches = roots.filter(m=>{
    const id = String(m.id), rel = links.get(id);
    if (children.get(id).length) return true;
    if (rel.kids.size) return false;
    if (!rel.partners.size) return true;
    return ![...rel.partners].some(p=>links.get(p).parents.size || children.get(p).length || p < id);
  });
  const queue = branches.map(m=>({m,level:1,list:tree}));
  let depth = 0;
  for (let i=0;i<queue.length;i++) {
    const {m,level,list} = queue[i];
    depth = Math.max(depth,level);
    const li = element('li');
    li.append(coupleNode(m)); list.append(li);
    const kids = children.get(String(m.id));
    if (kids.length) {
      const sub = element('ul'); li.append(sub);
      for (const child of kids) queue.push({m:child,level:level+1,list:sub});
    }
  }
  const empty = () => element('p','Belum ada data.');
  const cycle = queue.length + roots.length - branches.length !== rows.length;
  $('tree').replaceChildren(rows.length ? tree : empty());
  if (cycle) $('tree').append(element('p','Sebagian hubungan membentuk lingkaran. Periksa kolom parentId di Sheet.'));
  $('list').replaceChildren(...(rows.length ? rows.map(m=>card(m,false)) : [empty()]));
  const oldLabel = $('parents').closest('label');
  const nextGroup = relationForm(addGroup?.value() || '','');
  oldLabel.style.display = 'none';
  if (addGroup) addGroup.group.replaceWith(nextGroup.group); else oldLabel.after(nextGroup.group);
  addGroup = nextGroup;
  $('summary').replaceChildren(...(rows.length ? rows.map(m=>{
    const row = element('div',null,'row');
    row.append(element('b',m.nama),element('small',m.alamatDomisili || '–')); return row;
  }) : [empty()]));
  $('total').textContent = rows.length; $('count').textContent = rows.length+' Anggota';
  $('depth').textContent = cycle ? 'Periksa data' : depth;
  $('gender').textContent = ['Laki-laki','Perempuan'].map(g=>rows.filter(m=>m.gender === g).length).join(' / ');
  $('pdf').disabled = !rows.length || cycle;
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
  $('form').reset(); photo = Promise.resolve(''); $('preview').hidden = true;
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
$('pdf').onclick = async () => {
  const btn = $('pdf'); btn.disabled = true;
  try {
    const canvas = await window.html2canvas($('tree'),{scale:2,useCORS:true,backgroundColor:'#ffffff',onclone:doc=>{doc.getElementById('tree').style.zoom='1';}});
    const pdf = new window.jspdf.jsPDF({orientation:canvas.width>=canvas.height?'landscape':'portrait',unit:'pt',format:'a4'});
    const size = pdf.internal.pageSize;
    const scale = Math.min((size.getWidth()-32)/canvas.width,(size.getHeight()-32)/canvas.height);
    pdf.addImage(canvas.toDataURL('image/png'),'PNG',16,16,canvas.width*scale,canvas.height*scale);
    pdf.save('SilsilahKu.pdf');
  } catch { window.print(); } finally { btn.disabled = false; }
};
load();
