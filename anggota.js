export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  const fail = (code,error) => res.status(code).json({error});
  if (!['GET','POST'].includes(req.method)) {
    res.setHeader('Allow','GET, POST');
    return fail(405,'Metode tidak tersedia.');
  }
  const url = process.env.APPS_SCRIPT_URL?.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || '')) return fail(503,'Periksa APPS_SCRIPT_URL di Vercel lalu deploy ulang.');
  const options = {method:req.method,signal:AbortSignal.timeout(25000)};
  if (req.method === 'POST') {
    let data = req.body;
    try { if (typeof data === 'string') data = JSON.parse(data); } catch { return fail(400,'JSON tidak valid.'); }
    if (!data || typeof data.nama !== 'string' || !data.nama.trim() || typeof data.diinputOleh !== 'string' || !data.diinputOleh.trim() || !['Laki-laki','Perempuan'].includes(data.gender)) return fail(400,'Lengkapi nama, jenis kelamin dan penginput.');
    options.headers = {'Content-Type':'text/plain;charset=utf-8'};
    options.body = JSON.stringify(data);
    if (Buffer.byteLength(options.body)>400000) return fail(413,'Data terlalu besar.');
  }
  try {
    const response = await fetch(url,options);
    if (!response.ok) return fail(502,'Google Apps Script mengembalikan HTTP '+response.status+'.');
    const result = await response.json();
    if (!result || result.error || result.success === false || result.ok === false || ['error','failed'].includes(result.status)) return fail(502,'Google Apps Script melaporkan kesalahan.');
    if (req.method === 'GET') {
      const rows = Array.isArray(result) ? result : result.data ?? result.members ?? result.anggota;
      if (!Array.isArray(rows) || rows.some(m=>!m || m.id == null || !m.nama)) return fail(502,'Periksa format daftar anggota dalam doGet.');
      return res.status(200).json({members:rows});
    }
    if (!(result.ok === true || result.success === true || ['ok','success'].includes(result.status))) return fail(502,'Respons doPost belum mengonfirmasi penyimpanan.');
    return res.status(200).json({ok:true});
  } catch {
    return fail(502,'Respons Apps Script belum terbaca. Periksa akses Web App dan format JSON.');
  }
}
