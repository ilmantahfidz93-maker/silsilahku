(function () {
  var API_URL = 'https://script.google.com/macros/s/AKfycbzjQ-vEilwwjzNPacJcd7Nu4i6Jyvt5egWyljWM0ygyphReXAqNFLJn7347slh9omEd/exec';
  var allMembers = [];
  var currentZoom = 1;
  var fotoBase64 = '';

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&', '<': '<', '>': '>', '"': '"', "'": ''' }[c];
    });
  }

  function dateOnly(v) {
    if (!v) return '-';
    var s = String(v).trim();
    if (!s || s === '-') return '-';
    var m = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    if (s.indexOf('GMT') > -1 || s.indexOf('T') > -1) {
      var d = new Date(s);
      if (!isNaN(d.getTime())) {
        var mm = String(d.getMonth() + 1);
        var dd = String(d.getDate());
        if (mm.length < 2) mm = '0' + mm;
        if (dd.length < 2) dd = '0' + dd;
        return d.getFullYear() + '-' + mm + '-' + dd;
      }
    }
    return s.split(' ')[0];
  }

  function validUrl(u) {
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(String(u || '').trim());
  }

  function switchTab(tab) {
    var tabs = ['pohon', 'diagram', 'input', 'ringkasan'];
    for (var i = 0; i < tabs.length; i++) {
      var t = tabs[i];
      var sec = document.getElementById('tab-' + t);
      var btn = document.getElementById('btn-' + t);
      if (sec) sec.classList.toggle('hidden', t !== tab);
      if (btn) {
        btn.className = t === tab
          ? 'px-3 py-1.5 rounded-lg bg-white text-emerald-800 text-sm font-semibold'
          : 'px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold';
      }
    }
    if (tab === 'diagram') renderTree();
    if (tab === 'ringkasan') renderSummary();
  }

  function hierarchy() {
    var set = {}, map = {}, roots = [], orphans = [], i, m, id, pid;
    for (i = 0; i < allMembers.length; i++) {
      id = String(allMembers[i].id);
      set[id] = 1;
      map[id] = [];
    }
    for (i = 0; i < allMembers.length; i++) {
      m = allMembers[i];
      pid = String(m.parentId || '').trim();
      if (!pid) roots.push(m);
      else if (set[pid]) map[pid].push(m);
      else orphans.push(m);
    }
    return { map: map, roots: roots.concat(orphans), orphanCount: orphans.length };
  }

  function avatar(m, cls) {
    if (m.fotoUrl) {
      return '<img src="' + esc(m.fotoUrl) + '" alt="' + esc(m.nama) + '" class="' + cls + ' rounded-full object-cover border border-slate-200 shrink-0" />';
    }
    var init = (String(m.nama || '?').trim().charAt(0) || '?').toUpperCase();
    var bg = m.gender === 'Laki-laki' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700';
    return '<div class="' + cls + ' rounded-full ' + bg + ' flex items-center justify-center font-bold text-sm shrink-0">' + esc(init) + '</div>';
  }

  function renderMembers() {
    var list = document.getElementById('family-list');
    var cnt = document.getElementById('total-count');
    if (cnt) cnt.innerText = allMembers.length + ' Anggota';
    if (!list) return;
    if (!allMembers.length) {
      list.innerHTML = '<p class="col-span-full text-center text-slate-400 py-10">Belum ada data.</p>';
      return;
    }
    var out = '';
    for (var i = 0; i < allMembers.length; i++) {
      var m = allMembers[i], pName = 'Generasi Awal';
      for (var j = 0; j < allMembers.length; j++) {
        if (String(allMembers[j].id) === String(m.parentId)) { pName = allMembers[j].nama; break; }
      }
      var badge = m.gender === 'Laki-laki' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700';
      var tgl = dateOnly(m.tanggalLahir);
      var ttl = (m.tempatLahir && m.tempatLahir !== '-') ? (m.tempatLahir + ', ' + tgl) : tgl;
      out += '<div class="bg-white p-4 rounded-xl shadow-sm border border-slate-200">' +
        '<div class="flex items-start gap-3 mb-2">' + avatar(m, 'w-12 h-12') +
        '<div class="flex-1 min-w-0"><div class="flex justify-between items-start gap-2">' +
        '<h3 class="font-bold text-base text-slate-800 truncate">' + esc(m.nama) + '</h3>' +
        '<span class="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ' + badge + '">' + esc(m.gender) + '</span></div>' +
        '<p class="text-[11px] text-slate-500">' + esc(ttl) + '</p></div></div>' +
        '<div class="text-xs text-slate-600 space-y-1">' +
        '<p><span class="font-semibold">Pasangan:</span> ' + esc(m.pasangan || '-') + '</p>' +
        '<p><span class="font-semibold">Domisili:</span> ' + esc(m.alamatDomisili || '-') + '</p>' +
        '<p><span class="font-semibold">Anak dari:</span> ' + esc(pName) + '</p></div></div>';
    }
    list.innerHTML = out;
  }

  function renderTree() {
    var wrap = document.getElementById('tree-wrapper');
    var note = document.getElementById('orphan-note');
    if (!wrap) return;
    if (note) note.classList.add('hidden');
    if (!allMembers.length) {
      wrap.innerHTML = '<p class="text-center text-slate-400 py-12 text-sm">Belum ada data untuk diagram pohon.</p>';
      return;
    }
    var h = hierarchy();
    if (h.orphanCount > 0 && note) {
      note.classList.remove('hidden');
      note.innerText = 'Catatan: ' + h.orphanCount + ' anggota memiliki ParentID yang tidak ditemukan.';
    }
    var seen = {};
    function nodeHtml(n) {
      var id = String(n.id);
      if (seen[id]) return '';
      seen[id] = 1;
      var kids = h.map[id] || [], kHtml = '';
      for (var i = 0; i < kids.length; i++) if (!seen[String(kids[i].id)]) kHtml += nodeHtml(kids[i]);
      var tone = n.gender === 'Laki-laki' ? 'border-blue-300 bg-blue-50/40' : 'border-pink-300 bg-pink-50/40';
      var tgl = dateOnly(n.tanggalLahir);
      var ttl = (n.tempatLahir && n.tempatLahir !== '-') ? (n.tempatLahir + ', ' + tgl) : tgl;
      var sp = (n.pasangan && n.pasangan !== '-') ? '<div class="text-[10px] text-slate-600 mt-1 truncate">Pasangan: ' + esc(n.pasangan) + '</div>' : '';
      var dm = (n.alamatDomisili && n.alamatDomisili !== '-') ? '<div class="text-[10px] text-slate-500 truncate">' + esc(n.alamatDomisili) + '</div>' : '';
      return '<li><div class="w-52 rounded-xl border-2 ' + tone + ' px-3 py-2.5 shadow-sm bg-white text-left">' +
        '<div class="flex items-center gap-2">' + avatar(n, 'w-9 h-9') +
        '<div class="min-w-0 flex-1"><div class="font-bold text-xs text-slate-800 truncate">' + esc(n.nama) + '</div>' +
        '<div class="text-[10px] text-slate-500 truncate">' + esc(ttl) + '</div></div></div>' + sp + dm + '</div>' +
        (kHtml ? '<ul>' + kHtml + '</ul>' : '') + '</li>';
    }
    var rHtml = '';
    for (var r = 0; r < h.roots.length; r++) rHtml += nodeHtml(h.roots[r]);
    wrap.innerHTML = '<ul>' + rHtml + '</ul>';
  }

  function renderSummary() {
    var h = hierarchy(), male = 0, female = 0, married = 0, i;
    for (i = 0; i < allMembers.length; i++) {
      if (allMembers[i].gender === 'Laki-laki') male++;
      else if (allMembers[i].gender === 'Perempuan') female++;
      if (allMembers[i].pasangan && String(allMembers[i].pasangan).trim() !== '' && allMembers[i].pasangan !== '-') married++;
    }
    var maxGen = 0, seen = {};
    function walk(n, lv) {
      var id = String(n.id);
      if (seen[id]) return;
      seen[id] = 1;
      if (lv > maxGen) maxGen = lv;
      var kids = h.map[id] || [];
      for (var k = 0; k < kids.length; k++) walk(kids[k], lv + 1);
    }
    for (i = 0; i < h.roots.length; i++) walk(h.roots[i], 1);
    document.getElementById('stat-total').innerText = String(allMembers.length);
    document.getElementById('stat-generasi').innerText = String(maxGen);
    document.getElementById('stat-gender').innerText = male + ' / ' + female;
    document.getElementById('stat-menikah').innerText = String(married);
    var list = document.getElementById('summary-list');
    if (!list) return;
    if (!allMembers.length) {
      list.innerHTML = '<p class="text-center py-6 text-slate-400 text-sm">Belum ada data keturunan.</p>';
      return;
    }
    function desc(id, s) {
      var sid = String(id);
      if (s[sid]) return 0;
      s[sid] = 1;
      var kids = h.map[sid] || [], t = kids.length;
      for (var c = 0; c < kids.length; c++) t += desc(kids[c].id, s);
      return t;
    }
    var rows = [];
    for (i = 0; i < allMembers.length; i++) {
      rows.push({ m: allMembers[i], d: (h.map[String(allMembers[i].id)] || []).length, t: desc(allMembers[i].id, {}) });
    }
    rows.sort(function (a, b) { return (b.t - a.t) || (b.d - a.d); });
    var out = '';
    for (i = 0; i < rows.length; i++) {
      out += '<div class="flex flex-wrap items-center justify-between gap-2 px-6 py-4">' +
        '<div class="flex items-center gap-3">' + avatar(rows[i].m, 'w-10 h-10') +
        '<div><p class="font-semibold text-slate-800">' + esc(rows[i].m.nama) + '</p>' +
        '<p class="text-xs text-slate-500">' + esc(rows[i].m.gender || '-') + ' · Pasangan: ' + esc(rows[i].m.pasangan || '-') + '</p></div></div>' +
        '<div class="flex items-center gap-2 text-xs font-bold">' +
        '<span class="bg-slate-100 text-slate-700 px-3 py-1 rounded-full">' + rows[i].d + ' Anak</span>' +
        '<span class="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">' + rows[i].t + ' Total Keturunan</span></div></div>';
    }
    list.innerHTML = out;
  }

  function fillParents() {
    var sel = document.getElementById('parentId');
    if (!sel) return;
    var out = '<option value="">-- Generasi Pertama / Tidak Diketahui --</option>';
    for (var i = 0; i < allMembers.length; i++) {
      out += '<option value="' + esc(allMembers[i].id) + '">' + esc(allMembers[i].nama) + '</option>';
    }
    sel.innerHTML = out;
  }

  function compressFile(file, cb) {
    var r = new FileReader();
    r.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        var max = 320, w = img.width, h = img.height;
        if (w > h && w > max) { h = Math.round(h * max / w); w = max; }
        else if (h > max) { w = Math.round(w * max / h); h = max; }
        var c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        cb(c.toDataURL('image/jpeg', 0.75));
      };
      img.src = ev.target.result;
    };
    r.readAsDataURL(file);
  }

  function exportPdf() {
    renderTree();
    var wrap = document.getElementById('tree-wrapper');
    var btn = document.getElementById('btn-pdf');
    if (!wrap || !window.html2canvas || !window.jspdf) { window.print(); return; }
    var prev = wrap.style.transform;
    wrap.style.transform = 'scale(1)';
    if (btn) { btn.disabled = true; btn.innerText = 'Menyiapkan PDF...'; }
    window.html2canvas(wrap, { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(function (canvas) {
      var pdf = new window.jspdf.jsPDF({ orientation: canvas.width >= canvas.height ? 'l' : 'p', unit: 'pt', format: 'a4' });
      var pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), m = 24;
      var ratio = Math.min((pw - m * 2) / canvas.width, (ph - m * 2) / canvas.height);
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pw - canvas.width * ratio) / 2, (ph - canvas.height * ratio) / 2, canvas.width * ratio, canvas.height * ratio);
      pdf.save('SilsilahKu-Diagram-Pohon.pdf');
    }).catch(function () {
      window.print();
    }).then(function () {
      wrap.style.transform = prev || ('scale(' + currentZoom + ')');
      if (btn) { btn.disabled = false; btn.innerText = 'Unduh PDF'; }
    });
  }

  function loadData() {
    var loader = document.getElementById('loading');
    var banner = document.getElementById('api-banner');
    if (!validUrl(API_URL)) {
      if (banner) { banner.classList.remove('hidden'); banner.innerText = 'API_URL belum diisi URL /exec Google Apps Script.'; }
      renderMembers(); fillParents(); renderTree(); renderSummary();
      return;
    }
    if (banner) banner.classList.add('hidden');
    if (loader) loader.classList.remove('hidden');
    fetch(API_URL + '?t=' + Date.now())
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var j = JSON.parse(t);
        if (!j || j.status !== 'success') throw new Error((j && j.message) || 'Respon tidak valid');
        allMembers = j.data || [];
      })
      .catch(function (e) {
        if (banner) { banner.classList.remove('hidden'); banner.innerText = 'Gagal memuat data: ' + e.message; }
      })
      .then(function () {
        if (loader) loader.classList.add('hidden');
        renderMembers(); fillParents(); renderTree(); renderSummary();
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var nav = document.getElementById('nav-tabs');
    if (nav) {
      nav.addEventListener('click', function (e) {
        var el = e.target;
        while (el && el !== nav && !el.getAttribute('data-tab')) el = el.parentNode;
        if (el && el.getAttribute('data-tab')) switchTab(el.getAttribute('data-tab'));
      });
    }

    function zoom() {
      var w = document.getElementById('tree-wrapper'), l = document.getElementById('zoom-label');
      if (w) w.style.transform = 'scale(' + currentZoom + ')';
      if (l) l.innerText = Math.round(currentZoom * 100) + '%';
    }

    document.getElementById('zoom-out').addEventListener('click', function () { currentZoom = Math.max(0.5, Number((currentZoom - 0.1).toFixed(1))); zoom(); });
    document.getElementById('zoom-in').addEventListener('click', function () { currentZoom = Math.min(1.5, Number((currentZoom + 0.1).toFixed(1))); zoom(); });
    document.getElementById('zoom-reset').addEventListener('click', function () { currentZoom = 1; zoom(); });
    document.getElementById('btn-pdf').addEventListener('click', exportPdf);

    var fInp = document.getElementById('fotoInput'), fPrev = document.getElementById('fotoPreview'), fDel = document.getElementById('btn-hapus-foto');
    if (fInp) {
      fInp.addEventListener('change', function () {
        var file = fInp.files && fInp.files[0];
        if (!file) return;
        compressFile(file, function (b64) {
          fotoBase64 = b64;
          fPrev.src = b64;
          fPrev.classList.remove('hidden');
          fDel.classList.remove('hidden');
        });
      });
    }
    if (fDel) {
      fDel.addEventListener('click', function () {
        fotoBase64 = '';
        fInp.value = '';
        fPrev.src = '';
        fPrev.classList.add('hidden');
        fDel.classList.add('hidden');
      });
    }

    var form = document.getElementById('family-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var btn = document.getElementById('btn-submit'), msg = document.getElementById('status-msg');
        if (!validUrl(API_URL)) { if (msg) msg.innerText = 'Isi API_URL terlebih dahulu.'; return; }
        btn.disabled = true; btn.innerText = 'Menyimpan...';
        var payload = {
          nama: document.getElementById('nama').value.trim(),
          gender: document.getElementById('gender').value,
          tempatLahir: document.getElementById('tempatLahir').value.trim(),
          tanggalLahir: document.getElementById('tanggalLahir').value,
          parentId: document.getElementById('parentId').value,
          pasangan: document.getElementById('pasangan').value.trim(),
          alamatDomisili: document.getElementById('alamatDomisili').value.trim(),
          fotoBase64: fotoBase64,
          diinputOleh: document.getElementById('diinputOleh').value.trim()
        };
        fetch(API_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        })
          .then(function () {
            form.reset();
            fotoBase64 = '';
            fPrev.src = ''; fPrev.classList.add('hidden'); fDel.classList.add('hidden');
            if (msg) msg.innerText = 'Data terkirim. Memperbarui...';
            setTimeout(function () { loadData(); switchTab('diagram'); if (msg) msg.innerText = ''; }, 2500);
          })
          .catch(function (err) { if (msg) msg.innerText = 'Gagal mengirim: ' + err.message; })
          .then(function () { btn.disabled = false; btn.innerText = 'Simpan ke SilsilahKu'; });
      });
    }
    loadData();
  });
})();
