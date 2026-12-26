import React, { useState, useMemo } from 'react';
import { Building2, ChevronLeft, ChevronRight, Layers, Pencil, Search, Sparkles, Trash2 } from 'lucide-react';
import { Card } from '../ui/Card';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../ui/Select';
import { cn, formatCurrency } from '../../lib/utils';
import { getRoomStatusTheme } from '../../lib/roomStatusTheme';
import type { BackendBuilding, BackendFloor, BackendRoom, LiveRoomStatus } from '../../types/hotel';

interface RoomDirectoryTableProps {
  backendRooms: BackendRoom[];
  buildings: BackendBuilding[];
  backendFloors: BackendFloor[];
  onUpdateStatus: (id: number, status: LiveRoomStatus) => Promise<unknown>;
  onEditRoom: (rm: BackendRoom) => void;
  onDeleteRoom: (id: number, roomNumber: string) => void;
}

const DIRECTORY_PAGE_SIZE = 10;

export const RoomDirectoryTable: React.FC<RoomDirectoryTableProps> = ({
  backendRooms,
  buildings,
  backendFloors,
  onUpdateStatus,
  onEditRoom,
  onDeleteRoom,
}) => {
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryBuildingFilter, setDirectoryBuildingFilter] = useState<'ALL' | number>('ALL');
  const [directoryFloorFilter, setDirectoryFloorFilter] = useState('ALL');
  const [directoryStatusFilter, setDirectoryStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const filterKey = `${directorySearch}|${directoryBuildingFilter}|${directoryFloorFilter}|${directoryStatusFilter}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const filteredDirectoryRooms = useMemo(() => {
    const q = directorySearch.toLowerCase().trim();
    return backendRooms.filter(rm => {
      const matchesSearch =
        !q ||
        (rm.roomNumber || '').toLowerCase().includes(q) ||
        (rm.categoryName || '').toLowerCase().includes(q) ||
        Boolean(rm.customName && rm.customName.toLowerCase().includes(q)) ||
        (rm.floorName || '').toLowerCase().includes(q);

      const matchesBuilding =
        directoryBuildingFilter === 'ALL' || rm.buildingId === directoryBuildingFilter;

      const matchesFloor =
        directoryFloorFilter === 'ALL' || String(rm.floorId) === String(directoryFloorFilter);

      const matchesStatus =
        directoryStatusFilter === 'ALL' || rm.status === directoryStatusFilter;

      return matchesSearch && matchesBuilding && matchesFloor && matchesStatus;
    });
  }, [backendRooms, directorySearch, directoryBuildingFilter, directoryFloorFilter, directoryStatusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredDirectoryRooms.length / DIRECTORY_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedDirectoryRooms = useMemo(() => {
    const start = (safePage - 1) * DIRECTORY_PAGE_SIZE;
    return filteredDirectoryRooms.slice(start, start + DIRECTORY_PAGE_SIZE);
  }, [filteredDirectoryRooms, safePage]);

  const pageNumbers = useMemo(() => {
    const list: Array<number | 'ellipsis'> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) list.push(i);
      return list;
    }
    list.push(1);
    if (safePage > 3) list.push('ellipsis');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) list.push(i);
    if (safePage < totalPages - 2) list.push('ellipsis');
    list.push(totalPages);
    return list;
  }, [safePage, totalPages]);

  const startIdx = filteredDirectoryRooms.length === 0 ? 0 : (safePage - 1) * DIRECTORY_PAGE_SIZE + 1;
  const endIdx = Math.min(filteredDirectoryRooms.length, safePage * DIRECTORY_PAGE_SIZE);

  return (
    <div className="mt-3 space-y-3">
      {/* Inline Filter Row */}
      <div className="py-1">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap flex-1">
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={directorySearch}
                onChange={e => setDirectorySearch(e.target.value)}
                placeholder="Search Room, Category..."
                className="h-8 pl-8 text-xs rounded-xl bg-[var(--background)]"
              />
            </div>

            {/* Building Filter */}
            <div className="w-44">
              <Select
                value={String(directoryBuildingFilter)}
                onValueChange={val => setDirectoryBuildingFilter(val === 'ALL' ? 'ALL' : Number(val))}
              >
                <SelectTrigger className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]">
                  <Building2 className="w-3.5 h-3.5 mr-1 text-[var(--primary)] shrink-0" />
                  <SelectValue placeholder="All Buildings" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Buildings ({buildings.length})</SelectItem>
                  {buildings.map(b => (
                    <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Floor Filter */}
            <div className="w-40">
              <Select
                value={directoryFloorFilter}
                onValueChange={val => setDirectoryFloorFilter(val)}
              >
                <SelectTrigger className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]">
                  <Layers className="w-3.5 h-3.5 mr-1 text-[var(--primary)] shrink-0" />
                  <SelectValue placeholder="All Floors" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Floors ({backendFloors.length})</SelectItem>
                  {backendFloors.map(f => (
                    <SelectItem key={f.id} value={String(f.id)}>L{f.floorNumber} — {f.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter beside All Floors */}
            <div className="w-44">
              <Select
                value={directoryStatusFilter}
                onValueChange={val => setDirectoryStatusFilter(val)}
              >
                <SelectTrigger className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses ({backendRooms.length})</SelectItem>
                  <SelectItem value="AVAILABLE">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0 bg-emerald-500" />
                      <span>Available ({backendRooms.filter(r => r.status === 'AVAILABLE').length})</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="OCCUPIED">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0 bg-sky-500" />
                      <span>Occupied ({backendRooms.filter(r => r.status === 'OCCUPIED').length})</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="CLEANING">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0 bg-amber-500" />
                      <span>Cleaning ({backendRooms.filter(r => r.status === 'CLEANING').length})</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="MAINTENANCE">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0 bg-rose-500" />
                      <span>Maintenance ({backendRooms.filter(r => r.status === 'MAINTENANCE').length})</span>
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] whitespace-nowrap">
            Showing <strong className="text-[var(--foreground)]">{filteredDirectoryRooms.length}</strong> of {backendRooms.length}
          </span>
        </div>
      </div>

      {/* TABLE CONTAINER */}
      <Card className="rounded-2xl border-[var(--border)] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--muted)]/50 text-[10px] font-bold text-[var(--muted-foreground)] uppercase tracking-wider border-b border-[var(--border)]">
              <tr>
                <th className="py-3 px-4">Room #</th>
                <th className="py-3 px-4">Building &amp; Floor</th>
                <th className="py-3 px-4">Category / Custom Title</th>
                <th className="py-3 px-4">Nightly Rate</th>
                <th className="py-3 px-4">Amenities</th>
                <th className="py-3 px-4">Live Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredDirectoryRooms.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                    No rooms match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedDirectoryRooms.map(rm => {
                  const statusKey =
                    rm.status === 'OCCUPIED' ||
                    rm.status === 'CLEANING' ||
                    rm.status === 'MAINTENANCE'
                      ? rm.status
                      : 'AVAILABLE';
                  const statusBadge = getRoomStatusTheme(statusKey).badge;

                  return (
                    <tr key={rm.id} className="hover:bg-[var(--muted)]/30 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-xs text-[var(--foreground)]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>#{rm.roomNumber}</span>
                          {rm.isSharedRoom && (
                            <span className="px-1.5 py-0.5 rounded-md text-[9px] font-sans font-bold bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30">
                              Shared · {rm.bedCapacity || 1} beds
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-semibold text-[var(--foreground)]">{rm.buildingName || 'Main Tower'}</span>
                        <span className="text-[11px] text-[var(--muted-foreground)] block">
                          Floor {rm.floorNumber ?? '—'} ({rm.floorName})
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {rm.customName ? (
                          <div>
                            <span className="font-bold text-[var(--primary)] flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-[var(--primary)]" /> {rm.customName}
                            </span>
                            <span className="text-[10px] text-[var(--muted-foreground)]">Free-Hand Custom</span>
                          </div>
                        ) : (
                          <div>
                            <span className="font-bold text-[var(--foreground)]">{rm.categoryName}</span>
                            <span className="text-[10px] text-[var(--muted-foreground)] block">Preset Tier</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono font-bold text-[var(--primary)]">
                        {formatCurrency(rm.basePrice)}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {rm.amenities && rm.amenities.length > 0 ? (
                            rm.amenities.slice(0, 3).map(a => (
                              <span key={a} className="px-1.5 py-0.5 rounded bg-[var(--muted)] text-[9px] text-[var(--muted-foreground)]">
                                {a}
                              </span>
                            ))
                          ) : (
                            <span className="text-[10px] text-[var(--muted-foreground)] italic">—</span>
                          )}
                          {rm.amenities && rm.amenities.length > 3 && (
                            <span className="text-[9px] text-[var(--muted-foreground)]">+{rm.amenities.length - 3}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <Select
                          value={rm.status}
                          onValueChange={val => onUpdateStatus(rm.id, val as LiveRoomStatus)}
                        >
                          <SelectTrigger
                            className={cn(
                              'h-7 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider border cursor-pointer w-auto min-w-[110px]',
                              statusBadge
                            )}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="AVAILABLE">AVAILABLE</SelectItem>
                            <SelectItem value="OCCUPIED">OCCUPIED</SelectItem>
                            <SelectItem value="CLEANING">CLEANING</SelectItem>
                            <SelectItem value="MAINTENANCE">MAINTENANCE</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="py-3 px-4 text-xs text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Edit room ${rm.roomNumber}`}
                            title={`Edit room ${rm.roomNumber}`}
                            onClick={() => onEditRoom(rm)}
                            className="h-7 text-xs font-bold rounded-lg px-2 text-[var(--muted-foreground)] hover:text-[var(--primary)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete room ${rm.roomNumber}`}
                            title={`Delete room ${rm.roomNumber}`}
                            onClick={() => onDeleteRoom(rm.id, rm.roomNumber)}
                            className="h-7 text-xs font-bold rounded-lg px-2 text-[var(--destructive)] hover:text-[var(--destructive)] hover:bg-[var(--destructive)]/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar (10 rooms per page) */}
        {filteredDirectoryRooms.length > DIRECTORY_PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-[var(--border)] bg-[var(--muted)]/20">
            <span className="text-xs text-[var(--muted-foreground)] font-medium">
              Showing <strong className="text-[var(--foreground)]">{startIdx}–{endIdx}</strong> of{' '}
              <strong className="text-[var(--foreground)]">{filteredDirectoryRooms.length}</strong> rooms
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="h-7 px-2 text-xs font-semibold rounded-lg gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </Button>
              {pageNumbers.map((num, idx) =>
                num === 'ellipsis' ? (
                  <span key={`e-${idx}`} className="px-1.5 text-xs text-[var(--muted-foreground)]">
                    …
                  </span>
                ) : (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={cn(
                      'h-7 min-w-[28px] px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer',
                      safePage === num
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-2xs'
                        : 'bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    )}
                  >
                    {num}
                  </button>
                )
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="h-7 px-2 text-xs font-semibold rounded-lg gap-1 cursor-pointer"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
