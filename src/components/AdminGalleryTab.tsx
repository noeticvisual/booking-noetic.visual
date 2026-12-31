import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Images, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import {
  deletePortfolioPhoto,
  savePortfolioPhoto,
  uploadStudioImageFromGallery,
} from '../services/studioRepository';
import {
  SERVICE_CATEGORIES,
  type PortfolioShowcaseItem,
} from '../types/studio';
import {
  MAX_ALBUM_PHOTOS_PER_SESSION,
  RECOMMENDED_MIN_ALBUM_PHOTOS,
  clampNewExtraAlbumFiles,
  getAlbumQuotaSummary,
} from '../utils/portfolioAlbum';
import { EditorialImage } from './EditorialImage';

interface AdminGalleryTabProps {
  photos: PortfolioShowcaseItem[];
  onPhotosChange: (next: PortfolioShowcaseItem[]) => void;
  onPortfolioUpdated: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AdminGalleryTab({
  photos,
  onPhotosChange,
  onPortfolioUpdated,
  onNotify,
}: AdminGalleryTabProps) {
  const [filterCat, setFilterCat] = useState<string>('Semua');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<string>(SERVICE_CATEGORIES[0]);
  const [eyebrow, setEyebrow] = useState('PERSONAL ARCHIVE');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [imageSrc, setImageSrc] = useState('');
  const [albumImages, setAlbumImages] = useState<string[]>([]);
  const [sortOrder, setSortOrder] = useState(String(photos.length + 1));
  const [isActive, setIsActive] = useState(true);

  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingAlbum, setUploadingAlbum] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [addingAlbumId, setAddingAlbumId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setCategory(SERVICE_CATEGORIES[0]);
    setEyebrow('PERSONAL ARCHIVE');
    setTitle('');
    setCaption('');
    setImageSrc('');
    setAlbumImages([]);
    setSortOrder(String(photos.length + 1));
    setIsActive(true);
  };

  const handleEditItem = (item: PortfolioShowcaseItem) => {
    setEditingId(item.id);
    setCategory(item.category);
    setEyebrow(item.eyebrow);
    setTitle(item.title);
    setCaption(item.caption);
    setImageSrc(item.image_src);
    setAlbumImages(item.album_images ?? []);
    setSortOrder(String(item.sort_order ?? 1));
    setIsActive(item.is_active !== false);
  };

