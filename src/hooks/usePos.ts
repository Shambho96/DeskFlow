import { useState, useEffect, useCallback, useMemo } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import type {
  PosFloor,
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
  IN_HOUSE_GUESTS,
  buildSeedKotsForOutlet,
} from '../data/posInitialData';

const GET_POS_FLOOR_PLAN_QUERY = `
  query GetPosFloorPlan {
    posFloorPlan {
      floors {
        id
        outletId
        name
        description
        displayOrder
        isActive
      }
      tables {
        id
        outletId
        floorId
        sectionName
        tableNumber
        capacity
        status
        currentOrderId
        currentOrderNumber
        seatedGuests
        timeSeated
        activeTotal
        displayOrder
      }
    }
  }
`;

const UPSERT_POS_FLOOR_MUTATION = `
  mutation UpsertPosFloor($input: PosFloorInput!) {
    upsertPosFloor(input: $input) {
      id
      name
      description
      displayOrder
      isActive
    }
  }
`;

const DELETE_POS_FLOOR_MUTATION = `
  mutation DeletePosFloor($floorId: Int!) {
    deletePosFloor(floorId: $floorId)
  }
`;

const UPSERT_POS_TABLE_MUTATION = `
  mutation UpsertPosTable($input: PosTableInput!) {
    upsertPosTable(input: $input) {
      id
      floorId
      tableNumber
      capacity
      status
      displayOrder
    }
  }
`;

const UPDATE_POS_TABLE_STATUS_MUTATION = `
  mutation UpdatePosTableStatus($tableId: Int!, $status: String!, $seatedGuests: Int) {
    updatePosTableStatus(tableId: $tableId, status: $status, seatedGuests: $seatedGuests) {
      id
      status
    }
  }
`;

const DELETE_POS_TABLE_MUTATION = `
  mutation DeletePosTable($tableId: Int!) {
    deletePosTable(tableId: $tableId)
  }
`;

const GET_POS_MENU_QUERY = `
  query GetPosMenu {
    posMenu {
      categories {
        id
        name
        icon
        displayOrder
        isActive
      }
      items {
        id
        categoryId
        categoryName
        name
        description
        price
        taxRate
        itemType
        station
        prepTimeMinutes
        isAvailable
        imageUrl
        displayOrder
      }
    }
  }
`;

const CREATE_POS_MENU_IMAGE_UPLOAD_URL_MUTATION = `
  mutation CreatePosMenuImageUploadUrl($filename: String!, $contentType: String!) {
    createPosMenuImageUploadUrl(filename: $filename, contentType: $contentType) {
      uploadUrl
      publicUrl
      objectKey
    }
  }
`;

const UPSERT_POS_CATEGORY_MUTATION = `
  mutation UpsertPosCategory($input: PosMenuCategoryInput!) {
    upsertPosCategory(input: $input) {
      id
      name
      icon
      displayOrder
      isActive
    }
  }
`;

const DELETE_POS_CATEGORY_MUTATION = `
  mutation DeletePosCategory($categoryId: Int!) {
    deletePosCategory(categoryId: $categoryId)
  }
`;

const UPSERT_POS_MENU_ITEM_MUTATION = `
  mutation UpsertPosMenuItem($input: PosMenuItemInput!) {
    upsertPosMenuItem(input: $input) {
      id
      categoryId
      name
      description
      price
      taxRate
      itemType
      station
      prepTimeMinutes
      isAvailable
      imageUrl
      displayOrder
    }
  }
`;

const TOGGLE_POS_MENU_ITEM_AVAILABILITY_MUTATION = `
  mutation TogglePosMenuItemAvailability($itemId: Int!, $isAvailable: Boolean!) {
    togglePosMenuItemAvailability(itemId: $itemId, isAvailable: $isAvailable) {
      id
      isAvailable
    }
  }
`;

const DELETE_POS_MENU_ITEM_MUTATION = `
  mutation DeletePosMenuItem($itemId: Int!) {
    deletePosMenuItem(itemId: $itemId)
  }
`;

