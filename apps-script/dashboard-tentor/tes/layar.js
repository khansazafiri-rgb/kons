// Menjalankan halaman asli di browser, tersambung ke Code.gs/Web.gs tiruan.
const { chromium } = require('playwright'), fs = require('fs'), D = require('./data'), buat = require('./tiruan'), out = process.argv[2];
(async () => {
  const w = buat({ now: D.T(2027, 1, 5, 12), buku: D.buku(), file: D.file(), kal: D.kal() }), { g, dunia } = w, log = console.log;
  console.log = () => { }; g.pasangDashboard(); dunia.isiAkses(); console.log = log;
  let boot = ''; g.HtmlService = { createTemplateFromFile: () => { const t = { evaluate() { boot = t.boot; const o = { setTitle: () => o, addMetaTag: () => o }; return o; } }; return t; } }; g.doGet();
  const akar = __dirname + '/../', html = fs.readFileSync(akar + 'Index.html', 'utf8').replace("<?!= include('Style'); ?>", () => fs.readFileSync(akar + 'Style.html', 'utf8')).replace('<?!= boot ?>', () => boot);
  const b = await chromium.launch(), salah = [];
  const p = async (vw, vh, tema, email) => {
    const c = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 }), pg = await c.newPage();
    pg.on('pageerror', e => salah.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) salah.push(m.text()); });
    await pg.exposeFunction('__api', (fn, a) => { try { return { ok: g[fn](...a) }; } catch (e) { return { err: e.message }; } });
    await pg.addInitScript(t => { localStorage.setItem('pcv_tema', t); const mk = (s, f) => new Proxy({}, { get: (_, k) => k === 'withSuccessHandler' ? x => mk(x, f) : k === 'withFailureHandler' ? x => mk(s, x) : (...a) => window.__api(k, a).then(r => r.err ? f(new Error(r.err)) : s(r.ok)) }); window.google = { script: { run: mk() } }; }, tema);
    await pg.route('**/*', r => r.request().url() === 'http://pcv.tes/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    await pg.goto('http://pcv.tes/'); await pg.evaluate(t => document.documentElement.setAttribute('data-theme', t), tema);
    if (email) { dunia.surat.length = 0; await pg.fill('#inEmail', email); await pg.click('#btnKode'); await pg.waitForSelector('#stepKode:not(.hidden)'); await pg.fill('#inKode', dunia.surat[0].subject.match(/\d{6}/)[0]); await pg.click('#btnMasuk'); await pg.waitForSelector('#daftar .row'); }
    pg.foto = async n => { await pg.waitForTimeout(500); const lebih = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (lebih > 0) salah.push(n + ' meluber ' + lebih + 'px'); await pg.screenshot({ path: out + '/' + n + '.png' }); };
    return pg;
  };
  const hp = await p(390, 844, 'dark'); await hp.foto('1-login-hp'); await hp.close();
  const m = await p(390, 844, 'dark', 'ops@x.id'); await m.click('[data-v=sem]'); await m.foto('2-daftar-hp');
  await m.click('#daftar .row:has-text("Sri")'); await m.foto('3-detail-hp'); await m.click('#btnTutup');
  await m.click('#daftar .row:has-text("Dian")'); await m.click('#detail [data-rs] >> nth=0').catch(() => { }); 
  if (!await m.isVisible('#vRs')) { await m.click('#btnTutup'); await m.click('[data-go=Rs]'); }
  await m.selectOption('#rTentor', { label: 'Dian Rahayu S.Ked' }); await m.selectOption('#rJob', 'manual'); await m.fill('#rKelas', 'Hana'); await m.fill('#rTopik', 'Regio pelvis'); await m.fill('#rTgl', '2027-01-08'); await m.fill('#rJam', '19:00');
  await m.click('#rAlasan [data-v^="Kegiatan"]'); await m.fill('#rAjuTgl', '2027-01-05'); await m.fill('#rAjuJam', '10:00'); await m.waitForSelector('#rHasil b.p:has-text("2")'); await m.fill('#rJelas', 'Jaga <b>koas</b>'); await m.locator('#rHasil').scrollIntoViewIfNeeded(); await m.foto('4-form-hp');
  await m.click('#btnRs'); await m.waitForSelector('.rs'); await m.click('[data-go=Cek]'); await m.foto('5-cek-hp');
  await m.click('.cek:has-text("edjo") .chip'); await m.waitForFunction(() => !document.querySelector('#listRagu').textContent.includes('edjo'));
  const l = await p(1366, 860, 'light', 'hrd@x.id'); await l.click('[data-v=bulan]'); await l.click('#daftar .row:has-text("Dian")'); await l.foto('6-laptop-terang');
  await l.click('[data-go=Rs]'); await l.foto('7-hrd-laptop'); await l.click('[data-ok="1"]'); await l.waitForSelector('#toast.show'); log('toast: ' + await l.textContent('#toast'));
  await l.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await l.click('[data-go=Tentor]'); await l.click('[data-v=sem]'); await l.foto('8-laptop-gelap'); await l.click('[data-go=Akun]'); await l.foto('9-akun');
  log('pelanggaran:', JSON.stringify(dunia.ss['ABSENSI'].getSheetByName('Pelanggaran').v[1]));
  log(salah.length ? 'MASALAH:\n' + salah.join('\n') : 'layar: tanpa error, tidak ada yang meluber'); await b.close(); process.exit(salah.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
