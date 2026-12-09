import { useState } from 'react';
import { StudiesController } from '../hooks/useStudies';
import { Actor, ACTOR_ROLES, SeasonalTopic } from '../services/studies';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function StudyStatus({ store, changes }: { store: StudiesController; changes: number }) {
  return <>
    {store.loading && <p className="study-status" role="status">Memuat data Google Sheets…</p>}
    {store.error && <p className="study-error" role="alert">{store.error} Perubahan yang belum tersimpan tetap ada di halaman ini.</p>}
    {!store.loading && <p className="study-status" role="status">{store.busy ? 'Menyimpan ke Google Sheets…' : changes ? `${changes} perubahan belum disimpan.` : store.status || 'Data belum dimuat.'}</p>}
  </>;
}
function reload(store: StudiesController) {
  if (store.hasChanges && !window.confirm('Muat ulang akan membuang perubahan yang belum disimpan. Lanjutkan?')) return;
  void store.refresh();
}
function ProximityOptions() { return <><option value="">Belum dipetakan</option>{['Dekat', 'Sedang', 'Jauh'].map(value => <option key={value}>{value}</option>)}</>; }
function InfluenceOptions() { return <><option value="">Belum diisi</option>{[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}</>; }

export function InstitutionalMapping({ store }: { store: StudiesController }) {
  const [view, setView] = useState<'table' | 'diagram'>('table');
  const [editor, setEditor] = useState<Actor | null | undefined>();
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const disabled = store.busy || store.loading || !store.loaded;
  function edit(actor: Actor | null) { setEditor(actor); setName(actor?.name || ''); setNotes(actor?.notes || ''); }
  const placed = store.actors.filter(actor => actor.proximity);
  return <main className="study-workspace">
    <div className="study-heading">
      <div><h2>Kelembagaan & peran</h2><p>Peran aktor dan kedekatan lembaga dengan masyarakat Tamansari.</p></div>
      <div className="view-toggle-group" aria-label="Tampilan kelembagaan"><button className={`view-toggle-btn ${view === 'table' ? 'active' : ''}`} aria-pressed={view === 'table'} onClick={() => setView('table')}>Tabel peran</button><button className={`view-toggle-btn ${view === 'diagram' ? 'active' : ''}`} aria-pressed={view === 'diagram'} onClick={() => setView('diagram')}>Diagram chapati</button></div>
    </div>
    <div className="study-actions">
      <button className="btn btn-primary" disabled={disabled || !store.actorChanges} onClick={() => void store.saveActors()}>Simpan perubahan</button>
      <button className="btn btn-outline" disabled={disabled} onClick={() => edit(null)}>Tambah aktor</button>
      <button className="btn btn-outline" disabled={store.busy || store.loading} onClick={() => reload(store)}>Muat ulang</button>
      {store.hasLegacyActors && <button className="btn btn-outline" disabled={disabled} onClick={() => { if (window.confirm('Masukkan peran dan kedekatan dari draf browser lama? Periksa hasilnya sebelum menyimpan.')) store.importActors(); }}>Impor draf browser lama</button>}
    </div>
    <StudyStatus store={store} changes={store.actorChanges} />
    {editor !== undefined && <section className="study-edit-panel" aria-label={editor ? 'Edit aktor' : 'Tambah aktor'}>
      <h3>{editor ? 'Edit aktor' : 'Tambah aktor'}</h3>
      <form onSubmit={async event => { event.preventDefault(); if (await store.saveActor({ name, notes }, editor || undefined)) setEditor(undefined); }}>
        <fieldset disabled={disabled}><label>Nama aktor / lembaga<input autoFocus required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label><label>Catatan<textarea maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} rows={2} /></label><div className="study-actions"><button className="btn btn-primary" type="submit">{editor ? 'Simpan aktor' : 'Tambahkan'}</button><button className="btn btn-outline" type="button" onClick={() => setEditor(undefined)}>Batal</button></div></fieldset>
      </form>
    </section>}
    {store.loaded && !store.actors.length && <p className="study-empty">Belum ada aktor. Pilih Tambah aktor untuk mulai mengisi tabel dan diagram.</p>}
    {store.actors.length > 0 && (view === 'table' ? <section className="study-card table-scroll" aria-label="Matriks peran aktor">
      <table className="study-table role-table"><caption>Satu aktor dapat memiliki beberapa peran. Simpan perubahan setelah mengisi tabel.</caption>
        <thead><tr><th scope="col">Aktor / lembaga</th>{ACTOR_ROLES.map(role => <th scope="col" key={role.key}>{role.label}</th>)}<th scope="col">Kedekatan</th><th scope="col">Pengaruh (1–5)</th><th scope="col">Tindakan</th></tr></thead>
        <tbody>{store.actors.map(actor => <tr key={actor.id}><th scope="row">{actor.name}{actor.notes && <small className="actor-note">{actor.notes}</small>}</th>
          {ACTOR_ROLES.map(role => <td key={role.key}><label className="role-checkbox"><input type="checkbox" aria-label={`${actor.name}: ${role.label}`} disabled={disabled} checked={actor[role.key]} onChange={event => store.updateActor(actor, { [role.key]: event.target.checked })} /></label></td>)}
          <td><select aria-label={`Kedekatan ${actor.name}`} disabled={disabled} value={actor.proximity} onChange={event => store.updateActor(actor, { proximity: event.target.value as Actor['proximity'] })}><ProximityOptions /></select></td>
          <td><select aria-label={`Pengaruh ${actor.name}`} disabled={disabled} value={actor.influence ?? ''} onChange={event => store.updateActor(actor, { influence: event.target.value ? Number(event.target.value) : null })}><InfluenceOptions /></select></td>
          <td><div className="study-row-actions"><button className="btn btn-outline" disabled={disabled} onClick={() => edit(actor)}>Edit</button><button className="btn btn-outline" disabled={disabled} onClick={() => { if (window.confirm(`Hapus aktor "${actor.name}"? Data akan diarsipkan.`)) void store.remove('actors', actor); }}>Hapus</button></div></td></tr>)}</tbody>
      </table>
    </section> : <section className="study-card chapati-layout">
      <div className="chapati-canvas">
        <svg viewBox="0 0 1000 900" role="img" aria-label="Diagram kedekatan dan pengaruh aktor terhadap masyarakat">
          <title>Kelembagaan Tamansari: jarak menunjukkan kedekatan; ukuran lingkaran menunjukkan pengaruh yang telah diisi.</title>
          <circle cx="500" cy="450" r="360" fill="#f8faf9" stroke="#d1d5db" strokeDasharray="5 6" /><circle cx="500" cy="450" r="260" fill="#ecfdf5" stroke="#a7f3d0" /><circle cx="500" cy="450" r="160" fill="#d1fae5" stroke="#6ee7b7" /><circle cx="500" cy="450" r="80" fill="white" stroke="#059669" />
          <text x="500" y="445" textAnchor="middle" className="chapati-center">Warga</text><text x="500" y="467" textAnchor="middle" className="chapati-center">masyarakat</text>
          {placed.map(actor => {
            const group = placed.filter(item => item.proximity === actor.proximity);
            const index = group.findIndex(item => item.id === actor.id);
            const angle = -Math.PI / 2 + index * 2 * Math.PI / group.length;
            const radius = actor.proximity === 'Dekat' ? 160 : actor.proximity === 'Sedang' ? 260 : 360;
            const x = 500 + Math.cos(angle) * radius, y = 450 + Math.sin(angle) * radius;
            const size = actor.influence ? 26 + actor.influence * 4 : 30;
            return <g key={actor.id}><title>{actor.name}, {actor.proximity}, pengaruh {actor.influence ?? 'belum diisi'}</title><circle cx={x} cy={y} r={size} fill="white" stroke="#047857" strokeWidth="1.5" /><text x={x} y={y + 4} textAnchor="middle" className="chapati-label">{actor.name.length > 17 ? `${actor.name.slice(0, 16)}…` : actor.name}</text></g>;
          })}
        </svg>
        {!placed.length && <p className="chapati-empty">Isi kedekatan aktor untuk menampilkan diagram.</p>}
        <p className="study-footnote">Jarak lebih dekat ke pusat berarti hubungan lebih dekat. Ukuran lingkaran mengikuti pengaruh 1–5; pengaruh kosong memakai ukuran dasar.</p>
      </div>
      <div className="chapati-settings"><h3>Kedekatan & pengaruh</h3><p>Isi berdasarkan hasil diskusi warga, lalu simpan perubahan.</p>{store.actors.map(actor => <div key={actor.id} className="actor-diagram-controls"><strong>{actor.name}</strong><label><span>Kedekatan</span><select value={actor.proximity} disabled={disabled} onChange={event => store.updateActor(actor, { proximity: event.target.value as Actor['proximity'] })}><ProximityOptions /></select></label><label><span>Pengaruh</span><select value={actor.influence ?? ''} disabled={disabled} onChange={event => store.updateActor(actor, { influence: event.target.value ? Number(event.target.value) : null })}><InfluenceOptions /></select></label></div>)}</div>
    </section>)}
  </main>;
}

