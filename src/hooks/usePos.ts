import { useState, useEffect, useCallback, useMemo } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import type {
  PosTable,
  PosMenuCategory,
  PosMenuItem,
  PosCartItem,
  PosOrder,
  PosKotTicket,
  OrderChannel,
  PaymentMethod,
  KotStatus,
  InHouseGuestSummary,
} from '../types/pos';
import { audioAlert } from '../utils/audioAlert';
import { graphqlRequest } from '../lib/graphql';
import { getTodayIsoDate } from '../lib/bookingValidation';
import { useUser } from './useUser';
import {
  SEED_CATEGORIES,
  SEED_MENU_ITEMS,
  IN_HOUSE_GUESTS,
  getSeedTablesForOutlet,
  buildSeedKotsForOutlet,
} from '../data/posInitialData';

export { IN_HOUSE_GUESTS };

const GET_LIVE_IN_HOUSE_FOR_POS = `
  query GetLiveInHouseForPos($dateStr: String!) {
    operationsKanban(dateStr: $dateStr) {
      inHouse {
        id
        roomNumber
        checkInDate
        checkOutDate
        specialRequests
        guest {
          fullName
          phone
          vipStatus
        }
      }
    }
  }
`;

const GET_FOLIO_ID_FOR_RESERVATION = `
  query GetFolioIdForReservation($reservationId: Int!) {
    guestFolio(reservationId: $reservationId) {
      id
    }
  }
`;

const ADD_FOLIO_CHARGE_MUTATION = `
  mutation AddFolioCharge($input: AddFolioChargeInput!) {
    addFolioCharge(input: $input) {
      id
      chargeCategory
      description
      totalAmount
    }
  }
`;

interface LiveKanbanInHouseResp {
  operationsKanban: {
    inHouse: Array<{
      id: number;
      roomNumber?: string | null;
      checkInDate: string;
      checkOutDate: string;
      specialRequests?: string[];
      guest?: { fullName: string; phone: string; vipStatus?: string } | null;
    }>;
  };
}

// ─── HOOK IMPLEMENTATION ──────────────────────────────────────────────────────

