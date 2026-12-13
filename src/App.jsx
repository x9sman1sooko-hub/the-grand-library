import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Edit3,
  Folder,
  FolderTree,
  Library,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tags,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from './supabaseClient';

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [shelves, setShelves] = useState([]);
  const [genres, setGenres] = useState([]);
  const [books, setBooks] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState('');

  const [selectedShelfId, setSelectedShelfId] = useState('ALL');
  const [selectedGenre, setSelectedGenre] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadAuthor, setUploadAuthor] = useState('');
  const [uploadShelfId, setUploadShelfId] = useState('');
  const [uploadGenre, setUploadGenre] = useState('Fantasy');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const [editingBook, setEditingBook] = useState(null);
  const [shelfModal, setShelfModal] = useState(null); // { id?, name, parent_id }
  const [showGenreModal, setShowGenreModal] = useState(false);
  const [newGenreName, setNewGenreName] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  const fetchAll = async () => {
    if (!supabase || !session) return;
    setLoadingData(true);
    const [shRes, gnRes, bkRes] = await Promise.all([
      supabase.from('shelves').select('*').order('created_at', { ascending: true }),
      supabase.from('genres').select('*').order('name', { ascending: true }),
      supabase.from('books').select('*').order('created_at', { ascending: false }),
    ]);
    if (!shRes.error) setShelves(shRes.data || []);
    if (!gnRes.error) setGenres(gnRes.data || []);
    if (!bkRes.error) setBooks(bkRes.data || []);
    setLoadingData(false);
  };

  useEffect(() => {
    if (session) fetchAll();
  }, [session]);

  const handleAuth = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthLoading(true);
    setAuthMessage('');
    if (authMode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthMessage(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) setAuthMessage(error.message);
      else setAuthMessage('Pendaftaran berhasil! Cek email kamu untuk konfirmasi (jika aktif) atau silakan langsung masuk.');
    }
    setAuthLoading(false);
  };

  const getShelfLabel = (id) => {
    const sh = shelves.find((s) => s.id === id);
    if (!sh) return 'Tanpa Rak';
    if (sh.parent_id) {
      const parent = shelves.find((p) => p.id === sh.parent_id);
      if (parent) return `${parent.name} › ${sh.name}`;
    }
    return sh.name;
  };

  const getShelfDescendants = (id) => {
    const ids = [id];
    shelves.forEach((s) => {
      if (s.parent_id === id) ids.push(s.id);
    });
    return ids;
  };

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const allowed = selectedShelfId === 'ALL' ? null : getShelfDescendants(selectedShelfId);
    const list = books.filter((b) => {
      if (allowed && !allowed.includes(b.shelf_id)) return false;
      if (selectedGenre !== 'ALL' && b.genre !== selectedGenre) return false;
      if (q) {
        const hay = `${b.title} ${b.file_name} ${b.author} ${b.genre} ${getShelfLabel(b.shelf_id)} ${b.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === 'title_asc') return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === 'title_desc') return [...list].sort((a, b) => b.title.localeCompare(a.title));
    return list;
  }, [books, shelves, selectedShelfId, selectedGenre, searchQuery, sortBy]);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadFiles.length || !supabase) return;
    setUploading(true);
    try {
      for (let i = 0; i < uploadFiles.length; i++) {
        const file = uploadFiles[i];
        const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const { error: upErr } = await supabase.storage.from('ebooks').upload(safeName, file);
        if (upErr) throw upErr;

        const { data: pub } = supabase.storage.from('ebooks').getPublicUrl(safeName);
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const { error: dbErr } = await supabase.from('books').insert({
          title: uploadFiles.length === 1 && uploadTitle.trim() ? uploadTitle.trim() : baseName,
          file_name: file.name,
          author: uploadAuthor.trim() || 'Anonim',
          shelf_id: uploadShelfId || (shelves[0]?.id ?? null),
          genre: uploadGenre || (genres[0]?.name ?? 'Fantasy'),
          notes: uploadNotes.trim(),
          file_path: safeName,
          file_url: pub.publicUrl,
          file_size: file.size,
          uploaded_by: session.user.id,
        });
        if (dbErr) throw dbErr;
      }
      setShowUploadModal(false);
      setUploadFiles([]);
      setUploadTitle('');
      setUploadAuthor('');
      setUploadNotes('');
      await fetchAll();
      showToast(`${uploadFiles.length} e-book berhasil diunggah!`);
    } catch (err) {
      showToast(`Gagal upload: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveEditBook = async (e) => {
    e.preventDefault();
    if (!editingBook || !supabase) return;
    const { error } = await supabase
      .from('books')
      .update({
        title: editingBook.title.trim(),
        file_name: editingBook.file_name.trim(),
        author: editingBook.author.trim() || 'Anonim',
        shelf_id: editingBook.shelf_id || null,
        genre: editingBook.genre,
        notes: editingBook.notes || '',
      })
      .eq('id', editingBook.id);
    if (error) showToast(`Gagal menyimpan: ${error.message}`);
    else {
      setEditingBook(null);
      await fetchAll();
      showToast('Informasi buku diperbarui.');
    }
  };

  const handleDeleteBook = async (book) => {
    if (!supabase) return;
    await supabase.storage.from('ebooks').remove([book.file_path]);
    const { error } = await supabase.from('books').delete().eq('id', book.id);
    if (!error) {
      await fetchAll();
      showToast(`"${book.title}" dihapus.`);
    }
  };

  const handleSaveShelf = async (e) => {
    e.preventDefault();
    if (!shelfModal?.name?.trim() || !supabase) return;
    if (shelfModal.id) {
      await supabase
        .from('shelves')
        .update({ name: shelfModal.name.trim(), parent_id: shelfModal.parent_id || null })
        .eq('id', shelfModal.id);
      showToast('Rak diperbarui.');
    } else {
      await supabase
        .from('shelves')
        .insert({ name: shelfModal.name.trim(), parent_id: shelfModal.parent_id || null });
      showToast('Rak baru ditambahkan.');
    }
    setShelfModal(null);
    await fetchAll();
  };

  const handleDeleteShelf = async (id) => {
    if (!supabase) return;
    await supabase.from('shelves').delete().eq('id', id);
    if (selectedShelfId === id) setSelectedShelfId('ALL');
    await fetchAll();
    showToast('Rak dihapus.');
  };

  const handleAddGenre = async (e) => {
    e.preventDefault();
    if (!newGenreName.trim() || !supabase) return;
    const { error } = await supabase.from('genres').insert({ name: newGenreName.trim() });
    if (error) showToast(`Gagal: ${error.message}`);
    else {
      setNewGenreName('');
      setShowGenreModal(false);
      await fetchAll();
      showToast('Genre ditambahkan.');
    }
  };

  const handleDeleteGenre = async (genre) => {
    if (!supabase) return;
    await supabase.from('genres').delete().eq('id', genre.id);
    if (selectedGenre === genre.name) setSelectedGenre('ALL');
    await fetchAll();
    showToast(`Genre "${genre.name}" dihapus.`);
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="wood-panel rounded-2xl p-8 max-w-lg text-center space-y-3">
          <h1 className="font-castle text-2xl font-bold text-gold-light">THE GRAND LIBRARY — katajeda.club</h1>
          <p className="text-sm text-parchment/80">
            Variabel <code className="text-gold-light">VITE_SUPABASE_URL</code> dan{' '}
            <code className="text-gold-light">VITE_SUPABASE_ANON_KEY</code> belum diatur di Vercel.
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="wood-panel rounded-2xl p-7 max-w-md w-full space-y-5 shadow-2xl">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gold to-gold-dark text-obsidian flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" />
            </div>
            <h1 className="font-castle text-2xl font-bold text-gold-light">THE GRAND LIBRARY</h1>
            <p className="text-xs text-parchment/70 uppercase tracking-widest">Perpustakaan Digital katajeda.club</p>
          </div>
          <form onSubmit={handleAuth} className="space-y-3.5">
            <div>
              <label className="block text-xs text-gold-light mb-1">Email Anggota</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full px-3.5 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm text-parchment focus:outline-none focus:border-gold"
              />
            </div>
            <div>
              <label className="block text-xs text-gold-light mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-3.5 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm text-parchment focus:outline-none focus:border-gold"
              />
            </div>
            {authMessage && <p className="text-xs text-amber-300 bg-obsidian/60 p-2.5 rounded-lg border border-gold/25">{authMessage}</p>}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-gold to-gold-dark text-obsidian font-semibold text-sm hover:brightness-110 transition"
            >
              {authLoading ? 'Memproses...' : authMode === 'login' ? 'Masuk ke Perpustakaan' : 'Daftar Anggota Baru'}
            </button>
          </form>
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'register' : 'login');
                setAuthMessage('');
              }}
              className="text-xs text-gold-light hover:underline"
            >
              {authMode === 'login' ? 'Belum punya akun? Daftar di sini' : 'Sudah punya akun? Masuk di sini'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const rootShelves = shelves.filter((s) => !s.parent_id);

  return (
    <div className="min-h-screen pb-16">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 wood-panel px-4 py-2.5 rounded-xl text-sm text-gold-light shadow-2xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-obsidian/85 border-b border-gold/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg border border-gold/30 text-gold-light"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center text-obsidian">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-castle text-base sm:text-lg font-bold text-gold-light">THE GRAND LIBRARY</h1>
                <p className="text-[11px] text-parchment/60 uppercase tracking-widest">Perpustakaan katajeda.club</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setUploadShelfId(shelves[0]?.id || '');
                setUploadGenre(genres[0]?.name || 'Fantasy');
                setShowUploadModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-gold to-gold-dark text-obsidian font-semibold text-xs sm:text-sm"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Upload E-Book</span>
            </button>
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gold/30 text-parchment/80 hover:text-gold-light text-xs sm:text-sm"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-3">
        <div className="wood-panel rounded-2xl p-6 sm:p-8 bg-gradient-to-r from-royal/80 via-velvet/90 to-obsidian">
          <p className="text-xs text-gold-light uppercase tracking-widest">Ruang Baca Komunitas · Online Sync</p>
          <h2 className="font-castle text-2xl sm:text-3xl font-bold text-parchment mt-1">
            Selamat Datang di Perpustakaan katajeda.club
          </h2>
          <p className="text-xs sm:text-sm text-parchment/80 mt-1.5 max-w-2xl">
            Setiap e-book yang di-upload, diganti nama, atau dipindahkan rak akan langsung tersimpan online dan terlihat oleh seluruh anggota komunitas.
          </p>
        </div>
      </section>

      {/* Stats */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-3 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="wood-panel rounded-xl p-4 flex items-center gap-3">
          <Library className="w-6 h-6 text-gold-light" />
          <div>
            <p className="text-xs text-parchment/60">Total Buku</p>
            <p className="font-castle text-xl font-bold text-gold-light">{books.length}</p>
          </div>
        </div>
        <div className="wood-panel rounded-xl p-4 flex items-center gap-3">
          <FolderTree className="w-6 h-6 text-purple-300" />
          <div>
            <p className="text-xs text-parchment/60">Total Rak</p>
            <p className="font-castle text-xl font-bold text-parchment">{shelves.length}</p>
          </div>
        </div>
        <div className="wood-panel rounded-xl p-4 flex items-center gap-3">
          <Sparkles className="w-6 h-6 text-amber-300" />
          <div>
            <p className="text-xs text-parchment/60">Total Genre</p>
            <p className="font-castle text-xl font-bold text-parchment">{genres.length}</p>
          </div>
        </div>
        <div className="wood-panel rounded-xl p-4 flex items-center gap-3">
          <BookOpen className="w-6 h-6 text-emerald-300" />
          <div className="min-w-0">
            <p className="text-xs text-parchment/60">Buku Terbaru</p>
            <p className="text-sm font-semibold text-parchment truncate">{books[0]?.title || '-'}</p>
          </div>
        </div>
      </section>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row gap-6">
        <aside className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:block w-full lg:w-72 shrink-0 space-y-5`}>
          <div className="wood-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-castle text-sm font-bold text-gold-light flex items-center gap-2">
                <Folder className="w-4 h-4" /> RAK BUKU
              </h3>
              <button
                type="button"
                onClick={() => setShelfModal({ name: '', parent_id: '' })}
                className="text-xs px-2.5 py-1 rounded-md bg-gold/15 border border-gold/40 text-gold-light inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Rak
              </button>
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedShelfId('ALL')}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs sm:text-sm ${
                  selectedShelfId === 'ALL' ? 'bg-gold/20 border border-gold/45 text-gold-light font-semibold' : 'text-parchment/80 hover:bg-royal/60'
                }`}
              >
                Semua Rak ({books.length})
              </button>
              {rootShelves.map((sh) => {
                const children = shelves.filter((c) => c.parent_id === sh.id);
                return (
                  <div key={sh.id} className="space-y-1">
                    <div
                      onClick={() => setSelectedShelfId(sh.id)}
                      className={`group flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-xs sm:text-sm ${
                        selectedShelfId === sh.id ? 'bg-gold/20 border border-gold/45 text-gold-light font-semibold' : 'text-parchment/85 hover:bg-royal/60'
                      }`}
                    >
                      <span className="truncate">{sh.name}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShelfModal({ id: sh.id, name: sh.name, parent_id: sh.parent_id || '' });
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:text-gold-light"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteShelf(sh.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    {children.map((ch) => (
                      <div
                        key={ch.id}
                        onClick={() => setSelectedShelfId(ch.id)}
                        className={`group ml-4 flex items-center justify-between px-3 py-1.5 rounded-xl cursor-pointer text-xs ${
                          selectedShelfId === ch.id ? 'bg-gold/20 border border-gold/45 text-gold-light font-semibold' : 'text-parchment/75 hover:bg-royal/60'
                        }`}
                      >
                        <span className="truncate">↳ {ch.name}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShelfModal({ id: ch.id, name: ch.name, parent_id: ch.parent_id || '' });
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:text-gold-light"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteShelf(ch.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="wood-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-castle text-sm font-bold text-gold-light flex items-center gap-2">
                <Tags className="w-4 h-4" /> GENRE
              </h3>
              <button
                type="button"
                onClick={() => setShowGenreModal(true)}
                className="text-xs px-2.5 py-1 rounded-md bg-gold/15 border border-gold/40 text-gold-light inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Genre
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedGenre('ALL')}
                className={`px-2.5 py-1 rounded-full text-xs border ${
                  selectedGenre === 'ALL' ? 'bg-gold text-obsidian border-gold font-semibold' : 'border-gold/25 text-parchment/80'
                }`}
              >
                Semua
              </button>
              {genres.map((g) => (
                <div
                  key={g.id}
                  className={`inline-flex items-center rounded-full border ${
                    selectedGenre === g.name ? 'bg-gold text-obsidian border-gold font-semibold' : 'border-gold/25 text-parchment/80'
                  }`}
                >
                  <button type="button" onClick={() => setSelectedGenre(g.name)} className="pl-2.5 pr-1.5 py-1 text-xs">
                    {g.name}
                  </button>
                  <button type="button" onClick={() => handleDeleteGenre(g)} className="pr-2 text-xs opacity-60 hover:text-rose-400">
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <section className="flex-1 min-w-0 space-y-4">
          <div className="wood-panel rounded-2xl p-3.5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gold/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul buku, penulis, rak, atau genre..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-obsidian/70 border border-gold/25 text-sm text-parchment focus:outline-none focus:border-gold"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/25 text-xs sm:text-sm text-parchment"
            >
              <option value="newest">Terbaru</option>
              <option value="title_asc">Judul (A–Z)</option>
              <option value="title_desc">Judul (Z–A)</option>
            </select>
          </div>

          {loadingData ? (
            <div className="wood-panel rounded-2xl p-8 text-center text-sm text-parchment/70">Memuat koleksi perpustakaan...</div>
          ) : !filteredBooks.length ? (
            <div className="wood-panel rounded-2xl p-10 text-center text-sm text-parchment/70">
              Belum ada buku di rak ini. Klik <strong>Upload E-Book</strong> untuk menambahkan buku pertama!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredBooks.map((b) => (
                <article key={b.id} className="book-card rounded-2xl p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-parchment/60">
                      <span className="px-2 py-0.5 rounded bg-gold/15 border border-gold/30 text-gold-light uppercase font-bold">
                        {b.file_name.split('.').pop()}
                      </span>
                      <span>{formatBytes(b.file_size)}</span>
                    </div>
                    <h4 className="font-castle text-base font-bold text-parchment mt-2.5">{b.title}</h4>
                    <p className="text-xs text-gold-light/85 mt-0.5">{b.author}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-royal/90 text-purple-200">{getShelfLabel(b.shelf_id)}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-amber-900/35 text-gold-light">{b.genre}</span>
                    </div>
                    {b.notes && <p className="text-xs text-parchment/65 mt-2 line-clamp-2">{b.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 mt-4 pt-3 border-t border-gold/15">
                    <a
                      href={b.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-gold/15 border border-gold/35 text-gold-light text-xs font-medium text-center inline-flex items-center justify-center gap-1"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> Baca / Unduh
                    </a>
                    <button
                      type="button"
                      onClick={() => setEditingBook({ ...b })}
                      className="p-1.5 rounded-lg border border-gold/25 text-parchment/80 hover:text-gold-light"
                      title="Edit / Ganti Nama"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBook(b)}
                      className="p-1.5 rounded-lg border border-gold/25 text-parchment/70 hover:text-rose-400"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Modal Upload */}
      {showUploadModal && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="wood-panel rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-castle text-lg font-bold text-gold-light">Upload E-Book</h3>
              <button type="button" onClick={() => setShowUploadModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleUploadSubmit} className="space-y-3">
              <input
                type="file"
                multiple
                required
                accept=".pdf,.epub,.txt,.doc,.docx"
                onChange={(e) => setUploadFiles(Array.from(e.target.files || []))}
                className="w-full text-xs text-parchment"
              />
              {uploadFiles.length <= 1 && (
                <input
                  type="text"
                  placeholder="Judul Buku (opsional)"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
                />
              )}
              <input
                type="text"
                placeholder="Penulis"
                value={uploadAuthor}
                onChange={(e) => setUploadAuthor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={uploadShelfId}
                  onChange={(e) => setUploadShelfId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
                >
                  {shelves.map((s) => (
                    <option key={s.id} value={s.id}>{getShelfLabel(s.id)}</option>
                  ))}
                </select>
                <select
                  value={uploadGenre}
                  onChange={(e) => setUploadGenre(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
                >
                  {genres.map((g) => (
                    <option key={g.id} value={g.name}>{g.name}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Catatan singkat"
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              />
              <button
                type="submit"
                disabled={uploading}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-gold to-gold-dark text-obsidian font-semibold text-sm"
              >
                {uploading ? 'Mengunggah...' : 'Simpan ke Perpustakaan'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Buku */}
      {editingBook && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="wood-panel rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-castle text-lg font-bold text-gold-light">Edit Buku</h3>
              <button type="button" onClick={() => setEditingBook(null)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveEditBook} className="space-y-3">
              <input
                type="text"
                required
                value={editingBook.title}
                onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              />
              <input
                type="text"
                required
                value={editingBook.file_name}
                onChange={(e) => setEditingBook({ ...editingBook, file_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              />
              <input
                type="text"
                value={editingBook.author || ''}
                onChange={(e) => setEditingBook({ ...editingBook, author: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editingBook.shelf_id || ''}
                  onChange={(e) => setEditingBook({ ...editingBook, shelf_id: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
                >
                  {shelves.map((s) => (
                    <option key={s.id} value={s.id}>{getShelfLabel(s.id)}</option>
                  ))}
                </select>
                <select
                  value={editingBook.genre || ''}
                  onChange={(e) => setEditingBook({ ...editingBook, genre: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
                >
                  {genres.map((g) => (
                    <option key={g.id} value={g.name}>{g.name}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                value={editingBook.notes || ''}
                onChange={(e) => setEditingBook({ ...editingBook, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-gold to-gold-dark text-obsidian font-semibold text-sm"
              >
                Simpan Perubahan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Shelf */}
      {shelfModal && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="wood-panel rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-castle text-lg font-bold text-gold-light">{shelfModal.id ? 'Edit Rak' : 'Tambah Rak'}</h3>
              <button type="button" onClick={() => setShelfModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveShelf} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Nama Rak"
                value={shelfModal.name}
                onChange={(e) => setShelfModal({ ...shelfModal, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              />
              <select
                value={shelfModal.parent_id}
                onChange={(e) => setShelfModal({ ...shelfModal, parent_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              >
                <option value="">-- Rak Utama --</option>
                {rootShelves
                  .filter((r) => r.id !== shelfModal.id)
                  .map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
              </select>
              <button type="submit" className="w-full py-2 rounded-xl bg-gradient-to-r from-gold to-gold-dark text-obsidian font-semibold text-sm">
                Simpan Rak
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Genre */}
      {showGenreModal && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="wood-panel rounded-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-castle text-base font-bold text-gold-light">Tambah Genre</h3>
              <button type="button" onClick={() => setShowGenreModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAddGenre} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Nama Genre"
                value={newGenreName}
                onChange={(e) => setNewGenreName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-obsidian/80 border border-gold/30 text-sm"
              />
              <button type="submit" className="w-full py-2 rounded-xl bg-gradient-to-r from-gold to-gold-dark text-obsidian font-semibold text-sm">
                Tambah
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
