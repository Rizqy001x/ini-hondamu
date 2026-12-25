/* Foto motor dibaca langsung dari spreadsheet (tanpa Apps Script).
   Pasang: <script src="foto-motor.js"></script> tepat sebelum </body> */
(function () {
  // Spreadsheet "Github Gambar Motor", kolom: KODE ITEM | TIPE | GAMBAR
  const API = 'https://docs.google.com/spreadsheets/d/1n9BwD_7kvn66ItwZ897Xl1TwWKFdrzjHogpzp439XP8/gviz/tq?tqx=out:csv&sheet=Sheet1&headers=1';

  // Ubah CSV jadi { "TIPE|WARNA": link }. Baris paling bawah menang.
  function olah(csv) {
    const d = {};
    csv.split('\n').slice(1).forEach(baris => {
      const k = (baris.match(/"(?:[^"]|"")*"/g) || []).map(x => x.slice(1, -1).replace(/""/g, '"').trim());
      const tipe = k[1] || '', link = k[2] || '', p = tipe.lastIndexOf(' - ');
      if (p < 0 || !link.startsWith('http')) return;
      d[(tipe.slice(0, p).trim() + '|' + tipe.slice(p + 3).trim()).toUpperCase()] = link;
    });
    return d;
  }

  let DATA = {};
  try { DATA = JSON.parse(localStorage.getItem('fotoMotor')) || {}; } catch (e) {}

  // Samakan penulisan nama & warna antara kuis dan spreadsheet
  const WARNA = { BLACK:'HITAM', WHITE:'PUTIH', RED:'MERAH', BLUE:'BIRU', BIR:'BIRU', GREEN:'HIJAU', BROWN:'COKELAT', GREY:'ABU-ABU', CREAM:'KREM', ORANGE:'ORANYE', VIOLET:'UNGU', MINT:'MINT', TOSCA:'MINT' };
  const rapi = k => {
    let [n, w] = k.toUpperCase().split('|');
    w = w.replace(/ABU ABU/g, 'ABU-ABU').split(' ').map(x => WARNA[x] || x).join(' ');
    return n.replace('ADV 160', 'ADV160') + '|' + w;
  };

  function foto(nama, warna) {
    const peta = {};
    for (const k in DATA) {
      const r = rapi(k);
      if (r === 'ADV160 ABS|HIJAU' && peta[r]) continue; // pakai foto hijau yang pertama
      peta[r] = DATA[k];
    }
    for (const n of [nama, nama + ' A']) {
      const u = peta[rapi(n + '|' + warna)];
      if (u && (n === nama || nama.startsWith('SCOOPY'))) return u;
    }
    return '';
  }

  // Foto besar di kartu hasil
  const box = document.createElement('div');
  box.className = 'mb-3 bg-white rounded-xl border border-gray-200 h-52 flex items-center justify-center overflow-hidden';
  box.innerHTML = '<img class="max-h-full max-w-full object-contain p-2" referrerpolicy="no-referrer"><span class="text-xs text-gray-400">Foto warna ini belum tersedia</span>';
  document.getElementById('res-specs').parentElement.prepend(box);
  const img = box.querySelector('img'), kosong = box.querySelector('span');
  const tampil = ada => { img.classList.toggle('hidden', !ada); kosong.classList.toggle('hidden', ada); };
  img.onload = () => tampil(true);
  img.onerror = () => tampil(false);

  let fotoKartu = null; // salinan foto untuk JPG

  function muatUntukJpg(url) {
    return new Promise(res => {
      if (!url) return res(null);
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => res(i);
      i.onerror = () => res(null);
      i.src = 'https://images.weserv.nl/?url=' + encodeURIComponent(url);
      setTimeout(() => res(null), 6000);
    });
  }

  const renderAsli = renderSelectedColorVariant;
  renderSelectedColorVariant = function () {
    renderAsli();
    const s = currentResultState;
    if (!s) return;
    const url = foto(s.motor.name, s.motor.colors[s.colorIndex]);
    tampil(false);
    if (url) { img.alt = s.motor.name; img.src = url; } else img.removeAttribute('src');
    fotoKartu = muatUntukJpg(url);
  };

  // Kalau warna pilihan belum ada fotonya, pakai warna yang ada fotonya
  const applyAsli = applyCatalogVariantResult;
  applyCatalogVariantResult = function (i, aura) {
    applyAsli(i, aura);
    const s = currentResultState;
    if (foto(s.motor.name, s.motor.colors[s.colorIndex])) return;
    const j = s.motor.colors.findIndex(c => foto(s.motor.name, c));
    if (j >= 0) selectMotorColor(j);
  };

  // Foto kecil di daftar katalog
  const daftarAsli = renderCatalogList;
  renderCatalogList = function () {
    daftarAsli();
    document.querySelectorAll('#catalog-list button').forEach(b => {
      const m = CATALOG_45[+(b.getAttribute('onclick').match(/\d+/) || [0])[0]];
      const url = m.colors.map(c => foto(m.name, c)).find(Boolean);
      if (url) b.insertAdjacentHTML('afterbegin', `<img src="${url}" loading="lazy" referrerpolicy="no-referrer" alt="" class="float-right w-20 h-16 object-contain ml-2">`);
    });
  };

  // Kartu JPG: tambahkan panel foto di atas kartu lama
  const unduhAsli = downloadResultJPG;
  downloadResultJPG = async function () {
    const foto2 = await fotoKartu;
    const lama = HTMLCanvasElement.prototype.toDataURL;
    if (foto2) {
      HTMLCanvasElement.prototype.toDataURL = function (...args) {
        const c = document.createElement('canvas');
        c.width = 1080; c.height = 2100;
        const x = c.getContext('2d');
        x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, 1080, 2100);
        const k = Math.min(960 / foto2.width, 620 / foto2.height);
        const w = foto2.width * k, h = foto2.height * k;
        x.drawImage(foto2, (1080 - w) / 2, 20 + (620 - h) / 2, w, h);
        x.drawImage(this, 0, 660);
        return lama.apply(c, args);
      };
    }
    try { unduhAsli(); } finally { HTMLCanvasElement.prototype.toDataURL = lama; }
    showToast(foto2 ? 'Kartu hasil + foto motor diunduh!' : 'Kartu diunduh tanpa foto.');
  };

  // Ambil data terbaru dari spreadsheet setiap game dibuka
  fetch(API, { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(csv => {
      const d = olah(csv);
      if (!Object.keys(d).length) throw new Error('Sheet kosong atau belum dibagikan');
      DATA = d;
      try { localStorage.setItem('fotoMotor', JSON.stringify(d)); } catch (e) {}
      if (currentResultState) renderSelectedColorVariant();
      if (!document.getElementById('catalog-modal').classList.contains('hidden')) renderCatalogList();
    })
    .catch(e => console.warn('Data foto gagal dimuat', e));
})();

/* Warna berbahasa Indonesia, tipe kembar digabung, tanpa opsi lihat motor lain */
(function () {
  const KATA = { BLACK:'HITAM', WHITE:'PUTIH', RED:'MERAH', BLUE:'BIRU', BIR:'BIRU', GREEN:'HIJAU', BROWN:'COKELAT', GREY:'ABU-ABU', CREAM:'KREM', ORANGE:'ORANYE', VIOLET:'UNGU' };
  const indo = t => t.replace(/ABU ABU/g, 'ABU-ABU').replace(/\b(BLACK|WHITE|RED|BLUE|BIR|GREEN|BROWN|GREY|CREAM|ORANGE|VIOLET)\b/g, k => KATA[k]);

  COLOR_TOKENS['KREM'] = { ...COLOR_TOKENS['CREAM'], label: 'KREM' };
  COLOR_TOKENS['ORANYE'] = { ...COLOR_TOKENS['ORANGE'], label: 'ORANYE' };
  COLOR_TOKENS['ABU-ABU'] = { ...COLOR_TOKENS['GREY'], label: 'ABU-ABU' };
  delete COLOR_TOKENS['DOFF']; // doff itu jenis cat, bukan warna kedua

  const PERSONA = { sporty:'Si Gesit Penuh Energi', retro:'Si Estetik yang Santai', executive:'Si Rapi Berkelas', adventure:'Si Penjelajah Tangguh' };

  // Gabungkan tipe yang sama, buang warna kembar
  const unik = new Map();
  CATALOG_45.forEach(m => {
    m.name = m.name.replace('ADV 160', 'ADV160');
    const lama = unik.get(m.name);
    const x = lama || m;
    x.colors = [...new Set([...(lama ? lama.colors : []), ...m.colors].map(indo))];
    x.tags = [...new Set([...x.tags, ...m.tags])].slice(0, 6);
    x.tagline = 'Pilihan yang pas dengan gaya berkendaramu.';
    x.reason = `${x.name} paling cocok dengan jawabanmu soal rute, gaya, dan kebutuhan berkendara.`;
    const gaya = x.tags.find(t => t.startsWith('style:')).split(':')[1];
    x.persona = PERSONA[gaya];
    x.matchPercent = x.matchPercent.replace('Match', 'Cocok');
    unik.set(x.name, x);
  });
  CATALOG_45.splice(0, CATALOG_45.length, ...unik.values());

  // Hilangkan semua jalan ke daftar motor lain
  openCatalogModal = function () {};
  document.querySelectorAll('[onclick="openCatalogModal()"]').forEach(b => b.style.display = 'none');
  document.querySelector('[onclick="resetQuiz()"]').parentElement.style.gridTemplateColumns = '1fr 1fr';
  ['res-catalog-no', 'res-specs'].forEach(id => document.getElementById(id).style.display = 'none');

  const bersih = t => String(t)
    .replace(/\s*\(#\d+\/45\)/g, '')
    .replace(/45 Tipe & Varian Katalog/g, 'Ramalan Motor Honda')
    .replace(/KATALOG 45 TIPE/g, 'KATALOG HONDA')
    .replace(/45 tipe\/varian resmi|45 Tipe\/Varian|45 tipe & varian Honda/gi, 'tipe motor Honda')
    .replace(/45 Varian/g, 'Motor Honda')
    .replace(/Cakupan katalog penuh/g, 'Satu hasil terbaik')
    .replace(/Dual-tone & multi-tone/g, 'Kombinasi warna')
    .replace(/Riding Persona/g, 'Karakter Berkendara')
    .replace(/RIDING PERSONA/g, 'KARAKTER');

  const jalan = document.createTreeWalker(document.getElementById('app-container'), NodeFilter.SHOW_TEXT);
  while (jalan.nextNode()) jalan.currentNode.nodeValue = bersih(jalan.currentNode.nodeValue);
  const status = document.getElementById('loading-status');
  new MutationObserver(() => {
    const t = bersih(status.textContent);
    if (t !== status.textContent) status.textContent = t;
  }).observe(status, { childList: true });
  document.querySelector('#screen-loading h3').textContent = 'Mencari motor yang cocok...';

  const render = renderSelectedColorVariant;
  renderSelectedColorVariant = function () {
    render();
    latestResultSummary = bersih(latestResultSummary);
    document.getElementById('btn-wa').href = `https://wa.me/${DEALER_WA_NUMBER}?text=${encodeURIComponent(latestResultSummary)}`;
  };

  const unduh = downloadResultJPG;
  downloadResultJPG = async function () {
    const asli = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { return asli.call(this, bersih(t), ...a); };
    try { await unduh(); } finally { CanvasRenderingContext2D.prototype.fillText = asli; }
  };
})();
