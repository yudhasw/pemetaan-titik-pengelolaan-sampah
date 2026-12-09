import { useState } from 'react';
import { StudiesController } from '../hooks/useStudies';
import { Actor, ACTOR_ROLES, SeasonalTopic, POWER_RANKINGS } from '../services/studies';
import { ChapatiDiagram } from './ChapatiDiagram';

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
function RankingOptions() { return <><option value="">Belum diisi</option>{POWER_RANKINGS.map(rank => <option key={rank.value} value={rank.value}>{rank.value} · {rank.label}</option>)}</>; }
function RankingField({ actor, role, store, disabled }: { actor: Actor; role: typeof ACTOR_ROLES[number]; store: StudiesController; disabled: boolean }) {
  const rank = POWER_RANKINGS.find(item => item.value === actor.role_rankings[role.key]);
  return <div className="power-ranking-field"><span className="power-ranking-dot" style={{ backgroundColor: rank?.color || '#e5e7eb' }} aria-hidden="true" /><select aria-label={`${actor.name}: power ranking ${role.label}`} disabled={disabled} value={actor.role_rankings[role.key] ?? ''} onChange={event => store.updateActor(actor, { role_rankings: { ...actor.role_rankings, [role.key]: event.target.value ? Number(event.target.value) : null }, [role.key]: Boolean(event.target.value) })}><RankingOptions /></select></div>;
}

export function InstitutionalMapping({ store }: { store: StudiesController }) {
  const [view, setView] = useState<'table' | 'diagram'>('table');
  const [editor, setEditor] = useState<Actor | null | undefined>();
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const disabled = store.busy || store.loading || !store.loaded;
  function edit(actor: Actor | null) { setEditor(actor); setName(actor?.name || ''); setNotes(actor?.notes || ''); }
  return <main className="study-workspace">
    <div className="study-heading">
      <div><h2>Kelembagaan & peran</h2><p>Power ranking tiap peran dan hubungan antaraktor di Tamansari.</p></div>
      <div className="view-toggle-group" aria-label="Tampilan kelembagaan"><button className={`view-toggle-btn ${view === 'table' ? 'active' : ''}`} aria-pressed={view === 'table'} onClick={() => setView('table')}>Tabel peran</button><button className={`view-toggle-btn ${view === 'diagram' ? 'active' : ''}`} aria-pressed={view === 'diagram'} onClick={() => setView('diagram')}>Diagram chapati</button></div>
    </div>
    <div className="study-actions">
      <button className="btn btn-primary" disabled={disabled || !store.actorChanges} onClick={() => void store.saveActors()}>Simpan perubahan</button>
      <button className="btn btn-outline" disabled={disabled} onClick={() => edit(null)}>Tambah aktor</button>
      <button className="btn btn-outline" disabled={store.busy || store.loading} onClick={() => reload(store)}>Muat ulang</button>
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
      <table className="study-table role-table"><caption>Isi power ranking 1–5 secara terpisah untuk setiap peran. Kosong berarti belum dinilai.</caption>
        <thead><tr><th scope="col">Aktor / lembaga</th>{ACTOR_ROLES.map(role => <th scope="col" key={role.key}>{role.label}</th>)}<th scope="col">Tindakan</th></tr></thead>
        <tbody>{store.actors.map(actor => <tr key={actor.id}><th scope="row">{actor.name}{actor.notes && <small className="actor-note">{actor.notes}</small>}</th>
          {ACTOR_ROLES.map(role => <td key={role.key}><RankingField actor={actor} role={role} store={store} disabled={disabled} /></td>)}
          <td><div className="study-row-actions"><button className="btn btn-outline" disabled={disabled} onClick={() => edit(actor)}>Edit</button><button className="btn btn-outline" disabled={disabled} onClick={() => { if (window.confirm(`Hapus aktor "${actor.name}"? Data akan diarsipkan.`)) void store.remove('actors', actor); }}>Hapus</button></div></td></tr>)}</tbody>
      </table>
    </section> : <ChapatiDiagram store={store} />)}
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
    {store.topics.length > 0 && <section className="study-card table-scroll"><table className="study-table seasonal-table"><caption>Kalender {year}. Catatan kosong berarti belum diisi. Geser tabel untuk melihat seluruh bulan.</caption><thead><tr><th scope="col">Topik pengamatan</th>{MONTHS.map(month => <th scope="col" key={month}>{month}</th>)}</tr></thead><tbody>{store.topics.map(topic => <tr key={topic.id}><th scope="row">{topic.name}<div className="study-row-actions"><button className="btn btn-outline" disabled={disabled} onClick={() => edit(topic)}>Edit</button><button className="btn btn-outline" disabled={disabled} onClick={() => { if (window.confirm(`Arsipkan topik "${topic.name}"? Catatan bulanannya tetap tersimpan di Google Sheets.`)) void store.remove('topics', topic); }}>Hapus</button></div></th>{MONTHS.map((month, index) => {
      const entry = store.getEntry(topic.id, year, index + 1);
      return <td key={month}><label className="calendar-cell-field">Catatan<textarea aria-label={`${topic.name}, ${month} ${year}: catatan`} maxLength={1000} disabled={disabled} value={entry.notes || entry.value} onChange={event => store.updateEntry(topic.id, year, index + 1, { notes: event.target.value, value: '' })} /></label>{(entry.value || entry.notes) && <button className="calendar-clear" disabled={disabled} onClick={() => store.updateEntry(topic.id, year, index + 1, { value: '', notes: '' })}>Kosongkan</button>}</td>;
    })}</tr>)}</tbody></table></section>}
    <p className="study-footnote">Kalender disimpan per tahun. Perubahan pada tahun lain tetap ada selama halaman ini terbuka; simpan setiap tahun sebelum menutup halaman.</p>
  </main>;
}
