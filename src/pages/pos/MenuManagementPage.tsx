import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  Plus,
  X,
  Upload,
  Pencil,
  Trash2,
  Loader2,
  FolderPlus,
  Image as ImageIcon,
  AlertCircle,
  LayoutGrid,
  List,
  Clock,
} from 'lucide-react';
import { usePos } from '../../hooks/usePos';
import { DietaryDot } from './PosTerminalPage';
import type { PosMenuItem, DietaryType, KitchenStation } from '../../types/pos';

export const MenuManagementPage: React.FC = () => {
  const {
    categories,
    menuItems,
    isMenuLoading,
    upsertMenuItem,
    deleteMenuItem,
    upsertMenuCategory,
    deleteMenuCategory,
    toggleItemAvailability,
    uploadMenuImage,
  } = usePos({
    inHouse: false,
    menu: true,
    floorPlan: false,
    orders: false,
    kots: false,
    realtime: false,
  });

  const [activeCategoryId, setActiveCategoryId] = useState<number | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [isDishModalOpen, setIsDishModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PosMenuItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Category Form State
  const [catName, setCatName] = useState('');

  // Dish Form State
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('290');
  const [newTaxRate, setNewTaxRate] = useState('5');
  const [newCategory, setNewCategory] = useState<number>(0);
  const [newItemType, setNewItemType] = useState<DietaryType>('VEG');
  const [newStation, setNewStation] = useState<KitchenStation>('KITCHEN');
  const [newPrepTime, setNewPrepTime] = useState('15');
  const [newImageUrl, setNewImageUrl] = useState<string>('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredItems = useMemo(() => {
    return menuItems.filter(item => {
      if (activeCategoryId !== 'ALL' && item.categoryId !== activeCategoryId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
      }
      return true;
    });
  }, [menuItems, activeCategoryId, searchQuery]);

  const openAddModal = () => {
    setActionError(null);
    setEditingItem(null);
    setNewName('');
    setNewDesc('');
    setNewPrice('290');
    setNewTaxRate('5');
    setNewCategory(
      activeCategoryId !== 'ALL' ? activeCategoryId : (categories[0]?.id ?? 0)
    );
    setNewItemType('VEG');
    setNewStation('KITCHEN');
    setNewPrepTime('15');
    setNewImageUrl('');
    setIsDishModalOpen(true);
  };

  const openEditModal = (item: PosMenuItem) => {
    setActionError(null);
    setEditingItem(item);
    setNewName(item.name);
    setNewDesc(item.description);
    setNewPrice(String(item.price));
    setNewTaxRate(String(item.taxRate));
    setNewCategory(item.categoryId);
    setNewItemType(item.itemType);
    setNewStation(item.station);
    setNewPrepTime(String(item.prepTimeMinutes));
    setNewImageUrl(item.imageUrl ?? '');
    setIsDishModalOpen(true);
  };

  const uploadFile = async (file: File) => {
    setActionError(null);
    setIsUploadingImage(true);
    try {
      const url = await uploadMenuImage(file);
      setNewImageUrl(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to upload image');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleModalPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItem = items.find(it => it.type.startsWith('image/'));
    if (imageItem) {
      const file = imageItem.getAsFile();
      if (file) {
        e.preventDefault();
        void uploadFile(file);
      }
      return;
    }
    const pastedFile = Array.from(e.clipboardData?.files || []).find(f =>
      f.type.startsWith('image/')
    );
    if (pastedFile) {
      e.preventDefault();
      void uploadFile(pastedFile);
    }
  };

  const handlePhotoDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedFile = Array.from(e.dataTransfer?.files || []).find(f =>
      f.type.startsWith('image/')
    );
    if (droppedFile) {
      void uploadFile(droppedFile);
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCategory) {
      setActionError('Dish name and category are required.');
      return;
    }
    setActionError(null);
    setIsSaving(true);
    try {
      await upsertMenuItem({
        id: editingItem?.id,
        categoryId: newCategory,
        name: newName.trim(),
        description: newDesc.trim() || 'Chef freshly prepared recipe.',
        price: parseFloat(newPrice) || 0,
        taxRate: parseFloat(newTaxRate) || 0,
        itemType: newItemType,
        station: newStation,
        prepTimeMinutes: parseInt(newPrepTime, 10) || 15,
        isAvailable: editingItem ? editingItem.isAvailable : true,
        imageUrl: newImageUrl.trim() || null,
        displayOrder: editingItem?.displayOrder,
      });
      setIsDishModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save dish');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setActionError(null);
    setIsSaving(true);
    try {
      await upsertMenuCategory({ name: catName.trim() });
      setCatName('');
      setIsCategoryModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create category');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteDish = async (item: PosMenuItem) => {
    setActionError(null);
    try {
      await deleteMenuItem(item.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete dish');
    }
  };

  const handleDeleteCategory = async (catId: number) => {
    setActionError(null);
    try {
      await deleteMenuCategory(catId);
      if (activeCategoryId === catId) setActiveCategoryId('ALL');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete category');
    }
  };

  return (
    <div className="space-y-6 text-left pb-12">
      {/* ─── PAGE HEADER ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
              Menu &amp; Pricing
            </h1>
          </div>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Outlet-scoped menu engineering, dish photos, GST rates &amp; live 86 (Out of Stock) toggles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setIsCategoryModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>Add Category</span>
          </button>

          <button
            type="button"
            disabled={categories.length === 0}
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white shadow-md hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Dish</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* ─── FILTERS STRIP ───────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveCategoryId('ALL')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeCategoryId === 'ALL'
                ? 'bg-[var(--primary)] text-white shadow-xs'
                : 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            All Categories ({menuItems.length})
          </button>
          {categories.map(cat => (
            <div key={cat.id} className="inline-flex items-center group">
              <button
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeCategoryId === cat.id
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                <span>{cat.name}</span>
                {activeCategoryId === cat.id && (
                  <span
                    role="button"
                    tabIndex={0}
                    title="Delete category"
                    onClick={e => {
                      e.stopPropagation();
                      void handleDeleteCategory(cat.id);
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.stopPropagation();
                        void handleDeleteCategory(cat.id);
                      }
                    }}
                    className="ml-0.5 opacity-80 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </span>
                )}
              </button>
            </div>
          ))}
        </div>

        {/* Search + View Toggle */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--muted)] border border-[var(--border)] text-xs sm:w-64">
            <Search className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search dish by name..."
              className="w-full bg-transparent text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none"
            />
          </div>

          <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--muted)] border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Grid View"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title="Table View"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ─── DISHES GRID OR TABLE ────────────────────────────────────────────── */}
      {viewMode === 'grid' ? (
        isMenuLoading ? (
          <div className="py-16 text-center text-xs text-[var(--muted-foreground)] bg-[var(--card)] border border-[var(--border)] rounded-2xl">
            <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[var(--primary)]" />
            Loading outlet menu...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--muted-foreground)] bg-[var(--card)] border border-[var(--border)] rounded-2xl">
            No dishes found for this outlet. Click <strong>Add Category</strong> &amp; <strong>Add New Dish</strong> to get started.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredItems.map(item => (
              <div
                key={item.id}
                className={`group rounded-lg border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col ${
                  !item.isAvailable ? 'opacity-75' : ''
                }`}
              >
                {/* Background Image + Dark Gradient Overlay with Dish Name */}
                <div className="relative h-44 w-full bg-[var(--muted)] overflow-hidden">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[var(--muted)] to-[var(--card)] text-[var(--muted-foreground)]">
                      <ImageIcon className="w-10 h-10 opacity-30" />
                    </div>
                  )}

                  {/* Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                  {/* Top Badges: Stock + Price */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/60 backdrop-blur-xs text-white border border-white/15">
                      {item.categoryName || 'General'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-black/70 backdrop-blur-xs text-white border border-white/15 tabular-nums">
                      ₹{item.price.toFixed(0)}
                    </span>
                  </div>

                  {/* Bottom Overlay: Dietary Dot + Dish Name */}
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center gap-2">
                    <div className="bg-white/95 rounded-sm p-0.5 shrink-0">
                      <DietaryDot type={item.itemType} />
                    </div>
                    <h3 className="text-sm font-bold text-white leading-tight line-clamp-2 drop-shadow-sm">
                      {item.name}
                    </h3>
                  </div>
                </div>

                {/* Below Image: Important Metadata & Actions */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                  <div className="space-y-2">
                    <p className="text-[11px] text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                      {item.description || 'Chef freshly prepared recipe.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                      <span className="px-2 py-0.5 rounded-md bg-[var(--muted)] border border-[var(--border)] text-[var(--muted-foreground)]">
                        {item.station}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--muted)] border border-[var(--border)] text-[var(--muted-foreground)] tabular-nums">
                        GST {item.taxRate}%
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--muted)] border border-[var(--border)] text-[var(--muted-foreground)] inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-2.5 h-2.5" />
                        {item.prepTimeMinutes}m
                      </span>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border)]/60 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleItemAvailability(item.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                        item.isAvailable
                          ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/25'
                          : 'bg-rose-500/15 text-rose-600 border-rose-500/30 hover:bg-rose-500/25'
                      }`}
                    >
                      {item.isAvailable ? 'In Stock' : '86 Out of Stock'}
                    </button>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        title="Edit dish"
                        className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteDish(item)}
                        title="Delete dish"
                        className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--muted)]/50 border-b border-[var(--border)] text-[var(--muted-foreground)] font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Item Details</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Tax (GST)</th>
                <th className="py-3 px-4">Station</th>
                <th className="py-3 px-4">Prep Time</th>
                <th className="py-3 px-4 text-center">86 / In Stock</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {isMenuLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--muted-foreground)]">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[var(--primary)]" />
                    Loading outlet menu...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--muted-foreground)]">
                    No dishes found for this outlet. Click <strong>Add Category</strong> &amp; <strong>Add New Dish</strong> to get started.
                  </td>
                </tr>
              ) : (
                filteredItems.map(item => (
                  <tr key={item.id} className="hover:bg-[var(--muted)]/30 transition-colors">
                    {/* Name, Image & Type */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-10 h-10 rounded-xl object-cover border border-[var(--border)] shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-[var(--muted)] border border-[var(--border)] flex items-center justify-center shrink-0 text-[var(--muted-foreground)]">
                            <ImageIcon className="w-4 h-4 opacity-50" />
                          </div>
                        )}
                        <div className="flex items-start gap-2">
                          <div className="mt-0.5">
                            <DietaryDot type={item.itemType} />
                          </div>
                          <div>
                            <p className="font-bold text-[var(--foreground)] text-xs leading-snug">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-[var(--muted-foreground)] line-clamp-1 max-w-sm mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3.5 px-4 font-semibold text-[var(--muted-foreground)]">
                      {item.categoryName || 'General'}
                    </td>

                    {/* Price */}
                    <td className="py-3.5 px-4 font-black text-[var(--foreground)] text-sm tabular-nums">
                      ₹{item.price.toFixed(2)}
                    </td>

                    {/* Tax */}
                    <td className="py-3.5 px-4 font-mono text-[var(--muted-foreground)] tabular-nums">
                      {item.taxRate}%
                    </td>

                    {/* Station */}
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--muted)] border border-[var(--border)] text-[var(--muted-foreground)]">
                        {item.station}
                      </span>
                    </td>

                    {/* Prep Time */}
                    <td className="py-3.5 px-4 font-semibold text-[var(--foreground)] tabular-nums">
                      {item.prepTimeMinutes} mins
                    </td>

                    {/* 86 Out of Stock Toggle */}
                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => void toggleItemAvailability(item.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                          item.isAvailable
                            ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/25'
                            : 'bg-rose-500/15 text-rose-600 border-rose-500/30 hover:bg-rose-500/25'
                        }`}
                      >
                        {item.isAvailable ? 'In Stock' : '86 Out of Stock'}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Edit dish"
                          className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDish(item)}
                          title="Delete dish"
                          className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* ─── ADD CATEGORY MODAL ──────────────────────────────────────────────── */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--muted)]/40">
              <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-[var(--primary)]" />
                Add Menu Category
              </h3>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCategory} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[var(--foreground)] mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Starters, Tandoor, Cocktails"
                  value={catName}
                  onChange={e => setCatName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--foreground)] outline-none"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-[var(--primary)] text-white shadow-md hover:opacity-90 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── ADD / EDIT DISH MODAL ───────────────────────────────────────────── */}
      {isDishModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            onPaste={handleModalPaste}
            className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="p-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--muted)]/40">
              <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[var(--primary)]" />
                {editingItem ? 'Edit Menu Dish' : 'Add New Menu Dish'}
              </h3>
              <button
                type="button"
                onClick={() => setIsDishModalOpen(false)}
                className="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDish} className="p-5 space-y-4 text-xs overflow-y-auto">
              {/* Dish Image Upload */}
              <div
                onDragOver={e => e.preventDefault()}
                onDrop={handlePhotoDrop}
              >
                <label className="block font-semibold text-[var(--foreground)] mb-1.5">
                  Dish Photo
                </label>
                <div className="flex items-center gap-3">
                  {newImageUrl ? (
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-[var(--border)] shrink-0">
                      <img src={newImageUrl} alt="Dish preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setNewImageUrl('')}
                        className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/70 text-white hover:bg-rose-600"
                        title="Remove image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-[var(--muted)] border border-dashed border-[var(--border)] flex items-center justify-center shrink-0 text-[var(--muted-foreground)]">
                      <ImageIcon className="w-5 h-5 opacity-50" />
                    </div>
                  )}

                  <div className="flex-1 space-y-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={e => void handleImageFileChange(e)}
                      className="hidden"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isUploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-xs font-semibold text-[var(--foreground)] cursor-pointer disabled:opacity-50"
                      >
                        {isUploadingImage ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--primary)]" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 text-[var(--primary)]" />
                        )}
                        <span>
                          {isUploadingImage
                            ? 'Uploading...'
                            : newImageUrl
                              ? 'Change Image'
                              : 'Upload Image'}
                        </span>
                      </button>
                      {newImageUrl && (
                        <button
                          type="button"
                          onClick={() => setNewImageUrl('')}
                          className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      {newImageUrl
                        ? 'Photo ready · Press Ctrl+V anytime to replace'
                        : 'JPG, PNG or WebP · Click Upload, drag & drop, or Ctrl+V paste image'}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--foreground)] mb-1">Dish Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tandoori Soya Chaap"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--foreground)] outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--foreground)] mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Ingredients, marinade, preparation style..."
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--foreground)] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--foreground)] mb-1">Category *</label>
                  <select
                    value={newCategory}
                    onChange={e => setNewCategory(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold text-[var(--foreground)] shadow-xs outline-none focus:border-[var(--primary)] cursor-pointer"
                  >
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--foreground)] mb-1">Price (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={newPrice}
                    onChange={e => setNewPrice(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold text-[var(--foreground)] shadow-xs outline-none focus:border-[var(--primary)]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[var(--foreground)] mb-1">GST %</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={newTaxRate}
                    onChange={e => setNewTaxRate(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold text-[var(--foreground)] shadow-xs outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-[var(--foreground)] mb-1">Type</label>
                  <select
                    value={newItemType}
                    onChange={e => setNewItemType(e.target.value as DietaryType)}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold text-[var(--foreground)] shadow-xs outline-none focus:border-[var(--primary)] cursor-pointer"
                  >
                    <option value="VEG">Veg</option>
                    <option value="NON_VEG">Non-Veg</option>
                    <option value="EGG">Egg</option>
                    <option value="BEVERAGE">Beverage</option>
                    <option value="ALCOHOL">Alcohol</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--foreground)] mb-1">Station</label>
                  <select
                    value={newStation}
                    onChange={e => setNewStation(e.target.value as KitchenStation)}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold text-[var(--foreground)] shadow-xs outline-none focus:border-[var(--primary)] cursor-pointer"
                  >
                    <option value="KITCHEN">Kitchen</option>
                    <option value="BAR">Bar</option>
                    <option value="PANTRY">Pantry</option>
                    <option value="BAKERY">Bakery</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--foreground)] mb-1">Prep (min)</label>
                  <input
                    type="number"
                    min="1"
                    value={newPrepTime}
                    onChange={e => setNewPrepTime(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold text-[var(--foreground)] shadow-xs outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsDishModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploadingImage}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-[var(--primary)] text-white shadow-md hover:opacity-90 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : editingItem ? 'Update Dish' : 'Save Dish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
