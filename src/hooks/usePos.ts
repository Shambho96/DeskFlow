import { useState, useCallback, useMemo } from 'react';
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
import {
  GET_LIVE_IN_HOUSE_FOR_POS,
  GET_POS_MENU_QUERY,
  GET_POS_FLOOR_PLAN_QUERY,
  GET_POS_ORDERS_QUERY,
  GET_POS_KOTS_QUERY,
  FIRE_POS_ORDER_MUTATION,
  UPDATE_POS_KOT_STATUS_MUTATION,
  SETTLE_POS_ORDER_MUTATION,
  CREATE_POS_MENU_IMAGE_UPLOAD_URL_MUTATION,
  UPSERT_POS_CATEGORY_MUTATION,
  DELETE_POS_CATEGORY_MUTATION,
  UPSERT_POS_MENU_ITEM_MUTATION,
  TOGGLE_POS_MENU_ITEM_AVAILABILITY_MUTATION,
  DELETE_POS_MENU_ITEM_MUTATION,
  UPSERT_POS_FLOOR_MUTATION,
  DELETE_POS_FLOOR_MUTATION,
  UPSERT_POS_TABLE_MUTATION,
  UPDATE_POS_TABLE_STATUS_MUTATION,
  DELETE_POS_TABLE_MUTATION,
} from '../lib/posGraphql';
import { useUser } from './useUser';
import { usePosRealtime } from './usePosRealtime';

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

export interface FireKotOptions {
  channel?: OrderChannel;
  tableNumber?: string;
  roomNumber?: string;
  reservationId?: number;
  guestName?: string;
  guestPhone?: string;
  seatedGuests?: number;
  notes?: string;
}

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

export interface UsePosOptions {
  inHouse?: boolean;
  menu?: boolean;
  floorPlan?: boolean;
  orders?: boolean;
  kots?: boolean;
  realtime?: boolean;
}

