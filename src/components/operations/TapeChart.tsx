import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown } from 'lucide-react';
import { Button } from '../ui/Button';
import { TapeChartSkeleton } from '../skeletons';
import { cn } from '../../lib/utils';
import { getTodayIsoDate, parseLocalIsoDate } from '../../lib/bookingValidation';
import type { OperationsTapeChartPayload, ReservationRecord, OperationsBoardRoom } from '../../types/operations';

export type TapeViewMode = 'hourly' | 'daily' | 'weekly' | 'monthly';

interface TapeChartProps {
  tapeChart?: OperationsTapeChartPayload;
  viewMode?: TapeViewMode;
  fromDate: string;
  toDate: string;
  onDateChange: (dateStr: string) => void;
  onSelectSlot: (roomNumber: string, checkInDate: string) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
  isLoading?: boolean;
}

interface BarPlacement {
  reservation: ReservationRecord;
  leftPercent: number;
  widthPercent: number;
  isStartsBefore: boolean;
  isEndsAfter: boolean;
  totalNights: number;
  colorClass: string;
  overstayPercent?: number;
}

const TAPE_ROOMS_STEP = 10;

export const TapeChart: React.FC<TapeChartProps> = ({
  tapeChart,
  viewMode = 'weekly',
  fromDate,
  toDate,
  onDateChange,
  onSelectSlot,
  onOpenFolio,
  isLoading
}) => {
  const isHourly = viewMode === 'hourly';
  const [visibleRoomCount, setVisibleRoomCount] = useState(TAPE_ROOMS_STEP);
  const rooms = useMemo(() => tapeChart?.rooms || [], [tapeChart?.rooms]);
  const reservations = tapeChart?.reservations || [];

  // Generate consecutive days across the user-selected From -> To window (1..60 days)
  const days = useMemo(() => {
    const list: Array<{
      dateStr: string;
      dayName: string;
      dayNumAndMonth: string;
      isToday: boolean;
    }> = [];
    const s = parseLocalIsoDate(fromDate);
    const e = parseLocalIsoDate(toDate);
    const rawDiff = Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())
      ? 6
      : Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
    const spanDays = Math.max(1, Math.min(60, rawDiff + 1));
    const [y, m, d] = fromDate.split('-').map(Number);
    const start = new Date(y, m - 1, d);
    const todayStr = getTodayIsoDate();

    for (let i = 0; i < spanDays; i++) {
      const current = new Date(start);
      current.setDate(start.getDate() + i);
      const yr = current.getFullYear();
      const mo = String(current.getMonth() + 1).padStart(2, '0');
      const dy = String(current.getDate()).padStart(2, '0');
      const dateStr = `${yr}-${mo}-${dy}`;

      list.push({
        dateStr,
        dayName: current.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNumAndMonth: `${current.getDate()} ${current.toLocaleDateString('en-US', { month: 'short' })}`,
        isToday: dateStr === todayStr
      });
    }
    return list;
  }, [fromDate, toDate]);

  const totalDays = days.length;
  const columnCount = isHourly ? 24 : totalDays;
  const colMinWidth = isHourly ? 56 : viewMode === 'monthly' ? 76 : viewMode === 'daily' ? 240 : 112;

  const hours = useMemo(
    () =>
      Array.from({ length: 24 }, (_, h) => {
        const period = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        return {
          hour: h,
          label: `${h12} ${period}`,
          shortLabel: `${String(h).padStart(2, '0')}:00`,
        };
      }),
    []
  );

  // Group rooms by Floor (use human-readable floorNumber / floorName instead of raw DB floorId)
  const roomsByFloor = useMemo(() => {
    const map = new Map<string, { label: string; sortNum: number; rooms: OperationsBoardRoom[] }>();
    rooms.forEach(rm => {
      const fNum = rm.floorNumber;
      const fName = rm.floorName?.trim();
      const key = String(rm.floorId ?? fNum ?? 'unknown');
      const label = fName
        ? fNum != null
          ? `Floor ${fNum} · ${fName}`
          : fName
        : fNum != null
          ? `Floor ${fNum}`
          : `Floor ${rm.floorId}`;
      const sortNum = fNum != null ? Number(fNum) : Number(rm.floorId || 0);
      if (!map.has(key)) {
        map.set(key, { label, sortNum, rooms: [] });
      }
      map.get(key)!.rooms.push(rm);
    });

    const sorted = Array.from(map.entries()).sort((a, b) => a[1].sortNum - b[1].sortNum);
    sorted.forEach(([, group]) => {
      group.rooms.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
    });
    return sorted;
  }, [rooms]);

  const formatShortDate = (dateStr: string) => {
    try {
      const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return `${dt.getDate()} ${dt.toLocaleDateString('en-US', { month: 'short' })}`;
    } catch {
      return dateStr;
    }
  };

  const getDayOffset = (targetDateStr: string, baseDateStr: string) => {
    try {
      const cleanTarget = targetDateStr.slice(0, 10);
      const cleanBase = baseDateStr.slice(0, 10);
      const [y1, m1, d1] = cleanTarget.split('-').map(Number);
      const [y2, m2, d2] = cleanBase.split('-').map(Number);
      const t1 = Date.UTC(y1, m1 - 1, d1);
      const t2 = Date.UTC(y2, m2 - 1, d2);
      return Math.round((t1 - t2) / (1000 * 60 * 60 * 24));
    } catch {
      return 0;
    }
  };

  const getStayNights = (inDate: string, outDate: string) => {
    try {
      const [y1, m1, d1] = inDate.slice(0, 10).split('-').map(Number);
      const [y2, m2, d2] = outDate.slice(0, 10).split('-').map(Number);
      const t1 = Date.UTC(y1, m1 - 1, d1);
      const t2 = Date.UTC(y2, m2 - 1, d2);
      return Math.max(1, Math.round((t2 - t1) / (1000 * 60 * 60 * 24)));
    } catch {
      return 1;
    }
  };

  // Group visible rooms (first visibleRoomCount in floor/room order) by Floor
  const visibleRoomsByFloor = useMemo(() => {
    const sliced: Array<[string, string, OperationsBoardRoom[]]> = [];
    let remaining = visibleRoomCount;
    for (const [floorKey, group] of roomsByFloor) {
      if (remaining <= 0) break;
      const take = group.rooms.slice(0, remaining);
      if (take.length > 0) {
        sliced.push([floorKey, group.label, take]);
        remaining -= take.length;
      }
    }
    return sliced;
  }, [roomsByFloor, visibleRoomCount]);

  const totalRoomsCount = rooms.length;
  const shownRoomsCount = Math.min(visibleRoomCount, totalRoomsCount);
  const remainingRoomsCount = Math.max(0, totalRoomsCount - shownRoomsCount);

  const gridTrackStyle = useMemo(
    () => ({ gridTemplateColumns: `200px repeat(${columnCount}, minmax(${colMinWidth}px, 1fr))` }),
    [columnCount, colMinWidth]
  );

  const dayColumnsStyle = useMemo(
    () => ({ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }),
    [columnCount]
  );

  if (isLoading && rooms.length === 0) {
    return <TapeChartSkeleton />;
  }

  const getLocalDateFromIso = (iso?: string | null): string | null => {
    if (!iso) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return iso.trim();
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
    const yr = dt.getFullYear();
    const mo = String(dt.getMonth() + 1).padStart(2, '0');
    const dy = String(dt.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${dy}`;
  };

  const parseHourFromStr = (raw?: string | null, fallbackHour = 12): number => {
    if (!raw) return fallbackHour;
    if (raw.includes('T')) {
      const dt = new Date(raw);
      if (!Number.isNaN(dt.getTime())) {
        return dt.getHours() + dt.getMinutes() / 60;
      }
      const isoMatch = raw.match(/T(\d{2}):(\d{2})/);
      if (isoMatch) {
        return Number(isoMatch[1]) + Number(isoMatch[2]) / 60;
      }
    }
    const timeMatch = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (timeMatch) {
      let hr = Number(timeMatch[1]);
      const min = Number(timeMatch[2]);
      const meridiem = timeMatch[3]?.toUpperCase();
      if (meridiem === 'PM' && hr < 12) hr += 12;
      if (meridiem === 'AM' && hr === 12) hr = 0;
      return hr + min / 60;
    }
    return fallbackHour;
  };

  const getEffectiveCheckOutDate = (res: ReservationRecord, todayStr: string): string => {
    const rawCheckOutStr = res.checkOutDate.slice(0, 10);
    if (res.status === 'CHECKED_IN' && rawCheckOutStr < todayStr) {
      return todayStr;
    }
    if (res.status === 'CHECKED_OUT' && res.actualCheckOutTime) {
      const actualCoDate = getLocalDateFromIso(res.actualCheckOutTime);
      if (actualCoDate && actualCoDate > rawCheckOutStr) {
        return actualCoDate;
      }
    }
    return rawCheckOutStr;
  };

  // Compute fractional placement for continuous tape chart bars
  const getRoomBars = (roomId: number): BarPlacement[] => {
    const roomRes = reservations.filter(
      r => r.roomId === roomId && r.status !== 'CANCELLED' && r.status !== 'NO_SHOW'
    );

    const placements: BarPlacement[] = [];
    const baseDateStr = days[0]?.dateStr;
    if (!baseDateStr) return placements;
    const todayStr = getTodayIsoDate();

    if (isHourly) {
      const now = new Date();
      const nowHour = now.getHours() + now.getMinutes() / 60;
      roomRes.forEach(res => {
        const checkInStr = res.checkInDate.slice(0, 10);
        const rawCheckOutStr = res.checkOutDate.slice(0, 10);
        const isPastDayOverstay = res.status === 'CHECKED_IN' && rawCheckOutStr < todayStr;
        const checkOutStr = getEffectiveCheckOutDate(res, todayStr);
        if (checkOutStr < baseDateStr || checkInStr > baseDateStr) return;

        const startHour =
          checkInStr < baseDateStr
            ? 0
            : parseHourFromStr(res.actualCheckInTime || res.checkInTime || res.eta, 12);
        const scheduledEndHour =
          checkOutStr > baseDateStr
            ? 24
            : parseHourFromStr(res.checkOutTime || res.actualCheckOutTime, 11);

        const isSameDayHourOverstay =
          res.status === 'CHECKED_IN' &&
          rawCheckOutStr === baseDateStr &&
          baseDateStr === todayStr &&
          nowHour > scheduledEndHour;

        let endHour = scheduledEndHour;
        if (isPastDayOverstay) {
          endHour = 24;
        } else if (isSameDayHourOverstay) {
          endHour = Math.min(24, Math.max(scheduledEndHour + 0.5, nowHour));
        } else if (res.status === 'CHECKED_OUT' && checkOutStr === baseDateStr && res.actualCheckOutTime) {
          const actualHour = parseHourFromStr(res.actualCheckOutTime, scheduledEndHour);
          endHour = checkOutStr > rawCheckOutStr ? actualHour : Math.max(scheduledEndHour, actualHour);
        }

        const clampedStart = Math.max(0, Math.min(24, startHour));
        const clampedEnd = Math.max(clampedStart + 0.5, Math.min(24, endHour));
        const leftPercent = (clampedStart / 24) * 100;
        const widthPercent = ((clampedEnd - clampedStart) / 24) * 100;

        let overstayPercent = 0;
        if (isPastDayOverstay && rawCheckOutStr < baseDateStr) {
          overstayPercent = 100;
        } else if (isSameDayHourOverstay && clampedEnd > clampedStart) {
          const overstayStart = Math.max(clampedStart, Math.min(clampedEnd, scheduledEndHour));
          overstayPercent = ((clampedEnd - overstayStart) / (clampedEnd - clampedStart)) * 100;
        }

        let colorClass = 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs';
        if (res.status === 'CHECKED_IN') {
          colorClass = 'bg-[var(--accent)] text-[var(--accent-foreground)] border border-[var(--primary)]/30';
        } else if (res.status === 'CHECKED_OUT') {
          colorClass = 'bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]';
        }

        placements.push({
          reservation: res,
          leftPercent,
          widthPercent,
          isStartsBefore: checkInStr < baseDateStr,
          isEndsAfter: checkOutStr > baseDateStr,
          totalNights: getStayNights(checkInStr, res.status === 'CHECKED_OUT' ? checkOutStr : rawCheckOutStr),
          colorClass,
          overstayPercent,
        });
      });
      return placements;
    }

    // Track departing and arriving reservations per day offset
    const checkOutDays = new Map<number, ReservationRecord>();
    const checkInDays = new Map<number, ReservationRecord>();
    roomRes.forEach(r => {
      const rOut = getEffectiveCheckOutDate(r, todayStr);
      const dOut = getDayOffset(rOut, baseDateStr);
      checkOutDays.set(dOut, r);
      const dIn = getDayOffset(r.checkInDate.slice(0, 10), baseDateStr);
      checkInDays.set(dIn, r);
    });

    roomRes.forEach(res => {
      const checkInStr = res.checkInDate.slice(0, 10);
      const rawCheckOutStr = res.checkOutDate.slice(0, 10);
      const isOverstay = res.status === 'CHECKED_IN' && rawCheckOutStr < todayStr;
      const checkOutStr = getEffectiveCheckOutDate(res, todayStr);

      const dIn = getDayOffset(checkInStr, baseDateStr);
      const dOut = getDayOffset(checkOutStr, baseDateStr);
      const dRawOut = getDayOffset(rawCheckOutStr, baseDateStr);

      // Must intersect the visible window [0 .. totalDays - 1]
      if (dOut < 0 || dIn > totalDays - 1) return;

      const isStartsBefore = dIn < 0;
      const isEndsAfter = dOut > totalDays - 1;
      const totalNights = getStayNights(checkInStr, res.status === 'CHECKED_OUT' ? checkOutStr : rawCheckOutStr);

      // Start coordinate calculation:
      let fStart: number;
      if (isStartsBefore) {
        fStart = 0;
      } else {
        // If ANOTHER guest is checking out on this day morning on this room:
        const departingOther = checkOutDays.get(dIn);
        if (departingOther && departingOther.id !== res.id) {
          fStart = dIn + 0.52; // Afternoon check-in after morning departure
        } else {
          fStart = dIn + 0.02; // No morning departure: covers day from the start!
        }
      }

      // End coordinate calculation:
      // The bar extends all the way through check-out date (dOut) so both dates are completely covered
      let fEnd: number;
      if (isEndsAfter) {
        fEnd = totalDays; // Extends flush to the right edge of the visible grid
      } else {
        // If ANOTHER guest is checking in on this checkout day afternoon on this room:
        const arrivingOther = checkInDays.get(dOut);
        if (arrivingOther && arrivingOther.id !== res.id) {
          fEnd = dOut + 0.45; // Morning checkout before afternoon arrival
        } else {
          // No incoming guest on that day: covers the entire date through dOut!
          fEnd = dOut + 0.98;
        }
      }

      fStart = Math.max(0, fStart);
      fEnd = Math.min(totalDays, fEnd);

      if (fEnd <= fStart) return;

      const leftPercent = (fStart / totalDays) * 100;
      const widthPercent = ((fEnd - fStart) / totalDays) * 100;

      // Only shade the overstay days (strictly after scheduled check-out date) in red
      let overstayPercent = 0;
      if (isOverstay) {
        const overstayStart = Math.max(fStart, Math.min(fEnd, dRawOut + 1));
        const overstaySpan = Math.max(0, fEnd - overstayStart);
        overstayPercent = (overstaySpan / (fEnd - fStart)) * 100;
      }

      // Themed Reservation Bar Palette:
      let colorClass = 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'; // Reserved
      if (res.status === 'CHECKED_IN') {
        colorClass = 'bg-[var(--accent)] text-[var(--accent-foreground)] border border-[var(--primary)]/30'; // In-House
      } else if (res.status === 'CHECKED_OUT') {
        colorClass = 'bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]'; // Departed
      }

      placements.push({
        reservation: res,
        leftPercent,
        widthPercent,
        isStartsBefore,
        isEndsAfter,
        totalNights,
        colorClass,
        overstayPercent
      });
    });

    return placements;
  };

  const getTooltipText = (res: ReservationRecord) => {
    let sourceLabel = 'Direct';
    if (res.bookingSource === 'WALKIN') sourceLabel = 'Walk-in';
    else if (res.bookingSource === 'WEBSITE') sourceLabel = 'Website';
    else if (res.bookingSource === 'WHATSAPP') sourceLabel = 'WhatsApp';
    else if (res.bookingSource === 'OTHER') sourceLabel = 'Corporate';

    const startFmt = formatShortDate(res.checkInDate);
    const effectiveOut = getEffectiveCheckOutDate(res, getTodayIsoDate());
    const endFmt = formatShortDate(effectiveOut);
    return `${res.reservationCode}: ${res.guest.fullName} · ${sourceLabel} · ${startFmt} → ${endFmt}`;
  };

  return (
    <div className="space-y-3">
      {/* Top Color Guide Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-3.5 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[11px] font-medium text-[var(--muted-foreground)]">
        <span className="font-bold text-[var(--foreground)] uppercase tracking-wider text-[10px]">
          Color Guide:
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-2.5 rounded-full bg-[var(--primary)]" />
          <span className="text-[var(--foreground)]">Reserved</span> (Upcoming)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-2.5 rounded-full bg-[var(--accent)] border border-[var(--primary)]/40" />
          <span className="text-[var(--foreground)]">Checked In</span> (In-House)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-2.5 rounded-full bg-rose-600" />
          <span className="text-[var(--foreground)]">Overstay</span> (Extra Days / Hours)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-2.5 rounded-full bg-[var(--muted)] border border-[var(--border)]" />
          <span className="text-[var(--foreground)]">Checked Out</span> (Departed)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]/15 border border-[var(--primary)]/50" />
          <span className="text-[var(--foreground)]">Clean Room</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--destructive)]/15 border border-dashed border-[var(--destructive)]/60" />
          <span className="text-[var(--foreground)]">Dirty / OOO</span>
        </span>
      </div>

      {/* Main Grid Card — both vertical & horizontal scroll so Dates header stays pinned on top and Room column stays pinned on left */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-auto max-h-[calc(100vh-250px)] shadow-xs">
        <div style={{ minWidth: `${Math.max(920, 200 + columnCount * colMinWidth)}px` }}>
          {/* Sticky Header Row: Room Column + Dynamic Date/Hour Columns */}
          <div
            className="grid border-b border-[var(--border)] text-xs sticky top-0 z-40 bg-[var(--card)] shadow-2xs"
            style={gridTrackStyle}
          >
            {/* Sticky Top-Left Corner: Room Column Header */}
            <div className="p-3 border-r border-[var(--border)] text-xs font-semibold text-[var(--muted-foreground)] flex items-center sticky left-0 z-50 bg-[var(--card)]">
              Room
            </div>

            {/* Sticky Top Dynamic Hour or Date Columns */}
            {isHourly
              ? hours.map(h => (
                  <div
                    key={h.hour}
                    className="p-2 text-center border-r border-[var(--border)] last:border-r-0 flex flex-col items-center justify-center bg-[var(--card)] select-none"
                  >
                    <span className="text-[11px] font-bold text-[var(--foreground)]">
                      {h.label}
                    </span>
                    <span className="text-[9px] text-[var(--muted-foreground)]">
                      {h.shortLabel}
                    </span>
                  </div>
                ))
              : days.map(d => {
              const isHighlight = d.isToday;

              return (
                <div
                  key={d.dateStr}
                  onClick={() => onDateChange(d.dateStr)}
                  className={cn(
                    'p-3 text-center border-r border-[var(--border)] last:border-r-0 flex flex-col items-center justify-center cursor-pointer transition-colors select-none',
                    isHighlight
                      ? 'bg-[var(--card)] text-[var(--primary)] shadow-[inset_0_0_0_9999px_color-mix(in_srgb,var(--primary)_10%,transparent)]'
                      : 'bg-[var(--card)] hover:bg-[var(--muted)] text-[var(--foreground)]'
                  )}
                >
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      isHighlight ? 'text-[var(--primary)] font-bold' : 'text-[var(--foreground)]'
                    )}
                  >
                    {d.dayName}
                  </span>
                  <span
                    className={cn(
                      'text-[11px] mt-0.5',
                      isHighlight ? 'text-[var(--primary)] font-bold' : 'text-[var(--muted-foreground)]'
                    )}
                  >
                    {d.dayNumAndMonth}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Room Rows Grouped By Floor */}
          {rooms.length === 0 ? (
            <div className="p-12 text-center text-xs text-[var(--muted-foreground)]">
              No rooms available to display on the tape chart.
            </div>
          ) : (
            <div>
              {visibleRoomsByFloor.map(([floorKey, floorLabel, floorRooms]) => (
                <div key={`floor-${floorKey}`}>
                  {/* Floor Header Bar */}
                  <div className="border-b border-[var(--border)] bg-[var(--muted)]/50">
                    <div className="px-4 py-1.5 text-[11px] font-bold text-[var(--muted-foreground)] uppercase tracking-wider sticky left-0 w-fit">
                      {floorLabel}
                    </div>
                  </div>

                  {/* Floor Room Rows */}
                  {floorRooms.map(rm => {
                    const bars = getRoomBars(rm.id);
                    const isDirty =
                      (rm.computedStatus as string) === 'DIRTY' ||
                      (rm.computedStatus as string) === 'CLEANING' ||
                      rm.computedStatus === 'OOO';

                    return (
                      <div
                        key={rm.id}
                        className="grid items-stretch border-b border-[var(--border)] hover:bg-[var(--muted)]/30 transition-colors"
                        style={gridTrackStyle}
                      >
                        {/* Col 1: Room Meta (Room Number, Category, Clean/Dirty Pill) */}
                        <div className="p-3 border-r border-[var(--border)] flex flex-col justify-center text-left sticky left-0 z-30 bg-[var(--card)]">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-bold text-[var(--foreground)]">
                              {rm.roomNumber}
                            </span>
                            <span className="text-[var(--muted-foreground)]">·</span>
                            <span className="text-[var(--muted-foreground)] font-medium truncate">
                              {rm.categoryName}
                            </span>
                          </div>

                          <div className="mt-1.5">
                            {isDirty ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border border-dashed border-[var(--destructive)]/50 text-[var(--destructive)] bg-[var(--destructive)]/10">
                                <span className="w-1.5 h-1.5 rounded-full border border-[var(--destructive)] border-dashed animate-pulse" />
                                Dirty
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border border-[var(--primary)]/40 text-[var(--primary)] bg-[var(--primary)]/10">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                Clean
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Continuous Multi-Day / Hourly Track */}
                        <div
                          className="relative h-[68px] min-h-[68px] bg-[var(--card)]"
                          style={{ gridColumn: `2 / span ${columnCount}` }}
                        >
                          {/* Background Grid Cells */}
                          <div className="grid absolute inset-0" style={dayColumnsStyle}>
                            {isHourly
                              ? hours.map(h => (
                                  <div
                                    key={h.hour}
                                    onClick={() => onSelectSlot(rm.roomNumber, days[0]?.dateStr || fromDate)}
                                    className="h-full border-r border-[var(--border)] last:border-r-0 cursor-pointer transition-colors hover:bg-[var(--primary)]/5"
                                    title={`Click to book Room ${rm.roomNumber} on ${days[0]?.dateStr || fromDate} (${h.label})`}
                                  />
                                ))
                              : days.map(d => {
                                  const isHighlight = d.isToday;

                                  return (
                                    <div
                                      key={d.dateStr}
                                      onClick={() => onSelectSlot(rm.roomNumber, d.dateStr)}
                                      className={cn(
                                        'h-full border-r border-[var(--border)] last:border-r-0 cursor-pointer transition-colors hover:bg-[var(--primary)]/5',
                                        isHighlight && 'bg-[var(--primary)]/5'
                                      )}
                                      title={`Click to book Room ${rm.roomNumber} on ${d.dateStr}`}
                                    />
                                  );
                                })}
                          </div>

                          {/* Foreground Stay Bars with increased height and margins */}
                          <div className="absolute inset-0 pointer-events-none">
                            {bars.map(bar => {
                              const hasOverstay = (bar.overstayPercent ?? 0) > 0;
                              const isAllOverstay = (bar.overstayPercent ?? 0) >= 99.5;
                              return (
                                <div
                                  key={bar.reservation.id}
                                  onClick={e => {
                                    e.stopPropagation();
                                    onOpenFolio(bar.reservation);
                                  }}
                                  style={{
                                    left: `calc(${bar.leftPercent}% + 3px)`,
                                    width: `calc(${bar.widthPercent}% - 6px)`
                                  }}
                                  className={cn(
                                    'group absolute top-1/2 -translate-y-1/2 h-[46px] px-3.5 flex items-center select-none shadow-sm cursor-pointer pointer-events-auto transition-transform hover:scale-[1.008] hover:shadow-md z-20',
                                    bar.colorClass,
                                    isAllOverstay && 'text-white border-rose-700',
                                    bar.isStartsBefore ? 'rounded-l-none' : 'rounded-l-full',
                                    bar.isEndsAfter ? 'rounded-r-none' : 'rounded-r-full'
                                  )}
                                >
                                  {hasOverstay && (
                                    <div
                                      className={cn(
                                        'absolute inset-0 overflow-hidden pointer-events-none',
                                        bar.isStartsBefore ? 'rounded-l-none' : 'rounded-l-full',
                                        bar.isEndsAfter ? 'rounded-r-none' : 'rounded-r-full'
                                      )}
                                    >
                                      <div
                                        style={{ width: `${Math.min(100, bar.overstayPercent ?? 0)}%` }}
                                        className="absolute inset-y-0 right-0 bg-rose-600/95 border-l border-rose-700/60"
                                      />
                                    </div>
                                  )}

                                  <div className="relative z-10 flex items-center justify-between w-full min-w-0 gap-1.5">
                                    <span className="text-xs font-semibold truncate tracking-tight whitespace-nowrap">
                                      {bar.reservation.guest.fullName} · {bar.reservation.reservationCode}
                                    </span>

                                    <div className="flex items-center gap-1 shrink-0">
                                      {hasOverstay && (
                                        <span className="text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-rose-700/85 text-white shrink-0">
                                          Overstay
                                        </span>
                                      )}
                                      {bar.totalNights > 1 && (
                                        <span className="text-[10px] font-bold opacity-90 px-1.5 py-0.5 rounded-full bg-white/20 shrink-0 hidden sm:inline-block">
                                          {bar.totalNights}N
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Tooltip on Hover */}
                                  <div className="opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 absolute right-2 top-full mt-1.5 z-50 whitespace-nowrap bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] text-[11px] font-medium px-3 py-1.5 rounded-md shadow-2xl flex items-center gap-1.5">
                                    {getTooltipText(bar.reservation)}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Load More Rooms Footer (after 10 rooms) */}
      {totalRoomsCount > TAPE_ROOMS_STEP && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs">
          <span className="text-xs text-[var(--muted-foreground)] font-medium">
            Showing <strong className="text-[var(--foreground)]">{shownRoomsCount}</strong> of{' '}
            <strong className="text-[var(--foreground)]">{totalRoomsCount}</strong> rooms
          </span>
          {remainingRoomsCount > 0 ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVisibleRoomCount(prev => prev + TAPE_ROOMS_STEP)}
                className="h-8 px-3.5 text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                Load More (+{Math.min(TAPE_ROOMS_STEP, remainingRoomsCount)})
              </Button>
              {remainingRoomsCount > TAPE_ROOMS_STEP && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setVisibleRoomCount(totalRoomsCount)}
                  className="h-8 px-2.5 text-xs font-semibold rounded-xl text-[var(--primary)] cursor-pointer"
                >
                  Show All ({totalRoomsCount})
                </Button>
              )}
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setVisibleRoomCount(TAPE_ROOMS_STEP)}
              className="h-8 px-2.5 text-xs font-semibold rounded-xl text-[var(--muted-foreground)] cursor-pointer"
            >
              Show First {TAPE_ROOMS_STEP}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
