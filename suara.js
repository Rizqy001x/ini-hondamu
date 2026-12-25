/* Efek suara game (dibuat langsung oleh browser, tanpa file audio).
   Pasang: <script src="suara.js"></script> tepat sebelum </body> */
(function () {
  let ctx, bisu = false;
  try { bisu = localStorage.getItem('suaraBisu') === '1'; } catch (e) {}

  // nada(frekuensi, mulai(detik), lama, bentuk, volume, frekuensiAkhir)
  function nada(f, t = 0, lama = 0.12, bentuk = 'triangle', vol = 0.18, akhir) {
    if (bisu) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
    o.type = bentuk;
    o.frequency.setValueAtTime(f, s);
    if (akhir) o.frequency.exponentialRampToValueAtTime(akhir, s + lama);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(vol, s + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, s + lama);
    o.connect(g).connect(ctx.destination);
    o.start(s);
    o.stop(s + lama + 0.02);
  }
  const urutan = (daftar, jeda, lama, bentuk, vol) =>
    daftar.forEach((f, i) => nada(f, i * jeda, lama, bentuk, vol));

  const SFX = {
    mulai:   () => urutan([392, 523, 659, 784], 0.09, 0.18, 'square', 0.1),
    pilih:   () => urutan([660, 990], 0.08, 0.16),              // "ting-ting"
    kembali: () => nada(520, 0, 0.18, 'triangle', 0.16, 260),
    warna:   () => nada(500, 0, 0.14, 'sine', 0.2, 1200),       // "bloop"
    buka:    () => urutan([440, 660], 0.06, 0.1, 'sine'),
    tutup:   () => urutan([660, 440], 0.06, 0.1, 'sine'),
    unduh:   () => urutan([880, 1175, 1568], 0.07, 0.1, 'sine'),
    salin:   () => urutan([1200, 1200], 0.09, 0.05, 'square', 0.08),
    wa:      () => urutan([784, 1047], 0.11, 0.2, 'sine', 0.22),
    ulang:   () => nada(200, 0, 0.35, 'sawtooth', 0.1, 800),
    tegang:  () => { for (let i = 0; i < 18; i++) nada(220 + i * 18, i * 0.1, 0.07, 'square', 0.06); },
    final:   () => {                                            // fanfare
      urutan([523, 659, 784], 0.12, 0.16, 'square', 0.1);
      [523, 659, 784, 1047].forEach(f => nada(f, 0.4, 0.9, 'triangle', 0.11));
    }
  };

  // Suara tiap tombol
  const TOMBOL = {
    startQuiz: 'mulai', prevQuestion: 'kembali', openCatalogModal: 'buka', closeCatalogModal: 'tutup',
    pickVariantFromCatalog: 'pilih', selectMotorColor: 'warna', cycleMotorColor: 'warna',
    downloadResultJPG: 'unduh', copyResult: 'salin', resetQuiz: 'ulang'
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('button, a');
    if (!b || b.id === 'btn-suara') return;
    if (b.closest('#options-container')) return SFX.pilih();
    if (b.id === 'btn-wa') return SFX.wa();
    const nama = (b.getAttribute('onclick') || '').split('(')[0];
    if (TOMBOL[nama]) SFX[TOMBOL[nama]]();
  }, true);

  // Suara saat menghitung dan saat hasil keluar
  const analisisAsli = startAuraAnalysis;
  startAuraAnalysis = function () { analisisAsli(); SFX.tegang(); };
  const hasilAsli = calculateAndDisplayResult;
  calculateAndDisplayResult = function () { hasilAsli(); SFX.final(); };

  // Tombol nyala/mati suara
  const t = document.createElement('button');
  t.id = 'btn-suara';
  t.type = 'button';
  t.setAttribute('aria-label', 'Nyalakan atau matikan suara');
  t.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:60;width:42px;height:42px;border-radius:50%;background:#111827;color:#fff;border:2px solid #CC0000;font-size:18px;cursor:pointer';
  t.textContent = bisu ? '🔇' : '🔊';
  t.onclick = () => {
    bisu = !bisu;
    t.textContent = bisu ? '🔇' : '🔊';
    try { localStorage.setItem('suaraBisu', bisu ? '1' : '0'); } catch (e) {}
    SFX.pilih();
  };
  document.body.appendChild(t);
})();