export function usePos(options: UsePosOptions = {}) {
  const {
    inHouse: loadInHouse = true,
    menu: loadMenu = true,
    floorPlan: loadFloorPlan = true,
    orders: loadOrders = true,
    kots: loadKots = true,
    realtime: enableRealtime = true,
  } = options;
  const { user } = useUser();
  const { mutate } = useSWRConfig();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : 1;
  const todayIso = getTodayIsoDate();
  const hasOutlet = Boolean(user?.active_outlet_id);

  // Real-time WebSocket sync across POS Terminal, Tables, and Kitchen KDS
  usePosRealtime(outletId, hasOutlet && enableRealtime);

  // Live checked-in hotel guests
  const { data: liveKanban } = useSWR<LiveKanbanInHouseResp>(
    hasOutlet && loadInHouse ? ['pos_in_house_guests', outletId, todayIso] : null,
    () => graphqlRequest<LiveKanbanInHouseResp>(GET_LIVE_IN_HOUSE_FOR_POS, { dateStr: todayIso }),
    { revalidateOnFocus: false, dedupingInterval: 15000 }
  );

  const inHouseGuests: InHouseGuestSummary[] = useMemo(() => {
    const liveRows = liveKanban?.operationsKanban?.inHouse || [];
    return liveRows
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
  }, [liveKanban]);

  // Live Menu
  const { data: liveMenu, isLoading: isMenuLoading } = useSWR<{
    posMenu: { categories: PosMenuCategory[]; items: PosMenuItem[] };
  }>(
    hasOutlet && loadMenu ? ['pos_menu', outletId] : null,
    () => graphqlRequest(GET_POS_MENU_QUERY),
    { revalidateOnFocus: false, dedupingInterval: 15000 }
  );

  // Live Floors & Tables
  const { data: liveFloorPlan, isLoading: isFloorPlanLoading } = useSWR<{
    posFloorPlan: { floors: PosFloor[]; tables: PosTable[] };
  }>(
    hasOutlet && loadFloorPlan ? ['pos_floor_plan', outletId] : null,
    () => graphqlRequest(GET_POS_FLOOR_PLAN_QUERY),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  // Live Active Orders
  const { data: liveOrdersData } = useSWR<{ posOrders: PosOrder[] }>(
    hasOutlet && loadOrders ? ['pos_orders', outletId] : null,
    () => graphqlRequest(GET_POS_ORDERS_QUERY, { includeSettled: false }),
    { revalidateOnFocus: false, dedupingInterval: 5000 }
  );

  // Live Active KOTs
  const { data: liveKotsData } = useSWR<{ posKots: PosKotTicket[] }>(
    hasOutlet && loadKots ? ['pos_kots', outletId] : null,
    () => graphqlRequest(GET_POS_KOTS_QUERY, { includeDispatched: false }),
    { revalidateOnFocus: false, dedupingInterval: 5000 }
  );

  const categories: PosMenuCategory[] = useMemo(() => liveMenu?.posMenu?.categories ?? [], [liveMenu]);
  const menuItems: PosMenuItem[] = useMemo(() => liveMenu?.posMenu?.items ?? [], [liveMenu]);
  const floors: PosFloor[] = useMemo(() => liveFloorPlan?.posFloorPlan?.floors ?? [], [liveFloorPlan]);
  const tables: PosTable[] = useMemo(() => liveFloorPlan?.posFloorPlan?.tables ?? [], [liveFloorPlan]);
  const orders: PosOrder[] = useMemo(() => liveOrdersData?.posOrders ?? [], [liveOrdersData]);
  const kots: PosKotTicket[] = useMemo(() => liveKotsData?.posKots ?? [], [liveKotsData]);

  // Active Terminal Cart State
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [orderChannel, setOrderChannel] = useState<OrderChannel>('DINE_IN');
  const [rawSelectedTableNumber, setSelectedTableNumber] = useState<string>('');
  const [rawSelectedRoomNumber, setSelectedRoomNumber] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [prevOutletId, setPrevOutletId] = useState(outletId);
  if (outletId !== prevOutletId) {
    setPrevOutletId(outletId);
    setCart([]);
    setSelectedTableNumber('');
    setSelectedRoomNumber('');
    setOrderNotes('');
  }

  const selectedTableNumber = useMemo(() => {
    if (tables.length === 0) return rawSelectedTableNumber;
    return tables.some(t => t.tableNumber === rawSelectedTableNumber)
      ? rawSelectedTableNumber
      : tables[0].tableNumber;
  }, [tables, rawSelectedTableNumber]);

  const selectedRoomNumber = useMemo(() => {
    if (inHouseGuests.length === 0) return rawSelectedRoomNumber;
    return inHouseGuests.some(g => g.roomNumber === rawSelectedRoomNumber)
      ? rawSelectedRoomNumber
      : inHouseGuests[0].roomNumber;
  }, [inHouseGuests, rawSelectedRoomNumber]);

  const selectedGuest = useMemo(
    () => inHouseGuests.find(g => g.roomNumber === selectedRoomNumber) || null,
    [inHouseGuests, selectedRoomNumber]
  );

  // Cart Calculations (live preview; authoritative calculation happens on server)
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const cartTax = useMemo(
    () =>
      Math.round(
        cart.reduce((sum, item) => sum + (item.price * item.quantity * (item.taxRate ?? 5)) / 100, 0) * 100
      ) / 100,
    [cart]
  );

  const cartGrandTotal = useMemo(
    () => Math.round((cartSubtotal + cartTax) * 100) / 100,
    [cartSubtotal, cartTax]
  );

  // ─── CART ACTIONS ───────────────────────────────────────────────────────────

  const addToCart = useCallback((item: PosMenuItem) => {
    if (!item.isAvailable) return;
    setCart(prev => {
      const existing = prev.find(c => c.menuItemId === item.id);
      if (existing) {
        return prev.map(c => (c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          id: `${item.id}_${Date.now()}`,
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity: 1,
          taxRate: item.taxRate,
          itemType: item.itemType,
          station: item.station,
        },
      ];
    });
  }, []);

  const updateCartItemQty = useCallback((menuItemId: number, delta: number) => {
    setCart(prev =>
      prev
        .map(c => (c.menuItemId === menuItemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter(c => c.quantity > 0)
    );
  }, []);

  const updateCartItemNotes = useCallback((menuItemId: number, notes: string) => {
    setCart(prev => prev.map(c => (c.menuItemId === menuItemId ? { ...c, notes } : c)));
  }, []);

  const removeFromCart = useCallback((menuItemId: number) => {
    setCart(prev => prev.filter(c => c.menuItemId !== menuItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setOrderNotes('');
  }, []);

  // ─── FIRE KOT TO BACKEND ────────────────────────────────────────────────────

  const fireKot = useCallback(
    async (options?: FireKotOptions): Promise<PosOrder | null> => {
      if (cart.length === 0) return null;

      const effectiveChannel = options?.channel ?? orderChannel;
      const effectiveTableNumber = options?.tableNumber ?? selectedTableNumber;
      const targetTable =
        effectiveChannel === 'DINE_IN'
          ? tables.find(t => t.tableNumber === effectiveTableNumber)
          : undefined;

      let reservationId = options?.reservationId ?? null;
      let roomNumber = options?.roomNumber ?? null;
      let guestName = options?.guestName ?? null;
      let guestPhone = options?.guestPhone ?? null;

      if (effectiveChannel === 'ROOM_SERVICE') {
        const roomNo = options?.roomNumber ?? selectedRoomNumber;
        const guest = inHouseGuests.find(g => g.roomNumber === roomNo) || selectedGuest;
        reservationId = reservationId ?? guest?.reservationId ?? null;
        roomNumber = roomNo;
        guestName = guestName ?? guest?.guestName ?? null;
        guestPhone = guestPhone ?? guest?.phone ?? null;
      }

      const res = await graphqlRequest<{ firePosOrder: PosOrder }>(FIRE_POS_ORDER_MUTATION, {
        input: {
          channel: effectiveChannel,
          items: cart.map(c => ({
            menuItemId: c.menuItemId,
            quantity: c.quantity,
            notes: c.notes || null,
          })),
          tableId: targetTable?.id ?? null,
          reservationId,
          roomNumber,
          guestName,
          guestPhone,
          seatedGuests: options?.seatedGuests ?? null,
          notes: options?.notes ?? (orderNotes.trim() || null),
        },
      });

      audioAlert.playNewOrderChime();
      clearCart();
      await Promise.all([
        mutate(['pos_orders', outletId]),
        mutate(['pos_kots', outletId]),
        mutate(['pos_floor_plan', outletId]),
      ]);
      return res.firePosOrder;
    },
    [
      cart,
      clearCart,
      inHouseGuests,
      mutate,
      orderChannel,
      orderNotes,
      outletId,
      selectedGuest,
      selectedRoomNumber,
      selectedTableNumber,
      tables,
    ]
  );

  // ─── KDS STATUS MANAGEMENT ──────────────────────────────────────────────────

  const updateKotStatus = useCallback(
    async (kotId: number, nextStatus: KotStatus) => {
      await graphqlRequest(UPDATE_POS_KOT_STATUS_MUTATION, { kotId, status: nextStatus });
      if (nextStatus === 'READY') {
        audioAlert.playOrderReadyChime();
      }
      await Promise.all([mutate(['pos_kots', outletId]), mutate(['pos_orders', outletId])]);
    },
    [mutate, outletId]
  );

  // ─── BILLING & SETTLEMENT ───────────────────────────────────────────────────

  const settleOrder = useCallback(
    async (
      orderId: number,
      method: PaymentMethod,
      _tableNum?: string,
      referenceNumber?: string,
      discountAmount = 0
    ): Promise<PosOrder> => {
      const res = await graphqlRequest<{ settlePosOrder: PosOrder }>(SETTLE_POS_ORDER_MUTATION, {
        input: {
          orderId,
          paymentMethod: method,
          referenceNumber: referenceNumber || null,
          discountAmount,
        },
      });
      await Promise.all([
        mutate(['pos_orders', outletId]),
        mutate(['pos_floor_plan', outletId]),
        mutate(['pos_in_house_guests', outletId, todayIso]),
      ]);
      return res.settlePosOrder;
    },
    [mutate, outletId, todayIso]
  );

  // ─── MENU CRUD & S3 IMAGE UPLOAD ────────────────────────────────────────────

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
      if (file.type === 'image/webp' && file.size <= 300 * 1024) return file;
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
        if (!webpBlob || webpBlob.type !== 'image/webp') return file;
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
      if (webpFile.size > 5 * 1024 * 1024) {
        throw new Error('Menu image must be 5 MB or smaller.');
      }
      const res = await graphqlRequest<{
        createPosMenuImageUploadUrl: { uploadUrl: string; publicUrl: string };
      }>(CREATE_POS_MENU_IMAGE_UPLOAD_URL_MUTATION, {
        filename: webpFile.name,
        contentType: webpFile.type || 'image/webp',
        contentLength: webpFile.size,
      });
      const { uploadUrl, publicUrl } = res.createPosMenuImageUploadUrl;
      const putResp = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': webpFile.type || 'image/webp' },
        body: webpFile,
      });
      if (!putResp.ok) throw new Error(`Image upload failed (${putResp.status})`);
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