function safeParseJson<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function usePos() {
  const { user } = useUser();
  const { mutate } = useSWRConfig();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : 1;
  const todayIso = getTodayIsoDate();

  // Live checked-in guests from PostgreSQL for the active outlet (interconnected with PMS Operations & Guests CRM!)
  const { data: liveKanban } = useSWR<LiveKanbanInHouseResp>(
    user?.active_outlet_id ? ['pos_in_house_guests', outletId, todayIso] : null,
    () => graphqlRequest<LiveKanbanInHouseResp>(GET_LIVE_IN_HOUSE_FOR_POS, { dateStr: todayIso }),
    { revalidateOnFocus: false, dedupingInterval: 15000 }
  );

  const inHouseGuests: InHouseGuestSummary[] = useMemo(() => {
    const liveRows = liveKanban?.operationsKanban?.inHouse || [];
    const mapped: InHouseGuestSummary[] = liveRows
      .filter(r => Boolean(r.roomNumber && r.guest?.fullName))
      .map(r => {
        const derivedTags: string[] = [];
        if (r.guest?.vipStatus && r.guest.vipStatus !== 'STANDARD') {
          derivedTags.push(r.guest.vipStatus);
        }
        if (Array.isArray(r.specialRequests)) {
          derivedTags.push(...r.specialRequests.slice(0, 2));
        }
        return {
          roomNumber: String(r.roomNumber),
          guestName: r.guest!.fullName,
          phone: r.guest!.phone || '',
          reservationId: r.id,
          checkInDate: r.checkInDate,
          checkOutDate: r.checkOutDate,
          tags: derivedTags,
          folioId: 0,
        };
      })
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
    return mapped.length > 0 ? mapped : IN_HOUSE_GUESTS;
  }, [liveKanban]);

  const storageKey = useCallback((name: string) => `deskfloow_pos_${name}_v2_outlet_${outletId}`, [outletId]);

  const [categories] = useState<PosMenuCategory[]>(SEED_CATEGORIES);
  const [menuItems, setMenuItems] = useState<PosMenuItem[]>(() =>
    safeParseJson(`deskfloow_pos_menu_items_v2_outlet_${outletId}`, SEED_MENU_ITEMS)
  );
  const [tables, setTables] = useState<PosTable[]>(() =>
    safeParseJson(`deskfloow_pos_tables_v2_outlet_${outletId}`, getSeedTablesForOutlet(outletId))
  );
  const [kots, setKots] = useState<PosKotTicket[]>(() =>
    safeParseJson(`deskfloow_pos_kots_v2_outlet_${outletId}`, buildSeedKotsForOutlet(outletId, IN_HOUSE_GUESTS))
  );
  const [orders, setOrders] = useState<PosOrder[]>(() =>
    safeParseJson(`deskfloow_pos_orders_v2_outlet_${outletId}`, [])
  );
  const [seededLiveOutletId, setSeededLiveOutletId] = useState<number | null>(null);
  const [prevOutletId, setPrevOutletId] = useState<number>(outletId);

  // Atomically switch outlet-scoped POS state during render (prevents cascading effect & stale-outlet localStorage overwrite!)
  if (outletId !== prevOutletId) {
    setPrevOutletId(outletId);
    setMenuItems(safeParseJson(storageKey('menu_items'), SEED_MENU_ITEMS));
    setTables(safeParseJson(storageKey('tables'), getSeedTablesForOutlet(outletId)));
    setKots(safeParseJson(storageKey('kots'), buildSeedKotsForOutlet(outletId, IN_HOUSE_GUESTS)));
    setOrders(safeParseJson(storageKey('orders'), []));
    setSeededLiveOutletId(null);
  }

  // Once live DB checked-in guests load for an outlet without custom saved KOTs, hydrate Room Service KOTs with real guests
  if (seededLiveOutletId !== outletId && liveKanban?.operationsKanban?.inHouse?.length) {
    setSeededLiveOutletId(outletId);
    const hasSavedKots = Boolean(localStorage.getItem(storageKey('kots')));
    if (!hasSavedKots) {
      setKots(buildSeedKotsForOutlet(outletId, inHouseGuests));
    }
  }

  // Current Cart State for active terminal order
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [orderChannel, setOrderChannel] = useState<OrderChannel>('DINE_IN');
  const [selectedTableNumber, setSelectedTableNumber] = useState<string>('T-01');
  const [rawSelectedRoomNumber, setSelectedRoomNumber] = useState<string>(() => inHouseGuests[0]?.roomNumber || '101');
  const [orderNotes, setOrderNotes] = useState<string>('');

  // Derive active in-house room directly during render (no cascading setState-in-effect)
  const selectedRoomNumber = useMemo(() => {
    if (inHouseGuests.length === 0) return rawSelectedRoomNumber;
    return inHouseGuests.some(g => g.roomNumber === rawSelectedRoomNumber)
      ? rawSelectedRoomNumber
      : inHouseGuests[0].roomNumber;
  }, [inHouseGuests, rawSelectedRoomNumber]);

  // Save changes to outlet-scoped localStorage for persistent interactive demos
  useEffect(() => {
    localStorage.setItem(storageKey('menu_items'), JSON.stringify(menuItems));
  }, [menuItems, storageKey]);

  useEffect(() => {
    localStorage.setItem(storageKey('tables'), JSON.stringify(tables));
  }, [tables, storageKey]);

  useEffect(() => {
    localStorage.setItem(storageKey('kots'), JSON.stringify(kots));
  }, [kots, storageKey]);

  useEffect(() => {
    localStorage.setItem(storageKey('orders'), JSON.stringify(orders));
  }, [orders, storageKey]);

  // Derived in-house guest info for Room Service
  const selectedGuest = useMemo(() => {
    return inHouseGuests.find(g => g.roomNumber === selectedRoomNumber) || null;
  }, [inHouseGuests, selectedRoomNumber]);

  // Cart Calculations
  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [cart]);

  const cartTax = useMemo(() => {
    // 5% standard GST
    return Math.round(cartSubtotal * 0.05 * 100) / 100;
  }, [cartSubtotal]);

  const cartGrandTotal = useMemo(() => {
    return Math.round((cartSubtotal + cartTax) * 100) / 100;
  }, [cartSubtotal, cartTax]);

  // ─── CART ACTIONS ───────────────────────────────────────────────────────────

  const addToCart = useCallback((item: PosMenuItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.menuItemId === item.id);
      if (existing) {
        return prev.map(i =>
          i.menuItemId === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      const newItem: PosCartItem = {
        id: `cart-${item.id}-${Date.now()}`,
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        quantity: 1,
        taxRate: item.taxRate,
        itemType: item.itemType,
        station: item.station,
      };
      return [...prev, newItem];
    });
  }, []);

  const updateCartItemQty = useCallback((menuItemId: number, delta: number) => {
    setCart(prev => {
      return prev
        .map(i => {
          if (i.menuItemId === menuItemId) {
            const newQty = i.quantity + delta;
            return newQty > 0 ? { ...i, quantity: newQty } : null;
          }
          return i;
        })
        .filter(Boolean) as PosCartItem[];
    });
  }, []);

  const updateCartItemNotes = useCallback((menuItemId: number, notes: string) => {
    setCart(prev =>
      prev.map(i => (i.menuItemId === menuItemId ? { ...i, notes } : i))
    );
  }, []);

  const removeFromCart = useCallback((menuItemId: number) => {
    setCart(prev => prev.filter(i => i.menuItemId !== menuItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setOrderNotes('');
  }, []);

  // ─── ORDER & KOT DISPATCH ───────────────────────────────────────────────────

  const fireKot = useCallback((overrides?: {
    channel?: OrderChannel;
    tableNumber?: string;
    roomNumber?: string;
  }): PosOrder | null => {
    if (cart.length === 0) return null;

    const effectiveChannel = overrides?.channel ?? orderChannel;
    const effectiveTableNumber = overrides?.tableNumber ?? selectedTableNumber;
    const effectiveRoomNumber = overrides?.roomNumber ?? selectedRoomNumber;

    const orderSeq = Math.floor(100 + Math.random() * 900);
    const orderNum = `ORD-${orderSeq}`;
    const kotSeq = `KOT-${Math.floor(100 + Math.random() * 900)}`;

    const orderItems = cart.map((c, idx) => ({
      id: idx + 1,
      orderId: orderSeq,
      menuItemId: c.menuItemId,
      itemName: c.name,
      quantity: c.quantity,
      unitPrice: c.price,
      taxRate: c.taxRate,
      totalAmount: c.price * c.quantity,
      specialInstructions: c.notes,
      itemType: c.itemType,
      station: c.station,
      status: 'PENDING' as const,
      kotNumber: kotSeq,
    }));

    const newOrder: PosOrder = {
      id: orderSeq,
      orderNumber: orderNum,
      channel: effectiveChannel,
      status: 'NEW',
      createdAt: new Date().toISOString(),
      tableNumber: effectiveChannel === 'DINE_IN' || effectiveChannel === 'GUEST_QR' ? effectiveTableNumber : undefined,
      roomNumber: effectiveChannel === 'ROOM_SERVICE' ? effectiveRoomNumber : undefined,
      guestName: effectiveChannel === 'ROOM_SERVICE' ? selectedGuest?.guestName : undefined,
      guestPhone: effectiveChannel === 'ROOM_SERVICE' ? selectedGuest?.phone : undefined,
      guestTags: effectiveChannel === 'ROOM_SERVICE' ? selectedGuest?.tags : undefined,
      folioId: effectiveChannel === 'ROOM_SERVICE' ? selectedGuest?.folioId : undefined,
      serverName: 'Captain Terminal',
      items: orderItems,
      subtotal: cartSubtotal,
      taxAmount: cartTax,
      discountAmount: 0,
      grandTotal: cartGrandTotal,
      paymentStatus: 'UNPAID',
      notes: orderNotes,
    };

    const newKot: PosKotTicket = {
      id: Date.now(),
      kotNumber: kotSeq,
      orderId: orderSeq,
      orderNumber: orderNum,
      orderChannel: effectiveChannel,
      station: 'KITCHEN',
      status: 'NEW',
      createdAt: new Date().toISOString(),
      tableNumber: effectiveChannel === 'DINE_IN' || effectiveChannel === 'GUEST_QR' ? effectiveTableNumber : undefined,
      roomNumber: effectiveChannel === 'ROOM_SERVICE' ? effectiveRoomNumber : undefined,
      guestName: effectiveChannel === 'ROOM_SERVICE' ? selectedGuest?.guestName : undefined,
      guestTags: effectiveChannel === 'ROOM_SERVICE' ? selectedGuest?.tags : undefined,
      serverName: 'Captain Terminal',
      notes: orderNotes,
      items: cart.map(c => ({
        name: c.name,
        quantity: c.quantity,
        notes: c.notes,
        itemType: c.itemType,
        status: 'PENDING',
      })),
    };

    // Update Tables if Dine-in
    if (effectiveChannel === 'DINE_IN' && effectiveTableNumber) {
      setTables(prev =>
        prev.map(t =>
          t.tableNumber === effectiveTableNumber
            ? {
                ...t,
                status: 'OCCUPIED',
                currentOrderId: orderSeq,
                currentOrderNumber: orderNum,
                activeTotal: (t.activeTotal || 0) + cartGrandTotal,
                timeSeated: t.timeSeated || new Date().toISOString(),
              }
            : t
        )
      );
    }

    setOrders(prev => [newOrder, ...prev]);
    setKots(prev => [newKot, ...prev]);

    // Play kitchen bell chime
    audioAlert.playNewOrderChime();

    // Clear active cart
    clearCart();

    return newOrder;
  }, [
    cart,
    cartGrandTotal,
    cartSubtotal,
    cartTax,
    clearCart,
    orderChannel,
    orderNotes,
    selectedGuest,
    selectedRoomNumber,
    selectedTableNumber,
  ]);

  // ─── KDS STATUS MANAGEMENT ──────────────────────────────────────────────────

  const updateKotStatus = useCallback((kotId: number, nextStatus: KotStatus) => {
    setKots(prev =>
      prev.map(k => {
        if (k.id === kotId) {
          if (nextStatus === 'READY') {
            audioAlert.playOrderReadyChime();
          }
          return {
            ...k,
            status: nextStatus,
            items: k.items.map(item => ({
              ...item,
              status: nextStatus === 'IN_PROGRESS' ? 'COOKING' : nextStatus === 'READY' ? 'READY' : item.status,
            })),
          };
        }
        return k;
      })
    );
  }, []);

  // ─── BILLING & SETTLEMENT ───────────────────────────────────────────────────

  const settleOrder = useCallback(
    (orderId: number, method: PaymentMethod, tableNum?: string) => {
      const targetOrder = orders.find(o => o.id === orderId);

      setOrders(prev =>
        prev.map(o =>
          o.id === orderId
            ? {
                ...o,
                status: 'BILLED',
                paymentStatus: method === 'ROOM_FOLIO' ? 'POSTED_TO_ROOM' : 'PAID',
                paymentMethod: method,
                settledAt: new Date().toISOString(),
              }
            : o
        )
      );

      // Interconnected PMS Folio Sync: when settling via ROOM_FOLIO, post live line item to DB GuestFolio!
      if (method === 'ROOM_FOLIO' && targetOrder) {
        const matchedGuest =
          (targetOrder.roomNumber
            ? inHouseGuests.find(g => g.roomNumber === targetOrder.roomNumber)
            : null) || selectedGuest;
        if (matchedGuest && matchedGuest.reservationId > 0 && targetOrder.subtotal > 0) {
          const itemSummary = targetOrder.items
            .map(i => `${i.quantity}x ${i.itemName}`)
            .join(', ')
            .slice(0, 140);
          void (async () => {
            try {
              const folioResp = await graphqlRequest<{ guestFolio?: { id: number } | null }>(
                GET_FOLIO_ID_FOR_RESERVATION,
                { reservationId: matchedGuest.reservationId }
              );
              const targetFolioId = folioResp?.guestFolio?.id;
              if (!targetFolioId) return;
              await graphqlRequest(ADD_FOLIO_CHARGE_MUTATION, {
                input: {
                  folioId: targetFolioId,
                  chargeCategory: 'FOOD_BEVERAGE',
                  description: `POS ${targetOrder.channel === 'ROOM_SERVICE' ? 'Room Service' : 'Dining'} (#${targetOrder.orderNumber}): ${itemSummary}`,
                  unitPrice: targetOrder.subtotal,
                  quantity: 1,
                  taxRate: 5.0,
                  serviceRefId: targetOrder.orderNumber,
                },
              });
              void mutate(key =>
                Array.isArray(key) &&
                [
                  'operationsBoard',
                  'operationsKanban',
                  'operationsTapeChart',
                  'operationsReservations',
                  'operationsReservationsPage',
                  'crm_guests',
                  'crm_guest_stats',
                  'crm_guest_stays',
                  'dashboard-analytics',
                  'report-execution',
                ].includes(String(key[0]))
              );
            } catch (err) {
              console.warn('[POS->Folio] Failed to post charge to guest folio:', err);
            }
          })();
        }
      }

      // Release Table
      if (tableNum) {
        setTables(prev =>
          prev.map(t =>
            t.tableNumber === tableNum
              ? {
                  ...t,
                  status: 'CLEANING',
                  currentOrderId: undefined,
                  currentOrderNumber: undefined,
                  activeTotal: undefined,
                  timeSeated: undefined,
                }
              : t
          )
        );
      }
    },
    [orders, inHouseGuests, selectedGuest, mutate]
  );

  // ─── MENU AVAILABILITY (86 TOGGLE) ──────────────────────────────────────────

  const toggleItemAvailability = useCallback((itemId: number) => {
    setMenuItems(prev =>
      prev.map(i => (i.id === itemId ? { ...i, isAvailable: !i.isAvailable } : i))
    );
  }, []);

  // ─── TABLE STATUS UPDATE ────────────────────────────────────────────────────

  const updateTableStatus = useCallback((tableId: number, status: PosTable['status']) => {
    setTables(prev =>
      prev.map(t => (t.id === tableId ? { ...t, status } : t))
    );
  }, []);

  const addMenuItem = useCallback((item: PosMenuItem) => {
    setMenuItems(prev => [...prev, item]);
  }, []);

  return {
    categories,
    menuItems,
    addMenuItem,
    tables,
    kots,
    orders,
    inHouseGuests,
    cart,
    orderChannel,
    setOrderChannel,
    selectedTableNumber,
    setSelectedTableNumber,
    selectedRoomNumber,
    setSelectedRoomNumber,
    selectedGuest,
    orderNotes,
    setOrderNotes,
    cartSubtotal,
    cartTax,
    cartGrandTotal,
    addToCart,
    updateCartItemQty,
    updateCartItemNotes,
    removeFromCart,
    clearCart,
    fireKot,
    updateKotStatus,
    settleOrder,
    toggleItemAvailability,
    updateTableStatus,
  };
}