  const handleFileSelectedForForm = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingFile(true);
    try {
      const storedUrl = await uploadStudioImageFromGallery(file, 'portfolio');
      setImageSrc(storedUrl);
      if (!title.trim()) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        setTitle(cleanName.slice(0, 60));
      }
      onNotify('success', 'Foto sampul siap. Tambahkan foto album jika perlu lalu klik Simpan.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca foto dari galeri.';
      onNotify('error', msg);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAlbumFilesSelectedForForm = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const { allowedCount, skippedCount } = clampNewExtraAlbumFiles(
      albumImages.length,
      files.length,
      true
    );

    if (allowedCount <= 0) {
      onNotify(
        'error',
        `Batas maksimal ${MAX_ALBUM_PHOTOS_PER_SESSION} foto per sesi (1 sampul + 14 album) telah tercapai. Hapus sebagian foto jika ingin mengganti.`
      );
      return;
    }

    const filesToUpload = files.slice(0, allowedCount);

    setUploadingAlbum(true);
    try {
      const uploaded: string[] = [];
      for (const file of filesToUpload) {
        const url = await uploadStudioImageFromGallery(file, 'portfolio');
        uploaded.push(url);
      }
      setAlbumImages((prev) => [...prev, ...uploaded]);
      onNotify(
        'success',
        skippedCount > 0
          ? `${uploaded.length} foto ditambahkan (${skippedCount} dilewati karena batas ${MAX_ALBUM_PHOTOS_PER_SESSION} foto per sesi). Klik Simpan untuk menyimpan permanen.`
          : `${uploaded.length} foto tambahan siap di album. Klik Simpan untuk menyimpan permanen.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto album.';
      onNotify('error', msg);
    } finally {
      setUploadingAlbum(false);
    }
  };

  const handleRemoveFormAlbumPhoto = (indexToRemove: number) => {
    setAlbumImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSaveForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!imageSrc.trim()) {
      onNotify('error', 'Pilih foto sampul dari galeri perangkat terlebih dahulu.');
      return;
    }
    if (!title.trim()) {
      onNotify('error', 'Judul portofolio wajib diisi.');
      return;
    }

    setSavingPhoto(true);
    try {
      const saved = await savePortfolioPhoto({
        id: editingId ?? undefined,
        category,
        eyebrow: eyebrow.trim() || 'NOETIC ARCHIVE',
        title: title.trim(),
        caption: caption.trim(),
        image_src: imageSrc.trim(),
        image_alt: title.trim(),
        album_images: albumImages,
        sort_order: Number(sortOrder) || 0,
        is_active: isActive,
      });

      const nextList = editingId
        ? photos.map((p) => (p.id === saved.id ? saved : p))
        : [saved, ...photos];
      nextList.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      onPhotosChange(nextList);
      await onPortfolioUpdated();
      resetForm();
      onNotify(
        'success',
        `Portofolio "${saved.title}" (${(saved.album_images ?? []).length + 1} foto) berhasil disimpan permanen.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'INVALID_IMAGE_SOURCE') {
        onNotify('error', 'Sumber foto tidak valid. Gunakan unggahan galeri atau URL https://.');
      } else {
        onNotify('error', 'Gagal menyimpan foto galeri.');
      }
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleReplaceExistingPhoto = async (
    item: PortfolioShowcaseItem,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setReplacingId(item.id);
    try {
      const newSrc = await uploadStudioImageFromGallery(file, 'portfolio');
      const saved = await savePortfolioPhoto({
        ...item,
        image_src: newSrc,
      });
      onPhotosChange(photos.map((p) => (p.id === saved.id ? saved : p)));
      await onPortfolioUpdated();
      if (editingId === item.id) {
        setImageSrc(newSrc);
      }
      onNotify('success', `Foto sampul untuk "${saved.title}" berhasil diganti dan disimpan.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengganti foto.';
      onNotify('error', msg);
    } finally {
      setReplacingId(null);
    }
  };

  const handleAppendAlbumPhotosToItem = async (
    item: PortfolioShowcaseItem,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const existingAlbum = item.album_images ?? [];
    const { allowedCount, skippedCount } = clampNewExtraAlbumFiles(
      existingAlbum.length,
      files.length,
      true
    );

    if (allowedCount <= 0) {
      onNotify(
        'error',
        `Album "${item.title}" sudah mencapai batas ${MAX_ALBUM_PHOTOS_PER_SESSION} foto per sesi. Foto lama tetap aman.`
      );
      return;
    }

    const filesToUpload = files.slice(0, allowedCount);

    setAddingAlbumId(item.id);
    try {
      const uploaded: string[] = [];
      for (const file of filesToUpload) {
        const url = await uploadStudioImageFromGallery(file, 'portfolio');
        uploaded.push(url);
      }
      const nextAlbum = [...existingAlbum, ...uploaded];
      const saved = await savePortfolioPhoto({
        ...item,
        album_images: nextAlbum,
      });
      onPhotosChange(photos.map((p) => (p.id === saved.id ? saved : p)));
      await onPortfolioUpdated();
      if (editingId === item.id) {
        setAlbumImages(nextAlbum);
      }
      onNotify(
        'success',
        skippedCount > 0
          ? `${uploaded.length} foto ditambahkan ke "${saved.title}" (${skippedCount} dilewati karena batas maksimal ${MAX_ALBUM_PHOTOS_PER_SESSION} foto per sesi).`
          : `${uploaded.length} foto baru berhasil ditambahkan ke album "${saved.title}" dan disimpan permanen.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menambah foto ke album.';
      onNotify('error', msg);
    } finally {
      setAddingAlbumId(null);
    }
  };

  const handleRemoveExistingAlbumPhoto = async (
    item: PortfolioShowcaseItem,
    indexToRemove: number
  ) => {
    const nextAlbum = (item.album_images ?? []).filter((_, idx) => idx !== indexToRemove);
    try {
      const saved = await savePortfolioPhoto({
        ...item,
        album_images: nextAlbum,
      });
      onPhotosChange(photos.map((p) => (p.id === saved.id ? saved : p)));
      await onPortfolioUpdated();
      if (editingId === item.id) {
        setAlbumImages(nextAlbum);
      }
      onNotify('success', `1 foto album dari "${saved.title}" dihapus.`);
    } catch {
      onNotify('error', 'Gagal memperbarui album foto.');
    }
  };

  const handleDelete = async (item: PortfolioShowcaseItem) => {
    try {
      await deletePortfolioPhoto(item.id);
      onPhotosChange(photos.filter((p) => p.id !== item.id));
      await onPortfolioUpdated();
      if (editingId === item.id) {
        resetForm();
      }
      onNotify('success', `Portofolio "${item.title}" dihapus dari galeri.`);
    } catch {
      onNotify('error', 'Gagal menghapus foto.');
    }
  };

  const visiblePhotos =
    filterCat === 'Semua' ? photos : photos.filter((p) => p.category === filterCat);
  const formTotalPhotos = (imageSrc.trim() ? 1 : 0) + albumImages.length;
  const formQuota = getAlbumQuotaSummary(formTotalPhotos);
  const formClamp = clampNewExtraAlbumFiles(albumImages.length, 1, true);
  const formCanAddMore = formClamp.remainingSlots > 0;

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
      <form
        onSubmit={handleSaveForm}
        className="lg:col-span-5 border border-[#141312]/12 bg-[#FFFFFF] p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#141312]/10 pb-3">
          <h2 className="font-editorial text-2xl text-[#141312]">
            {editingId ? 'Edit Portofolio & Album' : 'Tambah Portofolio dari Galeri'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#8C683D] underline cursor-pointer"
            >
              Batal Edit
            </button>
          )}
        </div>

        {/* Direct Gallery Picker for Cover Photo */}
        <div className="space-y-2.5">
          <div className="h-48 overflow-hidden border border-[#141312]/12 bg-[#F4F2ED]">
            {imageSrc ? (
              <EditorialImage
                src={imageSrc}
                alt={title || 'Pratinjau foto sampul yang dipilih'}
                className="h-full"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-[#5F5B54]">
                <ImagePlus className="h-6 w-6 text-[#8C683D]" aria-hidden="true" />
                <span>Belum ada foto sampul dipilih. Pilih foto langsung dari galeri perangkat Anda.</span>
              </div>
            )}
          </div>

          <label
            htmlFor="gallery-photo-file-input"
            className="inline-flex w-full items-center justify-center gap-2 border border-[#141312]/25 bg-[#F8F7F4] px-4 py-2.5 text-xs font-medium text-[#141312] rounded-[2px] hover:bg-[#F4F2ED] cursor-pointer"
          >
            <ImagePlus className="h-4 w-4 text-[#8C683D]" aria-hidden="true" />
            <span>{uploadingFile ? 'Memproses foto sampul...' : 'Pilih Foto Sampul dari Galeri'}</span>
            <input
              id="gallery-photo-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              disabled={uploadingFile}
              onChange={handleFileSelectedForForm}
              className="sr-only"
            />
          </label>
        </div>

        {/* Additional Album Photos Upload */}
        <div className="border border-[#141312]/10 bg-[#F8F7F4] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#141312]">
                Foto Album Sesi{' '}
                <span className="tabular-nums-mono text-[#8C683D]">
                  ({formTotalPhotos} / {MAX_ALBUM_PHOTOS_PER_SESSION})
                </span>
              </p>
              <p
                className={`text-[11px] ${
                  formQuota.tone === 'ideal'
                    ? 'text-emerald-800'
                    : formQuota.tone === 'full' || formQuota.tone === 'over'
                    ? 'text-[#8C683D]'
                    : 'text-[#5F5B54]'
                }`}
              >
                {formQuota.statusLabel} (1 sampul + {albumImages.length} tambahan)
              </p>
            </div>
            <label
              htmlFor="gallery-album-files-input"
              className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium rounded-[2px] whitespace-nowrap shrink-0 ${
                formCanAddMore && !uploadingAlbum
                  ? 'border-[#8C683D] text-[#8C683D] hover:bg-[#F4F2ED] cursor-pointer'
                  : 'border-[#141312]/15 text-[#5F5B54]/60 bg-[#F4F2ED]/60 cursor-not-allowed'
              }`}
            >
              <Images className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {uploadingAlbum
                  ? 'Mengunggah...'
                  : formCanAddMore
                  ? '+ Tambah ke Album'
                  : 'Batas 15 Foto'}
              </span>
              <input
                id="gallery-album-files-input"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={uploadingAlbum || !formCanAddMore}
                onChange={handleAlbumFilesSelectedForForm}
                className="sr-only"
              />
            </label>
          </div>
          <div className="h-[2px] w-full bg-[#141312]/5">
            <div
              className="album-progress-fill h-full w-full bg-[#8C683D]"
              style={{
                transform: `scaleX(${Math.min(1, formTotalPhotos / MAX_ALBUM_PHOTOS_PER_SESSION)})`,
              }}
            />
          </div>

          {albumImages.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {albumImages.map((src, idx) => (
                <div
                  key={`${src.slice(0, 32)}-${idx}`}
                  className="group relative h-16 overflow-hidden border border-[#141312]/12 bg-[#F4F2ED]"
                >
                  <EditorialImage
                    src={src}
                    alt={`Foto album ${idx + 1}`}
                    className="h-full"
                    aspectClassName="aspect-square"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveFormAlbumPhoto(idx)}
                    aria-label={`Hapus foto album ${idx + 1}`}
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center bg-black/80 text-[#FFFFFF] rounded-[2px] hover:bg-[#991B1B] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="gallery-photo-url-input" className="block text-xs font-medium">
            Atau Tautan Foto Sampul HTTPS (Opsional)
          </label>
          <input
            id="gallery-photo-url-input"
            type="text"
            value={imageSrc}
            onChange={(e) => setImageSrc(e.target.value)}
            placeholder="Terisi otomatis saat memilih dari galeri"
            className="mt-1.5 w-full border border-[#141312]/15 bg-[#F8F7F4] px-3 py-2 text-xs rounded-[2px]"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="gallery-photo-category" className="block text-xs font-medium">
              Kategori Layanan *
            </label>
            <select
              id="gallery-photo-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 w-full border border-[#141312]/15 bg-[#F8F7F4] px-3 py-2 text-sm rounded-[2px]"
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gallery-photo-eyebrow" className="block text-xs font-medium">
              Label Singkat (Eyebrow)
            </label>
            <input
              id="gallery-photo-eyebrow"
              type="text"
              value={eyebrow}
              onChange={(e) => setEyebrow(e.target.value)}
              placeholder="Contoh: NV.GRADS"
              className="mt-1.5 w-full border border-[#141312]/15 bg-[#F8F7F4] px-3 py-2 text-sm rounded-[2px]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="gallery-photo-title-input" className="block text-xs font-medium">
            Judul Portofolio *
          </label>
          <input
            id="gallery-photo-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Sesi Wisuda Personal Batusangkar"
            className="mt-1.5 w-full border border-[#141312]/15 bg-[#F8F7F4] px-3 py-2 text-sm rounded-[2px]"
          />
        </div>

        <div>
          <label htmlFor="gallery-photo-caption-input" className="block text-xs font-medium">
            Keterangan Singkat
          </label>
          <textarea
            id="gallery-photo-caption-input"
            rows={2}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Deskripsi singkat suasana atau konsep pemotretan."
            className="mt-1.5 w-full border border-[#141312]/15 bg-[#F8F7F4] px-3 py-2 text-sm rounded-[2px]"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 sm:items-center">
          <div>
            <label htmlFor="gallery-photo-order" className="block text-xs font-medium">
              Urutan Tampil
            </label>
            <input
              id="gallery-photo-order"
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="tabular-nums-mono mt-1.5 w-full border border-[#141312]/15 bg-[#F8F7F4] px-3 py-2 text-sm rounded-[2px]"
            />
          </div>
          <label className="mt-4 flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#8C683D]"
            />
            <span>Tampilkan di Portofolio Client</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={savingPhoto || uploadingFile || uploadingAlbum}
          className="inline-flex w-full items-center justify-center gap-2 bg-[#141312] px-5 py-3 text-sm font-medium text-[#FFFFFF] rounded-[2px] hover:bg-[#8C683D] disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>
            {savingPhoto
              ? 'Menyimpan...'
              : editingId
              ? 'Perbarui Portofolio & Album'
              : 'Simpan Portofolio & Album ke Web'}
          </span>
        </button>
      </form>

      <div className="lg:col-span-7 border border-[#141312]/12 bg-[#FFFFFF]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#141312]/10 px-5 py-4">
          <div>
            <p className="text-xs font-medium text-[#141312]">
              Portofolio &amp; Album Terpasang ({photos.length})
            </p>
            <p className="mt-0.5 text-[11px] text-[#5F5B54]">
              Foto lama tetap aman tersimpan. Penambahan foto baru dibatasi maksimal{' '}
              <span className="tabular-nums-mono font-medium text-[#141312]">
                {RECOMMENDED_MIN_ALBUM_PHOTOS}–{MAX_ALBUM_PHOTOS_PER_SESSION} foto
              </span>{' '}
              per sesi layanan (1 sampul + maksimal 14 tambahan).
            </p>
          </div>
          <select
            aria-label="Filter kategori foto galeri admin"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="border border-[#141312]/15 bg-[#F8F7F4] px-3 py-1.5 text-xs rounded-[2px]"
          >
            <option value="Semua">Semua Kategori</option>
            {Array.from(new Set([...SERVICE_CATEGORIES, ...photos.map((p) => p.category)])).map(
              (cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              )
            )}
          </select>
        </div>

        {visiblePhotos.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5F5B54]">
            Belum ada foto tersimpan pada kategori ini. Tambahkan foto melalui formulir di samping.
          </div>
        ) : (
          <div className="divide-y divide-[#141312]/10">
            {visiblePhotos.map((item) => {
              const itemAlbum = item.album_images ?? [];
              const itemTotal = 1 + itemAlbum.length;
              const itemQuota = getAlbumQuotaSummary(itemTotal);
              const itemCanAdd = clampNewExtraAlbumFiles(itemAlbum.length, 1, true).remainingSlots > 0;
              return (
                <div key={item.id} className="p-5 space-y-3">
                  <div className="grid gap-4 sm:grid-cols-12 sm:items-center">
                    <div className="sm:col-span-3 h-28 overflow-hidden border border-[#141312]/12 bg-[#F4F2ED]">
                      <EditorialImage src={item.image_src} alt={item.title} className="h-full" />
                    </div>

                    <div className="sm:col-span-6">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5F5B54]">
                        <span className="tabular-nums-mono">#{item.sort_order ?? 0}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#8C683D] font-medium">{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={item.is_active !== false ? 'text-[#141312]' : 'text-rose-800'}
                        >
                          {item.is_active !== false ? 'Aktif' : 'Disembunyikan'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums-mono font-medium text-[#141312]">
                          {itemTotal} / {MAX_ALBUM_PHOTOS_PER_SESSION} foto
                        </span>
                      </div>
                      <h3 className="mt-1 font-editorial text-xl text-[#141312]">{item.title}</h3>
                      {item.caption && (
                        <p className="mt-1 text-xs leading-relaxed text-[#5F5B54]">
                          {item.caption}
                        </p>
                      )}
                      <p
                        className={`mt-1.5 text-[11px] ${
                          itemQuota.tone === 'ideal'
                            ? 'text-emerald-800'
                            : itemQuota.tone === 'full' || itemQuota.tone === 'over'
                            ? 'text-[#8C683D]'
                            : 'text-[#5F5B54]'
                        }`}
                      >
                        {itemQuota.statusLabel}
                      </p>
                    </div>

                    <div className="sm:col-span-3 flex flex-wrap sm:flex-col items-stretch gap-2">
                      <label
                        className={`inline-flex items-center justify-center gap-1.5 border px-3 py-1.5 text-xs font-medium rounded-[2px] ${
                          itemCanAdd && addingAlbumId !== item.id
                            ? 'border-[#8C683D] bg-[#F8F7F4] text-[#8C683D] hover:bg-[#F4F2ED] cursor-pointer'
                            : 'border-[#141312]/15 bg-[#F4F2ED]/60 text-[#5F5B54]/60 cursor-not-allowed'
                        }`}
                      >
                        <Images className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {addingAlbumId === item.id
                            ? 'Menambah...'
                            : itemCanAdd
                            ? `+ Foto Album (${itemQuota.remainingSlots})`
                            : 'Penuh (15)'}
                        </span>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          disabled={addingAlbumId === item.id || !itemCanAdd}
                          onChange={(e) => handleAppendAlbumPhotosToItem(item, e)}
                          className="sr-only"
                        />
                      </label>
                      <label className="inline-flex items-center justify-center gap-1.5 border border-[#141312]/18 bg-[#F8F7F4] px-3 py-1.5 text-xs font-medium text-[#141312] rounded-[2px] hover:bg-[#F4F2ED] cursor-pointer">
                        <RefreshCw className="h-3 w-3 text-[#8C683D]" aria-hidden="true" />
                        <span>{replacingId === item.id ? 'Mengunggah...' : 'Ganti Sampul'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          disabled={replacingId === item.id}
                          onChange={(e) => handleReplaceExistingPhoto(item, e)}
                          className="sr-only"
                        />
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditItem(item)}
                          className="flex-1 border border-[#141312]/15 px-3 py-1.5 text-xs font-medium hover:bg-[#F4F2ED] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          aria-label={`Hapus foto ${item.title}`}
                          className="flex h-8 w-8 items-center justify-center border border-rose-300 text-rose-800 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {itemAlbum.length > 0 && (
                    <div className="border-t border-[#141312]/10 pt-3">
                      <p className="mb-2 text-[11px] font-medium text-[#5F5B54]">
                        Foto Tambahan Album ({itemAlbum.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {itemAlbum.map((albSrc, idx) => (
                          <div
                            key={`${item.id}-alb-${idx}`}
                            className="relative h-14 w-14 overflow-hidden border border-[#141312]/12 bg-[#F4F2ED]"
                          >
                            <EditorialImage
                              src={albSrc}
                              alt={`${item.title} album ${idx + 1}`}
                              className="h-full"
                              aspectClassName="aspect-square"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveExistingAlbumPhoto(item, idx)}
                              aria-label={`Hapus foto album ${idx + 1} dari ${item.title}`}
                              className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center bg-black/80 text-[#FFFFFF] hover:bg-[#991B1B] cursor-pointer"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
