import { useState } from 'react';

const ACTORS = ['Ketua RW', 'LH 13', 'GAS LAH', 'PKBS-DLH', 'PKK', 'Karang Taruna', 'Mitra luar (ITB / UNISBA)', 'Kelurahan', 'Provinsi', 'Masyarakat'];
const ROLES = ['Pengambil keputusan', 'Koordinator', 'Pelaksana harian', 'Pendukung'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const TOPICS = ['Timbulan sampah', 'Cuaca / curah hujan', 'Ketersediaan air'];

function useLocalDraft(key: string, size: number) {
  const [values, setValues] = useState<string[]>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) || 'null');
      if (Array.isArray(stored) && stored.length === size && stored.every(v => typeof v === 'string')) return stored;
    } catch { /* Start with an empty worksheet when storage is unavailable. */ }
    return Array<string>(size).fill('');
  });
  const [status, setStatus] = useState('Draf disimpan di browser ini; belum tersinkron ke Google Sheets.');
  function update(index: number, value: string) {
    const next = values.map((old, i) => i === index ? value : old);
    setValues(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setStatus('Draf tersimpan di browser ini; belum tersinkron ke Google Sheets.');
    } catch {
      setStatus('Penyimpanan browser tidak tersedia. Draf hanya tersimpan selama halaman terbuka.');
    }
  }
  return { values, update, status };
}

export function InstitutionalMapping() {
  const [view, setView] = useState<'table' | 'diagram'>('table');
  const roles = useLocalDraft('tamansari:actor-roles:v1', ACTORS.length * ROLES.length);
  const proximity = useLocalDraft('tamansari:actor-proximity:v1', ACTORS.length);
  const placed = ACTORS.map((name, i) => ({ name, distance: proximity.values[i] })).filter(actor => actor.distance);
  return (
    <main className="study-workspace">
      <div className="study-heading">
        <div><span className="study-eyebrow">03 / PEMETAAN PARTISIPATIF</span><h2>Kelembagaan & peran</h2><p>Petakan siapa yang mengambil keputusan, menjalankan kegiatan, dan mendukung masyarakat.</p></div>
        <div className="view-toggle-group" aria-label="Tampilan kelembagaan">
          <button className={`view-toggle-btn ${view === 'table' ? 'active' : ''}`} aria-pressed={view === 'table'} onClick={() => setView('table')}>Tabel peran</button>
          <button className={`view-toggle-btn ${view === 'diagram' ? 'active' : ''}`} aria-pressed={view === 'diagram'} onClick={() => setView('diagram')}>Diagram chapati</button>
        </div>
      </div>
      <p className="draft-notice" role="status">{roles.status} Hubungan dan peran diisi berdasarkan hasil diskusi warga.</p>
      {view === 'table' ? (
        <section className="study-card table-scroll" aria-label="Matriks peran aktor">
          <table className="study-table role-table"><caption>Centang peran yang telah dikonfirmasi. Satu aktor dapat memiliki beberapa peran.</caption>
            <thead><tr><th scope="col">Aktor / lembaga</th>{ROLES.map(role => <th scope="col" key={role}>{role}</th>)}</tr></thead>
            <tbody>{ACTORS.map((actor, row) => <tr key={actor}><th scope="row">{actor}</th>{ROLES.map((role, col) => {
              const index = row * ROLES.length + col;
              return <td key={role}><input type="checkbox" aria-label={`${actor}: ${role}`} checked={roles.values[index] === 'yes'} onChange={event => roles.update(index, event.target.checked ? 'yes' : '')} /></td>;
            })}</tr>)}</tbody>
          </table>
        </section>
      ) : (
        <section className="study-card chapati-layout">
          <div className="chapati-canvas">
            <svg viewBox="0 0 760 620" role="img" aria-label="Diagram kedekatan aktor dengan masyarakat. Lingkaran dalam menunjukkan hubungan lebih dekat.">
              <circle cx="380" cy="310" r="270" fill="#f8faf9" stroke="#d1d5db" strokeDasharray="5 6" />
              <circle cx="380" cy="310" r="185" fill="#ecfdf5" stroke="#a7f3d0" />
              <circle cx="380" cy="310" r="92" fill="#d1fae5" stroke="#059669" />
              <text x="380" y="306" textAnchor="middle" className="chapati-center">Warga</text>
              <text x="380" y="327" textAnchor="middle" className="chapati-center">masyarakat</text>
              {placed.map((actor, i) => {
                const angle = -Math.PI / 2 + i * 2 * Math.PI / placed.length;
                const radius = actor.distance === 'Dekat' ? 140 : actor.distance === 'Sedang' ? 222 : 285;
                const x = 380 + Math.cos(angle) * radius;
                const y = 310 + Math.sin(angle) * radius;
                return <g key={actor.name}><rect x={x - 67} y={y - 19} width="134" height="38" rx="19" fill="white" stroke="#059669" /><text x={x} y={y + 4} textAnchor="middle" className="chapati-label">{actor.name}</text></g>;
              })}
            </svg>
            {!placed.length && <p className="chapati-empty">Pilih kedekatan aktor untuk menyusun diagram.</p>}
            <p className="study-footnote">Semakin dekat ke pusat, semakin dekat hubungan dengan masyarakat. Ukuran label tidak menunjukkan pengaruh.</p>
          </div>
          <div className="chapati-settings"><h3>Kedekatan dengan warga</h3><p>Isi sesuai hasil pemetaan partisipatif.</p>
            {ACTORS.map((actor, index) => <label key={actor}><span>{actor}</span><select value={proximity.values[index]} onChange={event => proximity.update(index, event.target.value)}><option value="">Belum dipetakan</option>{['Dekat', 'Sedang', 'Jauh'].map(value => <option key={value}>{value}</option>)}</select></label>)}
            <p className="study-footnote" role="status">{proximity.status}</p>
          </div>
        </section>
      )}
    </main>
  );
}

export function SeasonalCalendar() {
  const draft = useLocalDraft('tamansari:seasonal-calendar:v1', TOPICS.length * MONTHS.length);
  return (
    <main className="study-workspace">
      <div className="study-heading"><div><span className="study-eyebrow">04 / POLA SEPANJANG TAHUN</span><h2>Kalender musim</h2><p>Catat fluktuasi timbulan sampah, kondisi cuaca, dan air dari Januari hingga Desember.</p></div><span className="study-chip">12 bulan · 3 topik</span></div>
      <p className="draft-notice" role="status">{draft.status} Sel kosong berarti belum ada catatan.</p>
      <section className="study-card table-scroll">
        <table className="study-table seasonal-table"><caption>Isi setiap bulan berdasarkan pengamatan atau hasil diskusi. Misalnya jumlah sampah, intensitas hujan, atau kendala pasokan air.</caption>
          <thead><tr><th scope="col">Topik pengamatan</th>{MONTHS.map(month => <th scope="col" key={month}>{month}</th>)}</tr></thead>
          <tbody>{TOPICS.map((topic, row) => <tr key={topic}><th scope="row">{topic}</th>{MONTHS.map((month, col) => <td key={month}><textarea aria-label={`${topic}, ${month}`} maxLength={400} placeholder="Isi catatan…" value={draft.values[row * 12 + col]} onChange={event => draft.update(row * 12 + col, event.target.value)} /></td>)}</tr>)}</tbody>
        </table>
      </section>
      <p className="study-footnote">Geser tabel ke samping untuk melihat seluruh bulan. Catatan tidak dianggap sebagai data cuaca atau pengukuran resmi.</p>
    </main>
  );
}