export interface UpsertMenuItemPayload {
  id?: number;
  categoryId: number;
  name: string;
  description: string;
  price: number;
  taxRate: number;
  itemType: PosMenuItem['itemType'];
  station: PosMenuItem['station'];
  prepTimeMinutes: number;
  isAvailable?: boolean;
  imageUrl?: string | null;
  displayOrder?: number;
}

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

  const { data: liveMenu, isLoading: isMenuLoading } = useSWR<{
    posMenu: {
      categories: PosMenuCategory[];
      items: PosMenuItem[];
    };
  }>(
    user?.active_outlet_id ? ['pos_menu', outletId] : null,
    () => graphqlRequest(GET_POS_MENU_QUERY),
    { revalidateOnFocus: false, dedupingInterval: 15000 }
  );

  const categories: PosMenuCategory[] = useMemo(
    () => liveMenu?.posMenu?.categories ?? [],
    [liveMenu]
  );
  const menuItems: PosMenuItem[] = useMemo(
    () => liveMenu?.posMenu?.items ?? [],
    [liveMenu]
  );
  const { data: liveFloorPlan, isLoading: isFloorPlanLoading } = useSWR<{
    posFloorPlan: {
      floors: PosFloor[];
      tables: PosTable[];
    };
  }>(
    user?.active_outlet_id ? ['pos_floor_plan', outletId] : null,
    () => graphqlRequest(GET_POS_FLOOR_PLAN_QUERY),
    { revalidateOnFocus: false, dedupingInterval: 15000 }
  );

  const floors: PosFloor[] = useMemo(
    () => liveFloorPlan?.posFloorPlan?.floors ?? [],
    [liveFloorPlan]
  );
  const tables: PosTable[] = useMemo(
    () => liveFloorPlan?.posFloorPlan?.tables ?? [],
    [liveFloorPlan]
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
  const [rawSelectedTableNumber, setSelectedTableNumber] = useState<string>('');
  const [rawSelectedRoomNumber, setSelectedRoomNumber] = useState<string>(() => inHouseGuests[0]?.roomNumber || '101');
  const [orderNotes, setOrderNotes] = useState<string>('');

  const selectedTableNumber = useMemo(() => {
    if (tables.length === 0) return rawSelectedTableNumber;
    return tables.some(t => t.tableNumber === rawSelectedTableNumber)
      ? rawSelectedTableNumber
      : tables[0].tableNumber;
  }, [tables, rawSelectedTableNumber]);

  // Derive active in-house room directly during render (no cascading setState-in-effect)
  const selectedRoomNumber = useMemo(() => {
    if (inHouseGuests.length === 0) return rawSelectedRoomNumber;
    return inHouseGuests.some(g => g.roomNumber === rawSelectedRoomNumber)
      ? rawSelectedRoomNumber
      : inHouseGuests[0].roomNumber;
  }, [inHouseGuests, rawSelectedRoomNumber]);

  // Save changes to outlet-scoped localStorage for KOTs/orders (menu & tables are live in PostgreSQL)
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

    // Update Table status in DB if Dine-in
    if (effectiveChannel === 'DINE_IN' && effectiveTableNumber) {
      const targetTable = tables.find(t => t.tableNumber === effectiveTableNumber);
      if (targetTable) {
        void (async () => {
          try {
            await graphqlRequest(UPDATE_POS_TABLE_STATUS_MUTATION, {
              tableId: targetTable.id,
              status: 'OCCUPIED',
              seatedGuests: null,
            });
            await mutate(['pos_floor_plan', outletId]);
          } catch (err) {
            console.warn('[POS] Failed to mark table occupied:', err);
          }
        })();
      }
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
    mutate,
    orderChannel,
    orderNotes,
    outletId,
    selectedGuest,
    selectedRoomNumber,
    selectedTableNumber,
    tables,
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

      // Release Table in DB
      if (tableNum) {
        const targetTable = tables.find(t => t.tableNumber === tableNum);
        if (targetTable) {
          void (async () => {
            try {
              await graphqlRequest(UPDATE_POS_TABLE_STATUS_MUTATION, {
                tableId: targetTable.id,
                status: 'CLEANING',
                seatedGuests: null,
              });
              await mutate(['pos_floor_plan', outletId]);
            } catch (err) {
              console.warn('[POS] Failed to mark table cleaning:', err);
            }
          })();
        }
      }
    },
    [orders, inHouseGuests, selectedGuest, mutate, tables, outletId]
  );

  // ─── MENU AVAILABILITY (86 TOGGLE) & LIVE MENU CRUD ────────────────────────

  const toggleItemAvailability = useCallback(
    async (itemId: number) => {
      const target = menuItems.find(i => i.id === itemId);
      if (!target) return;
      await graphqlRequest(TOGGLE_POS_MENU_ITEM_AVAILABILITY_MUTATION, {
        itemId,
        isAvailable: !target.isAvailable,
      });
      await mutate(['pos_menu', outletId]);
    },
    [menuItems, mutate, outletId]
  );

  const convertImageToWebp = useCallback(
    async (file: File, maxDimension = 1024, quality = 0.82): Promise<File> => {
      if (file.type === 'image/webp' && file.size <= 300 * 1024) {
        return file;
      }
      const objectUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Invalid image file'));
          el.src = objectUrl;
        });

        let targetW = img.naturalWidth || img.width;
        let targetH = img.naturalHeight || img.height;
        if (targetW > maxDimension || targetH > maxDimension) {
          const ratio = Math.min(maxDimension / targetW, maxDimension / targetH);
          targetW = Math.round(targetW * ratio);
          targetH = Math.round(targetH * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, targetW);
        canvas.height = Math.max(1, targetH);
        const ctx = canvas.getContext('2d');
        if (!ctx) return file;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const webpBlob = await new Promise<Blob | null>(resolve =>
          canvas.toBlob(resolve, 'image/webp', quality)
        );
        if (!webpBlob || webpBlob.type !== 'image/webp') {
          return file;
        }
        const stem = file.name.replace(/\.[^.]+$/, '') || 'dish';
        return new File([webpBlob], `${stem}.webp`, { type: 'image/webp' });
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    },
    []
  );

  const uploadMenuImage = useCallback(
    async (file: File): Promise<string> => {
      const webpFile = await convertImageToWebp(file);
      const res = await graphqlRequest<{
        createPosMenuImageUploadUrl: { uploadUrl: string; publicUrl: string };
      }>(CREATE_POS_MENU_IMAGE_UPLOAD_URL_MUTATION, {
        filename: webpFile.name,
        contentType: webpFile.type || 'image/webp',
      });
      const { uploadUrl, publicUrl } = res.createPosMenuImageUploadUrl;
      const putResp = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': webpFile.type || 'image/webp',
        },
        body: webpFile,
      });
      if (!putResp.ok) {
        throw new Error(`Image upload failed (${putResp.status})`);
      }
      return publicUrl;
    },
    [convertImageToWebp]
  );

  const upsertMenuCategory = useCallback(
    async (input: { id?: number; name: string; icon?: string; displayOrder?: number }) => {
      await graphqlRequest(UPSERT_POS_CATEGORY_MUTATION, {
        input: {
          id: input.id ?? null,
          name: input.name,
          icon: input.icon ?? 'utensils',
          displayOrder: input.displayOrder ?? null,
          isActive: true,
        },
      });
      await mutate(['pos_menu', outletId]);
    },
    [mutate, outletId]
  );

  const deleteMenuCategory = useCallback(
    async (categoryId: number) => {
      await graphqlRequest(DELETE_POS_CATEGORY_MUTATION, { categoryId });
      await mutate(['pos_menu', outletId]);
    },
    [mutate, outletId]
  );

  const upsertMenuItem = useCallback(
    async (payload: UpsertMenuItemPayload) => {
      await graphqlRequest(UPSERT_POS_MENU_ITEM_MUTATION, {
        input: {
          id: payload.id ?? null,
          categoryId: payload.categoryId,
          name: payload.name,
          description: payload.description,
          price: payload.price,
          taxRate: payload.taxRate,
          itemType: payload.itemType,
          station: payload.station,
          prepTimeMinutes: payload.prepTimeMinutes,
          isAvailable: payload.isAvailable ?? true,
          imageUrl: payload.imageUrl ?? null,
          displayOrder: payload.displayOrder ?? null,
        },
      });
      await mutate(['pos_menu', outletId]);
    },
    [mutate, outletId]
  );

  const deleteMenuItem = useCallback(
    async (itemId: number) => {
      await graphqlRequest(DELETE_POS_MENU_ITEM_MUTATION, { itemId });
      await mutate(['pos_menu', outletId]);
    },
    [mutate, outletId]
  );

  // ─── FLOORS & TABLES CRUD + STATUS ──────────────────────────────────────────

  const upsertFloor = useCallback(
    async (input: { id?: number; name: string; description?: string; displayOrder?: number }) => {
      await graphqlRequest(UPSERT_POS_FLOOR_MUTATION, {
        input: {
          id: input.id ?? null,
          name: input.name,
          description: input.description ?? '',
          displayOrder: input.displayOrder ?? null,
          isActive: true,
        },
      });
      await mutate(['pos_floor_plan', outletId]);
    },
    [mutate, outletId]
  );

  const deleteFloor = useCallback(
    async (floorId: number) => {
      await graphqlRequest(DELETE_POS_FLOOR_MUTATION, { floorId });
      await mutate(['pos_floor_plan', outletId]);
    },
    [mutate, outletId]
  );

  const upsertTable = useCallback(
    async (input: {
      id?: number;
      floorId: number;
      tableNumber: string;
      capacity: number;
      displayOrder?: number;
    }) => {
      await graphqlRequest(UPSERT_POS_TABLE_MUTATION, {
        input: {
          id: input.id ?? null,
          floorId: input.floorId,
          tableNumber: input.tableNumber,
          capacity: input.capacity,
          displayOrder: input.displayOrder ?? null,
        },
      });
      await mutate(['pos_floor_plan', outletId]);
    },
    [mutate, outletId]
  );

  const updateTableStatus = useCallback(
    async (tableId: number, status: PosTable['status'], seatedGuests?: number) => {
      await graphqlRequest(UPDATE_POS_TABLE_STATUS_MUTATION, {
        tableId,
        status,
        seatedGuests: seatedGuests ?? null,
      });
      await mutate(['pos_floor_plan', outletId]);
    },
    [mutate, outletId]
  );

  const deleteTable = useCallback(
    async (tableId: number) => {
      await graphqlRequest(DELETE_POS_TABLE_MUTATION, { tableId });
      await mutate(['pos_floor_plan', outletId]);
    },
    [mutate, outletId]
  );

  const addMenuItem = useCallback(
    async (item: PosMenuItem) => {
      await upsertMenuItem({
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        price: item.price,
        taxRate: item.taxRate,
        itemType: item.itemType,
        station: item.station,
        prepTimeMinutes: item.prepTimeMinutes,
        isAvailable: item.isAvailable,
        imageUrl: item.imageUrl ?? null,
        displayOrder: item.displayOrder,
      });
    },
    [upsertMenuItem]
  );

  return {
    categories,
    menuItems,
    isMenuLoading,
    addMenuItem,
    upsertMenuItem,
    deleteMenuItem,
    upsertMenuCategory,
    deleteMenuCategory,
    uploadMenuImage,
    floors,
    tables,
    isFloorPlanLoading,
    upsertFloor,
    deleteFloor,
    upsertTable,
    deleteTable,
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