export function SeasonalCalendar({ store }: { store: StudiesController }) {
  const currentYear = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date()));
  const [year, setYear] = useState(currentYear);
  const [editor, setEditor] = useState<SeasonalTopic | null | undefined>();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [order, setOrder] = useState(0);
  const disabled = store.busy || store.loading || !store.loaded;
  function edit(topic: SeasonalTopic | null) { setEditor(topic); setName(topic?.name || ''); setUnit(topic?.unit || ''); setOrder(topic?.sort_order ?? store.topics.length + 1); }
  return <main className="study-workspace">
    <div className="study-heading"><div><h2>Kalender musim</h2><p>Catatan bulanan timbulan sampah, cuaca, dan ketersediaan air di Tamansari.</p></div><label className="study-year">Tahun<select value={year} onChange={event => setYear(Number(event.target.value))}>{Array.from({ length: 301 }, (_, index) => 1900 + index).map(value => <option key={value}>{value}</option>)}</select></label></div>
    <div className="study-actions"><button className="btn btn-primary" disabled={disabled || !store.calendarChanges(year)} onClick={() => void store.saveCalendar(year)}>Simpan kalender {year}</button><button className="btn btn-outline" disabled={disabled} onClick={() => edit(null)}>Tambah topik</button><button className="btn btn-outline" disabled={store.busy || store.loading} onClick={() => reload(store)}>Muat ulang</button>{store.hasLegacyCalendar && <button className="btn btn-outline" disabled={disabled} onClick={() => { if (window.confirm(`Masukkan draf browser lama ke tahun ${year}? Periksa hasilnya sebelum menyimpan.`)) store.importCalendar(year); }}>Impor draf lama ke {year}</button>}</div>
    <StudyStatus store={store} changes={store.calendarChanges(year)} />
    {editor !== undefined && <section className="study-edit-panel" aria-label={editor ? 'Edit topik' : 'Tambah topik'}><h3>{editor ? 'Edit topik' : 'Tambah topik'}</h3><form onSubmit={async event => { event.preventDefault(); if (await store.saveTopic({ name, unit, sort_order: order }, editor || undefined)) setEditor(undefined); }}><fieldset disabled={disabled}><label>Nama topik<input autoFocus required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label><label>Satuan<input maxLength={50} value={unit} onChange={event => setUnit(event.target.value)} placeholder="Contoh: kg/hari, mm/bulan, atau catatan" /></label><label>Urutan<input type="number" min={0} max={999} required value={order} onChange={event => setOrder(Number(event.target.value))} /></label><div className="study-actions"><button type="submit" className="btn btn-primary">{editor ? 'Simpan topik' : 'Tambahkan'}</button><button type="button" className="btn btn-outline" onClick={() => setEditor(undefined)}>Batal</button></div></fieldset></form></section>}
    {store.loaded && !store.topics.length && <p className="study-empty">Belum ada topik. Tambahkan topik untuk mulai mengisi kalender.</p>}
    {store.topics.length > 0 && <section className="study-card table-scroll"><table className="study-table seasonal-table"><caption>Kalender {year}. Nilai dan catatan kosong berarti belum diisi. Geser tabel untuk melihat seluruh bulan.</caption><thead><tr><th scope="col">Topik pengamatan</th>{MONTHS.map(month => <th scope="col" key={month}>{month}</th>)}</tr></thead><tbody>{store.topics.map(topic => <tr key={topic.id}><th scope="row">{topic.name}<small className="actor-note">{topic.unit || 'Tanpa satuan'}</small><div className="study-row-actions"><button className="btn btn-outline" disabled={disabled} onClick={() => edit(topic)}>Edit</button><button className="btn btn-outline" disabled={disabled} onClick={() => { if (window.confirm(`Arsipkan topik "${topic.name}"? Catatan bulanannya tetap tersimpan di Google Sheets.`)) void store.remove('topics', topic); }}>Hapus</button></div></th>{MONTHS.map((month, index) => {
      const entry = store.getEntry(topic.id, year, index + 1);
      return <td key={month}><label className="calendar-cell-field">Nilai {topic.unit ? `(${topic.unit})` : ''}<textarea aria-label={`${topic.name}, ${month} ${year}: nilai`} maxLength={1000} disabled={disabled} value={entry.value} onChange={event => store.updateEntry(topic.id, year, index + 1, { value: event.target.value })} /></label><label className="calendar-cell-field">Catatan<textarea aria-label={`${topic.name}, ${month} ${year}: catatan`} maxLength={1000} disabled={disabled} value={entry.notes} onChange={event => store.updateEntry(topic.id, year, index + 1, { notes: event.target.value })} /></label>{(entry.value || entry.notes) && <button className="calendar-clear" disabled={disabled} onClick={() => store.updateEntry(topic.id, year, index + 1, { value: '', notes: '' })}>Kosongkan</button>}</td>;
    })}</tr>)}</tbody></table></section>}
    <p className="study-footnote">Kalender disimpan per tahun. Perubahan pada tahun lain tetap ada selama halaman ini terbuka; simpan setiap tahun sebelum menutup halaman.</p>
  </main>;
}
