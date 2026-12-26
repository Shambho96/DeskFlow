import React, { useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import useSWR, { useSWRConfig } from 'swr';
import {
  Search,
  Plus,
  Minus,
  ShoppingBag,
  CheckCircle2,
  Building2,
  Flame,
  ArrowRight,
  BedDouble,
  X,
  UtensilsCrossed,
} from 'lucide-react';
import { usePos } from '../../hooks/usePos';
import { usePosRealtime } from '../../hooks/usePosRealtime';
import { graphqlRequest } from '../../lib/graphql';
import {
  CONFIRM_GUEST_QR_ORDER_RECEIVED_MUTATION,
  GET_GUEST_QR_MENU_QUERY,
  PLACE_GUEST_QR_ORDER_MUTATION,
} from '../../lib/posGraphql';
import type { PosMenuCategory, PosMenuItem, PosOrder } from '../../types/pos';
import { DietaryDot } from './PosTerminalPage';

interface GuestQrMenuResp {
  guestQrMenu: {
    outletId: number;
    reservationId: number;
    roomNumber: string;
    guestName: string;
    categories: PosMenuCategory[];
    items: PosMenuItem[];
    activeOrders: PosOrder[];
  };
}

function getOrderTrackerStep(
  status: string,
  guestReceivedAt?: string
): {
  step: 1 | 2 | 3 | 4 | 5;
  message: string;
} {
  if (guestReceivedAt) {
    return {
      step: 5,
      message: 'Delivered & confirmed received. Enjoy your meal!',
    };
  }
  if (status === 'PREPARING') {
    return {
      step: 2,
      message: 'Kitchen accepted your order and is cooking now.',
    };
  }
  if (status === 'READY') {
    return {
      step: 3,
      message: 'Dishes are ready! Service runner is picking up your order.',
    };
  }
  if (status === 'SERVED' || status === 'BILLED') {
    return {
      step: 4,
      message: 'On the way to your room! Tap below once delivered.',
    };
  }
  return {
    step: 1,
    message: 'Order sent to kitchen. Waiting for chef acceptance...',
  };
}

export const GuestSelfOrderPage: React.FC = () => {
  const { token } = useParams<{ token?: string }>();
  const [searchParams] = useSearchParams();
  const { mutate } = useSWRConfig();
  const roomParam = searchParams.get('room') || '302';
  const tableParam = searchParams.get('table');

  const { data: qrData, error: qrError } = useSWR<GuestQrMenuResp>(
    token ? ['guest_qr_menu', token] : null,
    () => graphqlRequest<GuestQrMenuResp>(GET_GUEST_QR_MENU_QUERY, { token }),
    { revalidateOnFocus: true, refreshInterval: 15000 }
  );

  const qrOutletId = qrData?.guestQrMenu?.outletId ?? 0;
  usePosRealtime(
    qrOutletId,
    Boolean(token && qrOutletId),
    () => {
      if (token) {
        void mutate(['guest_qr_menu', token]);
      }
    },
    token
  );

  const {
    categories: posCategories,
    menuItems: posMenuItems,
    inHouseGuests,
    cart,
    addToCart,
    updateCartItemQty,
    clearCart,
    cartSubtotal,
    cartTax,
    cartGrandTotal,
    fireKot,
    setOrderChannel,
    setSelectedRoomNumber,
    setSelectedTableNumber,
  } = usePos({
    inHouse: !token,
    menu: !token,
    floorPlan: false,
    orders: false,
    kots: false,
    realtime: false,
  });

  const categories = useMemo(
    () => (token ? (qrData?.guestQrMenu?.categories ?? []) : posCategories),
    [token, qrData, posCategories]
  );
  const menuItems = useMemo(
    () => (token ? (qrData?.guestQrMenu?.items ?? []) : posMenuItems),
    [token, qrData, posMenuItems]
  );
  const displayRoom = token ? (qrData?.guestQrMenu?.roomNumber ?? 'Room') : roomParam;

  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<'ALL' | 'VEG' | 'NON_VEG'>('ALL');
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [cookingNotes, setCookingNotes] = useState('');
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [confirmReceiveOrder, setConfirmReceiveOrder] = useState<PosOrder | null>(null);
  const [isConfirmingReceive, setIsConfirmingReceive] = useState(false);

  const activeGuestOrders: PosOrder[] = useMemo(
    () => (token ? (qrData?.guestQrMenu?.activeOrders ?? []) : []),
    [token, qrData]
  );

  const effectiveCategoryId = useMemo(() => {
    if (categories.length === 0) return 0;
    if (activeCategoryId && categories.some(c => c.id === activeCategoryId)) {
      return activeCategoryId;
    }
    return categories[0].id;
  }, [categories, activeCategoryId]);

  // Match in-house guest profile if room specified
  const guestInfo = useMemo(() => {
    if (token && qrData?.guestQrMenu) {
      return {
        guestName: qrData.guestQrMenu.guestName,
        roomNumber: qrData.guestQrMenu.roomNumber,
        tags: [] as string[],
      };
    }
    return inHouseGuests.find(g => g.roomNumber === roomParam) || null;
  }, [inHouseGuests, roomParam, token, qrData]);

  const filteredItems = useMemo(() => {
    return menuItems.filter(item => {
      if (!item.isAvailable) return false; // Guests never see 86 items
      if (effectiveCategoryId && item.categoryId !== effectiveCategoryId) return false;
      if (dietaryFilter === 'VEG' && item.itemType !== 'VEG') return false;
      if (dietaryFilter === 'NON_VEG' && item.itemType !== 'NON_VEG') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
      }
      return true;
    });
  }, [menuItems, effectiveCategoryId, dietaryFilter, searchQuery]);

  const handlePlaceOrder = async () => {
    if (cart.length === 0 || isPlacingOrder) return;
    setOrderError(null);
    setIsPlacingOrder(true);
    try {
      if (token) {
        await graphqlRequest<{ placeGuestQrOrder: { id: number } }>(
          PLACE_GUEST_QR_ORDER_MUTATION,
          {
            token,
            items: cart.map(c => ({
              menuItemId: c.menuItemId,
              quantity: c.quantity,
              notes: c.notes || null,
            })),
            notes: cookingNotes.trim() || null,
          }
        );
        clearCart();
        setCookingNotes('');
        await mutate(['guest_qr_menu', token]);
      } else {
        if (tableParam) {
          setOrderChannel('GUEST_QR');
          setSelectedTableNumber(tableParam);
        } else {
          setOrderChannel('ROOM_SERVICE');
          setSelectedRoomNumber(roomParam);
        }

        await fireKot(
          tableParam
            ? { channel: 'GUEST_QR', tableNumber: tableParam, notes: cookingNotes.trim() || undefined }
            : { channel: 'ROOM_SERVICE', roomNumber: roomParam, notes: cookingNotes.trim() || undefined }
        );
      }
      setIsCheckoutModalOpen(false);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to place order. Please try again.');
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const handleConfirmOrderReceived = async () => {
    if (!token || !confirmReceiveOrder || isConfirmingReceive) return;
    setOrderError(null);
    setIsConfirmingReceive(true);
    try {
      await graphqlRequest(CONFIRM_GUEST_QR_ORDER_RECEIVED_MUTATION, {
        token,
        orderId: confirmReceiveOrder.id,
      });
      setConfirmReceiveOrder(null);
      await mutate(['guest_qr_menu', token]);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to confirm delivery. Please try again.');
    } finally {
      setIsConfirmingReceive(false);
    }
  };

  if (token && qrError && !qrData) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white font-sans flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center space-y-3 shadow-2xl">
          <h1 className="text-base font-bold text-white">Self-Order Link Unavailable</h1>
          <p className="text-xs text-zinc-400">
            {qrError instanceof Error
              ? qrError.message
              : 'This room ordering link is invalid, expired, or your stay has been checked out.'}
          </p>
          <button
            type="button"
            onClick={() => void mutate(['guest_qr_menu', token])}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white hover:opacity-90 cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans flex flex-col items-center">
      {/* Responsive Dining Container */}
      <div className="w-full max-w-3xl bg-zinc-900 min-h-screen flex flex-col shadow-2xl relative border-x border-zinc-800 pb-24">
        {/* ─── BRAND HERO HEADER ────────────────────────────────────────────── */}
        <div className="p-5 bg-gradient-to-b from-zinc-800 to-zinc-900 border-b border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--primary)]/20 text-[var(--primary)] border border-[var(--primary)]/30 flex items-center justify-center p-1.5 shrink-0">
                <img
                  src="/deskfloow-logo.png"
                  alt="DeskFloow Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-sm font-black tracking-tight uppercase text-white">
                  DeskFloow Resort &bull; Dining
                </h1>
                <p className="text-[10px] text-zinc-400">In-Room &amp; Poolside Guest Service</p>
              </div>
            </div>

            {/* Room / Table Badge */}
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 text-xs font-bold">
              <BedDouble className="w-3.5 h-3.5" />
              <span>{tableParam ? `Table ${tableParam}` : `Room ${displayRoom}`}</span>
            </div>
          </div>

          {/* Guest Personalized Greeting */}
          {guestInfo && (
            <div className="p-3 rounded-xl bg-zinc-800/80 border border-zinc-700/80 flex items-center justify-between text-xs">
              <div>
                <p className="text-zinc-400 text-[10px]">Welcome,</p>
                <p className="font-bold text-white text-xs">{guestInfo.guestName}</p>
              </div>
              <div className="flex items-center gap-1 flex-wrap justify-end">
                {guestInfo.tags.map(t => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded text-[9px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase tracking-wider"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Search Bar */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-xs">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search dishes (e.g. Naan, Biryani, Chai)..."
              className="w-full bg-transparent text-white placeholder:text-zinc-500 outline-none text-xs"
            />
          </div>

          {/* Dietary Filter Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDietaryFilter('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                dietaryFilter === 'ALL' ? 'bg-white text-zinc-950 font-black' : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setDietaryFilter('VEG')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                dietaryFilter === 'VEG'
                  ? 'bg-emerald-500 text-zinc-950 font-black'
                  : 'bg-zinc-800 text-emerald-400 border border-emerald-500/30'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Pure Veg
            </button>
            <button
              type="button"
              onClick={() => setDietaryFilter('NON_VEG')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                dietaryFilter === 'NON_VEG'
                  ? 'bg-rose-500 text-white font-black'
                  : 'bg-zinc-800 text-rose-400 border border-rose-500/30'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              Non-Veg
            </button>
          </div>
        </div>

        {/* ─── CATEGORY HORIZONTAL BAR ────────────────────────────────────────── */}
        <div className="px-4 py-2.5 bg-zinc-900/90 border-b border-zinc-800 sticky top-0 z-30 flex items-center gap-2 overflow-x-auto scrollbar-none">
          {categories.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategoryId(cat.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                effectiveCategoryId === cat.id
                  ? 'bg-[var(--primary)] text-white shadow-md shadow-purple-950/40'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* ─── LIVE KDS ORDER TRACKER (REAL STATUS & ORDERED ITEMS) ─────────── */}
        {activeGuestOrders.length > 0 && (
          <div className="px-4 pt-4 space-y-3">
            {activeGuestOrders.map(ord => {
              const tracker = getOrderTrackerStep(ord.status, ord.guestReceivedAt);
              const canConfirmReceive =
                Boolean(token) &&
                !ord.guestReceivedAt &&
                (ord.status === 'SERVED' || ord.status === 'BILLED');
              return (
                <div
                  key={ord.id}
                  className="p-4 rounded-xl bg-gradient-to-r from-purple-950/70 to-zinc-900 border border-purple-500/40 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                      <Flame className="w-4 h-4 text-purple-400" />
                      Order #{ord.orderNumber}
                    </span>
                    <span className="text-xs font-black text-white tabular-nums">
                      ₹{ord.grandTotal.toFixed(2)}
                    </span>
                  </div>

                  {/* Ordered Items List */}
                  <div className="space-y-1 bg-black/25 rounded-lg p-2.5 border border-white/10 text-xs">
                    {ord.items.map(it => (
                      <div key={it.id} className="flex items-center justify-between gap-2 text-zinc-200">
                        <span className="truncate font-semibold">
                          {it.quantity}x {it.itemName}
                        </span>
                        <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                          ₹{it.totalAmount.toFixed(0)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Real 5-Step KDS + Guest Confirmation Progress */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-center text-[11px] font-bold">
                    <div
                      className={`p-1.5 rounded-lg border ${
                        tracker.step >= 1
                          ? 'bg-purple-500/25 text-purple-200 border-purple-500/50'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      1. Placed
                    </div>
                    <div
                      className={`p-1.5 rounded-lg border ${
                        tracker.step >= 2
                          ? 'bg-amber-500/25 text-amber-200 border-amber-500/50'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      2. Accepted
                    </div>
                    <div
                      className={`p-1.5 rounded-lg border ${
                        tracker.step >= 3
                          ? 'bg-sky-500/25 text-sky-200 border-sky-500/50'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      3. Ready
                    </div>
                    <div
                      className={`p-1.5 rounded-lg border ${
                        tracker.step >= 4
                          ? 'bg-indigo-500/25 text-indigo-200 border-indigo-500/50'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      4. On Way
                    </div>
                    <div
                      className={`p-1.5 rounded-lg border ${
                        tracker.step >= 5
                          ? 'bg-emerald-500/25 text-emerald-200 border-emerald-500/50'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      5. Received
                    </div>
                  </div>

                  <p className="text-[11px] text-zinc-300 text-center font-medium">
                    {tracker.message}
                  </p>

                  {canConfirmReceive && (
                    <button
                      type="button"
                      onClick={() => setConfirmReceiveOrder(ord)}
                      className="w-full py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirm Order Received</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ─── DISHES GRID (WITH PHOTOS) ────────────────────────────────────── */}
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredItems.map(item => {
            const inCart = cart.find(c => c.menuItemId === item.id);
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-zinc-700 transition-colors flex items-stretch justify-between gap-3.5 shadow-xs"
              >
                <div className="flex-1 min-w-0 flex flex-col justify-between space-y-1.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <DietaryDot type={item.itemType} />
                      <span className="text-[10px] text-zinc-400 font-semibold">{item.prepTimeMinutes}m</span>
                    </div>

                    <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <p className="text-sm font-black text-white tabular-nums pt-1">₹{item.price}</p>
                </div>

                {/* Dish Photo + Add / Stepper Overlay */}
                <div className="relative w-28 shrink-0 flex flex-col items-center">
                  <div className="w-28 h-24 rounded-lg overflow-hidden bg-zinc-800 border border-zinc-700/70">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600">
                        <UtensilsCrossed className="w-6 h-6 opacity-50" />
                      </div>
                    )}
                  </div>

                  <div className="-mt-3.5 z-10">
                    {inCart ? (
                      <div className="flex items-center gap-2 bg-[var(--primary)] text-white px-2.5 py-1 rounded-lg font-bold text-xs shadow-lg border border-white/15">
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(item.id, -1)}
                          className="hover:scale-125 transition-transform cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-4 text-center tabular-nums">{inCart.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(item.id, 1)}
                          className="hover:scale-125 transition-transform cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(item)}
                        className="px-4 py-1 rounded-lg text-xs font-bold bg-zinc-900 hover:bg-[var(--primary)] text-purple-300 hover:text-white border border-[var(--primary)]/50 shadow-lg cursor-pointer active:scale-95 transition-all"
                      >
                        + Add
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ─── FLOATING BOTTOM CART BAR ───────────────────────────────────────── */}
        {cart.length > 0 && (
          <div className="fixed bottom-4 left-0 right-0 z-40 px-4 flex justify-center">
            <div
              onClick={() => setIsCheckoutModalOpen(true)}
              className="w-full max-w-3xl bg-[var(--primary)] text-white p-3.5 rounded-2xl shadow-2xl shadow-purple-950/60 flex items-center justify-between cursor-pointer active:scale-98 transition-transform font-bold text-xs"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-black/25 text-white flex items-center justify-center text-xs font-black">
                  {cart.reduce((sum, i) => sum + i.quantity, 0)}
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-wide">View Order Ticket</p>
                  <p className="text-[10px] text-purple-100">₹{cartGrandTotal.toFixed(2)} total &bull; Room {displayRoom}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-black">
                <span>Review &amp; Send</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>
        )}

        {/* ─── CHECKOUT SLIDE-UP MODAL ────────────────────────────────────────── */}
        {isCheckoutModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden shadow-2xl animate-in slide-in-from-bottom-5">
              <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-850">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-purple-400" />
                  <h3 className="text-sm font-bold text-white">Review In-Room Dining Order</h3>
                </div>
                <button
                  onClick={() => setIsCheckoutModalOpen(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                {/* Destination */}
                <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-purple-400" />
                    <div>
                      <p className="font-bold text-white">Delivering to Room {displayRoom}</p>
                      <p className="text-[10px] text-purple-300">
                        {guestInfo ? guestInfo.guestName : 'Verified In-House Stay'}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold">
                    PMS Verified
                  </span>
                </div>

                {/* Items */}
                <div className="space-y-2.5">
                  <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                    Dishes Selected
                  </span>
                  {cart.map(item => (
                    <div key={item.id} className="flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2">
                        <DietaryDot type={item.itemType} />
                        <span className="text-white font-medium">
                          {item.quantity}x {item.name}
                        </span>
                      </div>
                      <span className="font-bold text-white">₹{item.price * item.quantity}</span>
                    </div>
                  ))}
                </div>

                {/* Cooking Instructions */}
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Special Cooking Instructions
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Extra spicy, no onions, please send extra cutlery..."
                    value={cookingNotes}
                    onChange={e => setCookingNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white placeholder:text-zinc-500 outline-none"
                  />
                </div>

                {/* Calculation */}
                <div className="p-3 rounded-xl bg-zinc-800/60 border border-zinc-700 space-y-1.5 text-xs">
                  <div className="flex justify-between text-zinc-400">
                    <span>Subtotal</span>
                    <span>₹{cartSubtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>GST (5%)</span>
                    <span>₹{cartTax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-black text-sm text-white pt-1 border-t border-zinc-700">
                    <span>Total Amount</span>
                    <span className="text-[var(--primary)] font-black">₹{cartGrandTotal.toFixed(2)}</span>
                  </div>
                </div>

                {/* Billing Choice Note */}
                <div className="p-3 rounded-xl bg-zinc-800 border border-zinc-700 text-[11px] text-zinc-400 space-y-1">
                  <p className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Auto-Billed to Room Folio</span>
                  </p>
                  <p>
                    No advance payment required. This ₹{cartGrandTotal.toFixed(2)} charge will be seamlessly added to Room {displayRoom}'s checkout folio invoice.
                  </p>
                </div>

                {orderError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
                    {orderError}
                  </div>
                )}
              </div>

              {/* Action */}
              <div className="p-4 border-t border-zinc-800 bg-zinc-850">
                <button
                  type="button"
                  disabled={isPlacingOrder}
                  onClick={handlePlaceOrder}
                  className="w-full py-3.5 rounded-xl text-xs font-black bg-[var(--primary)] hover:opacity-90 disabled:opacity-60 text-white shadow-xl shadow-purple-950/50 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed active:scale-98"
                >
                  <Flame className="w-4 h-4" />
                  <span>
                    {isPlacingOrder
                      ? 'Placing Order...'
                      : `Confirm • Place Order Now (₹${cartGrandTotal.toFixed(2)})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─── CONFIRM ORDER RECEIVED DIALOG ──────────────────────────────────── */}
        {confirmReceiveOrder && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Confirm Order Delivery</h3>
                  <p className="text-[11px] text-zinc-400">
                    Order #{confirmReceiveOrder.orderNumber} &bull; Room {displayRoom}
                  </p>
                </div>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed">
                Have you received all {confirmReceiveOrder.items.reduce((s, i) => s + i.quantity, 0)} item(s) at your room?
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmReceiveOrder(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:bg-zinc-800 cursor-pointer"
                >
                  Not Yet
                </button>
                <button
                  type="button"
                  disabled={isConfirmingReceive}
                  onClick={() => void handleConfirmOrderReceived()}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {isConfirmingReceive ? 'Confirming...' : 'Yes, Order Received'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
