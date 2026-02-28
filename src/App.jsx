import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, Clock, MapPin, Check, Trash2, HardDrive, Calculator, Search, Plus, X } from 'lucide-react';

const AREAS = {
  'VIP': 7,
  'Lesehan': 13,
  'Meja': 3,
  'D': 10,
  'Rooftop': 12,
  'KSP': 12
};

const STORAGE_KEY = 'sonia_cafe_reservations_final';

// Helper: Mendapatkan tanggal hari ini dengan format YYYY-MM-DD
const getToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function App() {
  // --- Data State ---
  const [reservations, setReservations] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { 
      return []; 
    }
  });

  // --- UI State ---
  const [activeArea, setActiveArea] = useState('VIP');
  const [filterDate, setFilterDate] = useState(getToday());
  const [searchTerm, setSearchTerm] = useState('');

  // --- Form State ---
  // REVISI: tableId (string) diubah menjadi tableIds (Array) untuk menampung banyak meja
  const initialForm = {
    name: '', phone: '', date: getToday(), time: '18:00', pax: '', dpMethod: 'Transfer', dpAmount: '', tableIds: []
  };
  const [formData, setFormData] = useState(initialForm);
  const [errorMsg, setErrorMsg] = useState('');

  // --- Sinkronisasi Otomatis ke Local Storage ---
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations));
  }, [reservations]);

  // --- Helper Kompatibilitas Data Lama & Baru ---
  // Mencegah error jika membaca data lama yang masih pakai string tableId
  const getTableArray = (res) => {
    if (res.tableIds && Array.isArray(res.tableIds)) return res.tableIds;
    if (res.tableId) return [res.tableId]; // konversi data lama ke array
    return [];
  };

  // --- Logika Bisnis & Metrik ---
  const filteredReservations = useMemo(() => {
    return reservations
      .filter(r => (filterDate === 'ALL' || r.date === filterDate))
      .filter(r => {
        const tables = getTableArray(r);
        const searchLower = searchTerm.toLowerCase();
        return (
          r.name.toLowerCase().includes(searchLower) || 
          r.phone.includes(searchTerm) ||
          tables.some(t => t.toLowerCase().includes(searchLower))
        );
      })
      .sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`));
  }, [reservations, filterDate, searchTerm]);

  const dailyMetrics = useMemo(() => {
    const todayRes = reservations.filter(r => r.date === filterDate);
    // REVISI METRIK: Menghitung total FISIK meja yang terpakai, bukan jumlah transaksi reservasinya
    const totalTables = todayRes.reduce((sum, r) => sum + getTableArray(r).length, 0);
    const totalPax = todayRes.reduce((sum, r) => sum + (Number(r.pax) || 0), 0);
    const totalDP = todayRes.reduce((sum, r) => sum + (Number(r.dpAmount) || 0), 0);
    return { tableCount: totalTables, totalPax, totalDP };
  }, [reservations, filterDate]);

  // --- Handlers ---
  const handleInput = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'date') setErrorMsg(''); 
  };

  // Logika toggle pilih/hapus meja
  const toggleTable = (tableId) => {
    setFormData(prev => {
      const isSelected = prev.tableIds.includes(tableId);
      if (isSelected) {
        return { ...prev, tableIds: prev.tableIds.filter(id => id !== tableId) };
      } else {
        return { ...prev, tableIds: [...prev.tableIds, tableId] };
      }
    });
    setErrorMsg('');
  };

  const submitReservation = (e) => {
    e.preventDefault();
    const { name, date, time, pax, dpAmount, tableIds } = formData;
    
    if (!name || !date || !time || !pax || tableIds.length === 0 || !dpAmount) {
      setErrorMsg('Data belum lengkap. Pastikan minimal 1 Meja & nominal DP terisi.');
      return;
    }

    // Validasi bentrok untuk semua meja yang dipilih
    const conflictTable = tableIds.find(tId => 
      reservations.some(r => r.date === date && getTableArray(r).includes(tId))
    );

    if (conflictTable) {
      setErrorMsg(`Gagal: Meja ${conflictTable} sudah dipesan orang lain pada tanggal tersebut.`);
      return;
    }

    const secureId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36);

    // Menyimpan data dengan format array
    const newRes = { 
      ...formData, 
      id: secureId, 
      createdAt: new Date().toISOString() 
    };
    
    setReservations(prev => [...prev, newRes]);
    // Reset form tapi pertahankan tanggal
    setFormData({ ...initialForm, date: formData.date }); 
    setErrorMsg('');
  };

  const deleteRes = (id) => {
    if (window.confirm('Hapus reservasi ini secara permanen? Data tidak dapat dikembalikan.')) {
      setReservations(prev => prev.filter(r => r.id !== id));
    }
  };

  // --- Render Helpers ---
  const renderTableGrid = () => {
    const tables = [];
    for (let i = 1; i <= AREAS[activeArea]; i++) {
      const tableId = `${activeArea}-${i}`;
      const isSelected = formData.tableIds.includes(tableId);
      
      // Mengecek apakah meja ini ada di dalam array reservasi manapun pada tanggal yg sama
      const isBooked = formData.date && reservations.some(r => 
        r.date === formData.date && getTableArray(r).includes(tableId)
      );

      tables.push(
        <button
          key={tableId} 
          type="button" 
          disabled={isBooked}
          onClick={() => toggleTable(tableId)}
          className={`
            h-10 text-sm font-medium rounded border transition-colors flex items-center justify-center relative
            ${isBooked 
              ? 'bg-zinc-100 border-zinc-200 text-zinc-400 cursor-not-allowed' 
              : isSelected 
                ? 'bg-zinc-900 border-zinc-900 text-white shadow-inner' 
                : 'bg-white border-zinc-300 text-zinc-700 hover:border-zinc-500 hover:bg-zinc-50'
            }
          `}
        >
          {isSelected && <Check className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-zinc-900 text-white rounded-full p-[2px] shadow-sm" />}
          {i}
        </button>
      );
    }
    return tables;
  };

  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-900 font-sans p-4 md:p-6 selection:bg-zinc-300 selection:text-zinc-900">
      
      {/* Top Navbar */}
      <header className="max-w-[1400px] mx-auto mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 leading-tight">Sonia Cafe</h1>
          <p className="text-xs text-zinc-500 font-medium tracking-wide">RESERVATION POS DASHBOARD</p>
        </div>
        <div className="flex items-center gap-2.5 text-[10px] uppercase tracking-wider font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded border border-emerald-200 shadow-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          Sistem Online
        </div>
      </header>

      {/* Main Layout */}
      <main className="max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: Input Form */}
        <section className="lg:col-span-4 bg-white border border-zinc-200 shadow-sm rounded-lg overflow-hidden flex flex-col">
          <div className="bg-zinc-50 border-b border-zinc-200 px-4 py-3 flex items-center gap-2">
            <Plus className="w-4 h-4 text-zinc-700" />
            <h2 className="text-sm font-semibold text-zinc-900">Reservasi Baru</h2>
          </div>

          <form onSubmit={submitReservation} className="p-4 flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">Nama Pelanggan</label>
                <input required type="text" name="name" value={formData.name} onChange={handleInput} 
                  className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded focus:border-zinc-600 focus:ring-1 focus:ring-zinc-600 outline-none transition-shadow" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">Nomor Kontak</label>
                <input required type="tel" name="phone" value={formData.phone} onChange={handleInput} 
                  className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded focus:border-zinc-600 focus:ring-1 focus:ring-zinc-600 outline-none transition-shadow" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-zinc-100 pt-4">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">Tanggal</label>
                <input required type="date" name="date" value={formData.date} onChange={handleInput} 
                  className="w-full h-9 px-2 text-sm bg-white border border-zinc-300 rounded focus:border-zinc-600 outline-none transition-shadow" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">Waktu</label>
                <input required type="time" name="time" value={formData.time} onChange={handleInput} 
                  className="w-full h-9 px-2 text-sm bg-white border border-zinc-300 rounded focus:border-zinc-600 outline-none transition-shadow" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">Pax (Org)</label>
                <input required type="number" min="1" name="pax" value={formData.pax} onChange={handleInput} 
                  className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded focus:border-zinc-600 outline-none transition-shadow no-spinner" placeholder="Jml" />
              </div>
            </div>

            {/* MULTI-SELECT TABLE AREA */}
            <div className="border border-zinc-200 rounded-md bg-zinc-50/50 p-3">
              <div className="flex justify-between items-center mb-3">
                <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wide flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> Alokasi Meja (Bisa Pilih {'>'}1)
                </label>
                <span className="text-[10px] bg-zinc-200 text-zinc-700 px-2 py-0.5 rounded font-bold">
                  Tgl: {formData.date ? formData.date.split('-').reverse().join('/') : '?'}
                </span>
              </div>
              
              <div className="flex flex-wrap gap-1.5 mb-3 pb-3 border-b border-zinc-200/60">
                {Object.keys(AREAS).map(area => (
                  <button key={area} type="button" onClick={() => setActiveArea(area)}
                    className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                      activeArea === area 
                      ? 'bg-zinc-800 text-white border-zinc-800' 
                      : 'bg-white text-zinc-600 border-zinc-300 hover:bg-zinc-100 hover:text-zinc-900'
                    }`}>
                    {area}
                  </button>
                ))}
              </div>
              
              <div className="grid grid-cols-5 gap-2">
                {renderTableGrid()}
              </div>

              {/* Tampilan Tag Meja Terpilih */}
              {formData.tableIds.length > 0 && (
                <div className="mt-4 pt-3 border-t border-zinc-200/60">
                  <span className="block text-[10px] text-zinc-500 font-bold mb-2 uppercase">Meja Terpilih ({formData.tableIds.length}):</span>
                  <div className="flex flex-wrap gap-1.5">
                    {formData.tableIds.map(id => (
                      <span key={id} className="font-bold text-[11px] text-zinc-900 bg-white shadow-sm px-2 py-1 rounded border border-zinc-300 flex items-center gap-1.5">
                        {id}
                        <button type="button" onClick={() => toggleTable(id)} className="text-zinc-400 hover:text-red-500 transition-colors">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-zinc-100 pt-4">
               <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5" /> Down Payment (DP)
                </label>
              <div className="flex gap-2">
                <select name="dpMethod" value={formData.dpMethod} onChange={handleInput} 
                  className="h-9 px-2 text-sm font-medium bg-white border border-zinc-300 rounded focus:border-zinc-600 outline-none w-1/3 transition-shadow">
                  <option value="Transfer">Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
                <div className="relative w-2/3">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-zinc-400">Rp</span>
                  <input required type="number" name="dpAmount" value={formData.dpAmount} onChange={handleInput} 
                    className="w-full h-9 pl-9 pr-3 text-sm font-medium bg-white border border-zinc-300 rounded focus:border-zinc-600 outline-none transition-shadow no-spinner" 
                    placeholder="Nominal" />
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="text-xs text-red-700 bg-red-50 p-2.5 rounded border border-red-200 font-medium">
                {errorMsg}
              </div>
            )}

            <button type="submit" className="w-full h-10 mt-2 bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold rounded transition-colors shadow-sm">
              Simpan Reservasi
            </button>
          </form>
        </section>

        {/* RIGHT COLUMN: Database & Analytics */}
        <section className="lg:col-span-8 flex flex-col gap-4">
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-zinc-200 shadow-sm rounded-lg p-4">
              <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide">Fisik Meja Terpakai</p>
              <p className="text-2xl font-bold text-zinc-900 mt-1">{dailyMetrics.tableCount} <span className="text-sm font-medium text-zinc-400">meja</span></p>
            </div>
            <div className="bg-white border border-zinc-200 shadow-sm rounded-lg p-4">
              <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide">Estimasi Tamu</p>
              <p className="text-2xl font-bold text-zinc-900 mt-1">{dailyMetrics.totalPax} <span className="text-sm font-medium text-zinc-400">pax</span></p>
            </div>
            <div className="bg-white border border-zinc-200 shadow-sm rounded-lg p-4">
              <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide">Total DP Masuk</p>
              <p className="text-2xl font-bold text-zinc-900 mt-1"><span className="text-sm font-medium text-zinc-400">Rp</span> {dailyMetrics.totalDP.toLocaleString('id-ID')}</p>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 shadow-sm rounded-lg overflow-hidden flex flex-col flex-1 min-h-[500px]">
            <div className="bg-zinc-50 border-b border-zinc-200 p-4 flex flex-col sm:flex-row justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-zinc-500" />
                
                {/* Filter Tanggal Kustom */}
                <div className="flex items-center bg-white border border-zinc-300 rounded shadow-sm h-9 overflow-hidden focus-within:border-zinc-500 transition-colors">
                  <input 
                    type="date" 
                    value={filterDate === 'ALL' ? '' : filterDate} 
                    onChange={(e) => setFilterDate(e.target.value || 'ALL')}
                    className="h-full px-2 text-sm font-medium text-zinc-800 outline-none bg-transparent cursor-pointer"
                    title="Pilih tanggal spesifik"
                  />
                  <button 
                    type="button"
                    onClick={() => setFilterDate('ALL')}
                    className={`h-full px-3 text-xs font-bold border-l border-zinc-300 transition-colors ${
                      filterDate === 'ALL' 
                        ? 'bg-zinc-800 text-white' 
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                    }`}
                  >
                    SEMUA
                  </button>
                </div>
              </div>
              
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input type="text" placeholder="Cari nama / kontak / meja..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-zinc-300 rounded focus:border-zinc-500 outline-none shadow-sm transition-shadow" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-white border-b border-zinc-200 text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Jadwal</th>
                    <th className="px-5 py-3.5">Pelanggan</th>
                    <th className="px-5 py-3.5">Alokasi Meja</th>
                    <th className="px-5 py-3.5">Pax</th>
                    <th className="px-5 py-3.5">Status DP</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredReservations.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-4 py-16 text-center text-zinc-500">
                        <div className="flex flex-col items-center justify-center">
                          <Clock className="w-10 h-10 text-zinc-300 mb-3" />
                          <p className="font-medium">Tidak ada data reservasi.</p>
                          <p className="text-xs mt-1 text-zinc-400">Pastikan filter tanggal sudah sesuai.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredReservations.map((res) => (
                      <tr key={res.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="px-5 py-3">
                          <p className="font-bold text-zinc-900">{res.time}</p>
                          {filterDate === 'ALL' && <p className="text-[11px] font-medium text-zinc-500">{res.date?.split('-').reverse().join('/') || '-'}</p>}
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-zinc-900">{res.name}</p>
                          <p className="text-[11px] font-medium text-zinc-500">{res.phone}</p>
                        </td>
                        <td className="px-5 py-3">
                          {/* Rendering array meja dengan flex-wrap agar rapi jika banyak */}
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {getTableArray(res).map(tId => (
                              <span key={tId} className="bg-zinc-100 text-zinc-800 border border-zinc-200 px-2 py-0.5 rounded text-[10px] font-bold shadow-sm">
                                {tId}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-3 font-medium text-zinc-700">{res.pax} org</td>
                        <td className="px-5 py-3">
                          <p className="font-bold text-zinc-900">Rp {(Number(res.dpAmount) || 0).toLocaleString('id-ID')}</p>
                          <p className="text-[11px] font-medium text-zinc-500">{res.dpMethod}</p>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button onClick={() => deleteRes(res.id)} className="text-zinc-400 hover:text-red-600 transition-colors p-1.5 rounded hover:bg-red-50" title="Batalkan/Hapus">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

      </main>
    </div>
  );
}
