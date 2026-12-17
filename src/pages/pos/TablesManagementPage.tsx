import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Receipt,
  CheckCircle2,
  Plus,
  UtensilsCrossed,
  FolderPlus,
  Pencil,
  Trash2,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { usePos } from '../../hooks/usePos';
import type { PosFloor, PosTable } from '../../types/pos';

export const TablesManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    floors,
    tables,
    isFloorPlanLoading,
    upsertFloor,
    deleteFloor,
    upsertTable,
    deleteTable,
    updateTableStatus,
    setSelectedTableNumber,
    setOrderChannel,
  } = usePos({
    inHouse: false,
    menu: false,
    floorPlan: true,
    orders: false,
    kots: false,
    realtime: true,
  });

  const [activeFloorId, setActiveFloorId] = useState<number | 'ALL'>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Floor Modal State
  const [isFloorModalOpen, setIsFloorModalOpen] = useState(false);
  const [editingFloor, setEditingFloor] = useState<PosFloor | null>(null);
  const [floorName, setFloorName] = useState('');
  const [floorDesc, setFloorDesc] = useState('');

  // Table Modal State
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<PosTable | null>(null);
  const [tableNumber, setTableNumber] = useState('');
  const [tableFloorId, setTableFloorId] = useState<number>(0);
  const [tableCapacity, setTableCapacity] = useState('4');

  const filteredTables = useMemo(() => {
    if (activeFloorId === 'ALL') return tables;
    return tables.filter(t => t.floorId === activeFloorId);
  }, [tables, activeFloorId]);

  // Statistics
  const totalTables = tables.length;
  const occupiedCount = tables.filter(t => t.status === 'OCCUPIED' || t.status === 'BILLING').length;
  const occupancyPct = totalTables > 0 ? Math.round((occupiedCount / totalTables) * 100) : 0;
  const totalActiveRevenue = tables.reduce((sum, t) => sum + (t.activeTotal || 0), 0);
  const totalSeatedGuests = tables.reduce((sum, t) => sum + (t.seatedGuests || 0), 0);

  const handleOpenPosForTable = (tblNum: string) => {
    setSelectedTableNumber(tblNum);
    setOrderChannel('DINE_IN');
    navigate('/pos');
  };

  const openAddFloorModal = () => {
    setActionError(null);
    setEditingFloor(null);
    setFloorName('');
    setFloorDesc('');
    setIsFloorModalOpen(true);
  };

  const openEditFloorModal = (fl: PosFloor) => {
    setActionError(null);
    setEditingFloor(fl);
    setFloorName(fl.name);
    setFloorDesc(fl.description || '');
    setIsFloorModalOpen(true);
  };

  const openAddTableModal = () => {
    setActionError(null);
    setEditingTable(null);
    setTableNumber('');
    setTableFloorId(
      activeFloorId !== 'ALL' ? activeFloorId : (floors[0]?.id ?? 0)
    );
    setTableCapacity('4');
    setIsTableModalOpen(true);
  };

  const openEditTableModal = (tbl: PosTable) => {
    setActionError(null);
    setEditingTable(tbl);
    setTableNumber(tbl.tableNumber);
    setTableFloorId(tbl.floorId ?? floors[0]?.id ?? 0);
    setTableCapacity(String(tbl.capacity));
    setIsTableModalOpen(true);
  };

  const handleSaveFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!floorName.trim()) return;
    setActionError(null);
    setIsSaving(true);
    try {
      await upsertFloor({
        id: editingFloor?.id,
        name: floorName.trim(),
        description: floorDesc.trim(),
        displayOrder: editingFloor?.displayOrder,
      });
      setIsFloorModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save floor');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteFloor = async (flId: number) => {
    setActionError(null);
    try {
      await deleteFloor(flId);
      if (activeFloorId === flId) setActiveFloorId('ALL');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete floor');
    }
  };

  const handleSaveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim() || !tableFloorId) {
      setActionError('Table number and floor are required.');
      return;
    }
    setActionError(null);
    setIsSaving(true);
    try {
      await upsertTable({
        id: editingTable?.id,
        floorId: tableFloorId,
        tableNumber: tableNumber.trim(),
        capacity: Math.max(1, parseInt(tableCapacity, 10) || 4),
        displayOrder: editingTable?.displayOrder,
      });
      setIsTableModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save table');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTable = async (tblId: number) => {
    setActionError(null);
    try {
      await deleteTable(tblId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete table');
    }
  };

  return (
    <div className="space-y-6 text-left pb-12">
      {/* ─── PAGE HEADER & STATS ──────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
              Tables &amp; Floor Plan
            </h1>
          </div>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Outlet-scoped dining sections, table capacity &amp; live occupancy status
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={openAddFloorModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>Add Floor</span>
          </button>

          <button
            type="button"
            disabled={floors.length === 0}
            onClick={openAddTableModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>Add Table</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/pos')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white shadow-md hover:opacity-90 transition-opacity cursor-pointer"
          >
            <UtensilsCrossed className="w-4 h-4" />
            <span>Open POS Terminal</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* ─── KPI STATS STRIP ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-1">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
            Total Capacity
          </span>
          <p className="text-xl font-black text-[var(--foreground)] tabular-nums">
            {totalTables} Tables
          </p>
          <p className="text-[10px] text-[var(--muted-foreground)]">
            Across {floors.length} {floors.length === 1 ? 'floor' : 'floors'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-1">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
            Occupancy Rate
          </span>
          <p className="text-xl font-black text-blue-600 dark:text-blue-400 tabular-nums">
            {occupancyPct}%
          </p>
          <p className="text-[10px] text-blue-500">{occupiedCount} tables currently seated</p>
        </div>

        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-1">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
            Active Seated Guests
          </span>
          <p className="text-xl font-black text-purple-600 dark:text-purple-400 tabular-nums">
            {totalSeatedGuests} Covers
          </p>
          <p className="text-[10px] text-purple-500">Dining in outlet restaurants</p>
        </div>

        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-1">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
            Active Table Revenue
          </span>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            ₹{totalActiveRevenue.toFixed(2)}
          </p>
          <p className="text-[10px] text-emerald-500">Unbilled running table charges</p>
        </div>
      </div>

      {/* ─── FLOOR / SECTION FILTER STRIP ────────────────────────────────────── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveFloorId('ALL')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeFloorId === 'ALL'
              ? 'bg-[var(--primary)] text-white shadow-xs'
              : 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
          }`}
        >
          All Floors ({tables.length})
        </button>

        {floors.map(fl => {
          const isSelected = activeFloorId === fl.id;
          return (
            <div key={fl.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setActiveFloorId(fl.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                <span>{fl.name}</span>
                {isSelected && (
                  <span className="inline-flex items-center gap-1 ml-1">
                    <span
                      role="button"
                      tabIndex={0}
                      title="Edit floor"
                      onClick={e => {
                        e.stopPropagation();
                        openEditFloorModal(fl);
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.stopPropagation();
                          openEditFloorModal(fl);
                        }
                      }}
                      className="opacity-85 hover:opacity-100"
                    >
                      <Pencil className="w-3 h-3" />
                    </span>
                    <span
                      role="button"
                      tabIndex={0}
                      title="Delete floor"
                      onClick={e => {
                        e.stopPropagation();
                        void handleDeleteFloor(fl.id);
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.stopPropagation();
                          void handleDeleteFloor(fl.id);
                        }
                      }}
                      className="opacity-85 hover:opacity-100"
                    >
                      <X className="w-3 h-3" />
                    </span>
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* ─── TABLES GRID ─────────────────────────────────────────────────────── */}
      {isFloorPlanLoading ? (
        <div className="py-16 text-center text-xs text-[var(--muted-foreground)] bg-[var(--card)] border border-[var(--border)] rounded-xl">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[var(--primary)]" />
          Loading outlet floor plan...
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="py-16 text-center text-xs text-[var(--muted-foreground)] bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-2">
          <p className="font-bold text-[var(--foreground)]">No tables configured for this outlet yet</p>
          <p>
            Click <strong>Add Floor</strong> (e.g. Main Dining, Rooftop) and then <strong>Add Table</strong> to set up your floor plan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredTables.map(tbl => {
            const isVacant = tbl.status === 'VACANT';
            const isOccupied = tbl.status === 'OCCUPIED';
            const isBilling = tbl.status === 'BILLING';
            const isCleaning = tbl.status === 'CLEANING';

            return (
              <div
                key={tbl.id}
                className={`p-4 rounded-lg border transition-all duration-150 flex flex-col justify-between space-y-4 shadow-xs select-none ${
                  isVacant
                    ? 'bg-emerald-500/5 border-emerald-500/30 hover:border-emerald-500/60'
                    : isOccupied
                    ? 'bg-blue-500/5 border-blue-500/40 hover:border-blue-500/70 shadow-sm'
                    : isBilling
                    ? 'bg-amber-500/10 border-amber-500/50 hover:border-amber-500'
                    : 'bg-purple-500/5 border-purple-500/30'
                }`}
              >
                <div>
                  {/* Top: Table Number, Status Pill & Edit/Delete */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-black text-[var(--foreground)] tracking-tight">
                      {tbl.tableNumber}
                    </span>
                    <div className="flex items-center gap-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          isVacant
                            ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                            : isOccupied
                            ? 'bg-blue-500/15 text-blue-600 border-blue-500/30'
                            : isBilling
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40'
                            : 'bg-purple-500/15 text-purple-600 border-purple-500/30'
                        }`}
                      >
                        {tbl.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditTableModal(tbl)}
                        title="Edit table"
                        className="p-1 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTable(tbl.id)}
                        title="Delete table"
                        className="p-1 rounded-md text-[var(--muted-foreground)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    {tbl.sectionName} &bull; {tbl.capacity} Seats
                  </p>

                  {/* Occupied Meta Details */}
                  {isOccupied && (
                    <div className="mt-3 p-2.5 rounded-lg bg-[var(--card)] border border-[var(--border)] text-xs space-y-1">
                      <div className="flex justify-between text-[var(--muted-foreground)]">
                        <span>Order Ref:</span>
                        <span className="font-bold text-[var(--foreground)]">
                          {tbl.currentOrderNumber || 'Active'}
                        </span>
                      </div>
                      <div className="flex justify-between text-[var(--muted-foreground)]">
                        <span>Seated Covers:</span>
                        <span className="font-semibold text-[var(--foreground)]">
                          {tbl.seatedGuests || 1} Guests
                        </span>
                      </div>
                      <div className="flex justify-between text-[var(--muted-foreground)]">
                        <span>Active Bill:</span>
                        <span className="font-black text-blue-600 dark:text-blue-400 tabular-nums">
                          ₹{(tbl.activeTotal ?? 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}

                  {isBilling && (
                    <div className="mt-3 p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200">
                      <p className="font-bold flex items-center gap-1.5 tabular-nums">
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Bill Requested &bull; ₹{(tbl.activeTotal ?? 0).toFixed(2)}</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2">
                  {isVacant && (
                    <button
                      type="button"
                      onClick={() => handleOpenPosForTable(tbl.tableNumber)}
                      className="w-full py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Seat &amp; Order</span>
                    </button>
                  )}

                  {isOccupied && (
                    <div className="w-full flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenPosForTable(tbl.tableNumber)}
                        className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-xs transition-all cursor-pointer"
                      >
                        + Add Dishes
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateTableStatus(tbl.id, 'BILLING')}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--muted)] hover:bg-[var(--muted)]/80 text-[var(--foreground)] transition-colors cursor-pointer"
                      >
                        Request Bill
                      </button>
                    </div>
                  )}

                  {isBilling && (
                    <button
                      type="button"
                      onClick={() => handleOpenPosForTable(tbl.tableNumber)}
                      className="w-full py-2 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>Settle &bull; ₹{(tbl.activeTotal ?? 0).toFixed(2)}</span>
                    </button>
                  )}

                  {isCleaning && (
                    <button
                      type="button"
                      onClick={() => void updateTableStatus(tbl.id, 'VACANT')}
                      className="w-full py-2 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Clean &amp; Vacant</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── ADD / EDIT FLOOR MODAL ──────────────────────────────────────────── */}
      {isFloorModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--muted)]/40">
              <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-[var(--primary)]" />
                {editingFloor ? 'Edit Floor / Section' : 'Add Floor / Section'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFloorModalOpen(false)}
                className="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveFloor} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[var(--foreground)] mb-1">
                  Floor / Section Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Main Dining, Rooftop Garden, Poolside Bar"
                  value={floorName}
                  onChange={e => setFloorName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--foreground)] outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--foreground)] mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ground floor AC dining hall"
                  value={floorDesc}
                  onChange={e => setFloorDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--foreground)] outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFloorModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-[var(--primary)] text-white shadow-md hover:opacity-90 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : editingFloor ? 'Update Floor' : 'Create Floor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── ADD / EDIT TABLE MODAL ──────────────────────────────────────────── */}
      {isTableModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--muted)]/40">
              <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[var(--primary)]" />
                {editingTable ? 'Edit Table' : 'Add New Table'}
              </h3>
              <button
                type="button"
                onClick={() => setIsTableModalOpen(false)}
                className="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTable} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[var(--foreground)] mb-1">
                  Floor / Section *
                </label>
                <select
                  value={tableFloorId}
                  onChange={e => setTableFloorId(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold text-[var(--foreground)] outline-none cursor-pointer"
                >
                  {floors.map(fl => (
                    <option key={fl.id} value={fl.id}>
                      {fl.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--foreground)] mb-1">
                    Table Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. T-01, R-02"
                    value={tableNumber}
                    onChange={e => setTableNumber(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs font-semibold text-[var(--foreground)] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[var(--foreground)] mb-1">
                    Seats (Capacity) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    required
                    value={tableCapacity}
                    onChange={e => setTableCapacity(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs font-semibold text-[var(--foreground)] outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTableModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-[var(--primary)] text-white shadow-md hover:opacity-90 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : editingTable ? 'Update Table' : 'Create Table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
