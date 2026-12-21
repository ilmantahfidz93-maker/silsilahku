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
  if (!compact) box.append(element('p','Pasangan: '+(member.pasangan || '–')));
  box.append(element('p','Domisili: '+(member.alamatDomisili || '–')));
  if (!compact) {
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
function render(rows) {
  const children = new Map(rows.map(m=>[String(m.id),[]]));
  if (children.size !== rows.length) throw new Error('Ada ID anggota yang sama. Periksa Sheet Anggota.');
  const roots = [];
  for (const m of rows) {
    const parent = String(m.parentId ?? '').trim();
    (parent && children.has(parent) ? children.get(parent) : roots).push(m);
  }
  const tree = element('ul');
  const queue = roots.map(m=>({m,level:1,list:tree}));
  let depth = 0;
  for (let i=0;i<queue.length;i++) {
    const {m,level,list} = queue[i];
    depth = Math.max(depth,level);
    const li = element('li');
    li.append(card(m,true)); list.append(li);
    const kids = children.get(String(m.id));
    if (kids.length) {
      const sub = element('ul'); li.append(sub);
      for (const child of kids) queue.push({m:child,level:level+1,list:sub});
    }
  }
  const empty = () => element('p','Belum ada data.');
  const cycle = queue.length !== rows.length;
  $('tree').replaceChildren(rows.length ? tree : empty());
  if (cycle) $('tree').append(element('p','Sebagian hubungan membentuk lingkaran. Periksa kolom parentId di Sheet.'));
  $('list').replaceChildren(...(rows.length ? rows.map(m=>card(m,false)) : [empty()]));
  $('parents').replaceChildren(new Option('-- Generasi Pertama --',''),...rows.map(m=>new Option(m.nama,String(m.id))));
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
    const img = new Image(); img.src = url; await img.decode();
    const scale = Math.min(1,320/Math.max(img.width,img.height));
    const canvas = element('canvas'); canvas.width = Math.max(1,Math.round(img.width*scale));
    canvas.height = Math.max(1,Math.round(img.height*scale));
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height); return canvas.toDataURL('image/jpeg',0.75);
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
$('pdf').onclick = async () => {
  const btn = $('pdf'); btn.disabled = true;
  try {
    const canvas = await window.html2canvas($('tree'),{scale:2,useCORS:true,backgroundColor:'#ffffff'});
    const pdf = new window.jspdf.jsPDF({orientation:canvas.width>=canvas.height?'landscape':'portrait',unit:'pt',format:'a4'});
    const size = pdf.internal.pageSize;
    const scale = Math.min((size.getWidth()-32)/canvas.width,(size.getHeight()-32)/canvas.height);
    pdf.addImage(canvas.toDataURL('image/png'),'PNG',16,16,canvas.width*scale,canvas.height*scale);
    pdf.save('SilsilahKu.pdf');
  } catch { window.print(); } finally { btn.disabled = false; }
};
load();
