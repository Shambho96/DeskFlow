import React, { useState, useMemo } from 'react';
import { Building2, Save, CheckCircle2, Clock, MapPin, Receipt, Phone, Mail, Globe } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { TimePicker } from '../ui/TimePicker';
import { useUser } from '../../hooks/useUser';
import { useOutlets } from '../../hooks/useOutlets';
import { useBookingPolicy } from '../../hooks/useBookingPolicy';
import { useTaxRules, updateTaxConfigApi } from '../../hooks/useTaxRules';

interface PropertyProfileConfig {
  hotelName: string;
  legalEntity: string;
  gstin: string;
  pan: string;
  invoicePrefix: string;
  startingNumber: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  checkInTime: string;
  checkOutTime: string;
  turnoverBufferMinutes: number;
}

function getDefaultPropertyProfile(outlet?: { id: number; name: string; city?: string; phone?: string | null }): PropertyProfileConfig {
  const isKolhapur = outlet?.id === 2 || (outlet?.city || '').toLowerCase().includes('kolhapur');
  if (isKolhapur) {
    return {
      hotelName: outlet?.name || 'Taj - Kolhapur',
      legalEntity: 'Taj Hospitality Kolhapur Pvt Ltd',
      gstin: '27DEMO4160K1Z5',
      pan: 'DEMOT4160K',
      invoicePrefix: 'INV-KLP-2026-',
      startingNumber: '1001',
      email: 'frontdesk.kolhapur@tajhotel.demo',
      phone: outlet?.phone || '+91 231 265 0100',
      website: 'https://tajkolhapur.deskfloow.demo',
      address: 'Plot 14, Rankala Lake Road, Shahupuri',
      city: outlet?.city || 'Kolhapur',
      state: 'Maharashtra',
      pincode: '416001',
      checkInTime: '12:00',
      checkOutTime: '11:00',
      turnoverBufferMinutes: 30,
    };
  }
  return {
    hotelName: outlet?.name || 'Taj- Mumbai',
    legalEntity: 'Taj Hospitality India Pvt Ltd',
    gstin: '27DEMO4000M1Z8',
    pan: 'DEMOT4000M',
    invoicePrefix: 'INV-MUM-2026-',
    startingNumber: '1001',
    email: 'frontdesk.mumbai@tajhotel.demo',
    phone: outlet?.phone || '+91 85304 71572',
    website: 'https://tajmumbai.deskfloow.demo',
    address: 'Apollo Bunder, Colaba Seaface',
    city: outlet?.city || 'Mumbai',
    state: 'Maharashtra',
    pincode: '400001',
    checkInTime: '12:00',
    checkOutTime: '11:00',
    turnoverBufferMinutes: 30,
  };
}

export const PropertyProfileTab: React.FC = () => {
  const { user } = useUser();
  const { outlets } = useOutlets(Boolean(user));
  const { policy: bookingPolicy, updateBookingPolicy } = useBookingPolicy(Boolean(user));
  const { taxSettings, taxRules, refreshTaxRules } = useTaxRules(Boolean(user));
  const activeOutlet = useMemo(
    () => outlets.find(o => o.id === Number(user?.active_outlet_id)),
    [outlets, user?.active_outlet_id]
  );
  const outletId = activeOutlet?.id || Number(user?.active_outlet_id) || 1;
  const storageKey = `deskfloow_settings_property_v1_outlet_${outletId}`;

  const loadConfig = (): PropertyProfileConfig => {
    const defaults = getDefaultPropertyProfile(activeOutlet);
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
    } catch {
      return defaults;
    }
  };

  const [config, setConfig] = useState<PropertyProfileConfig>(() => loadConfig());
  const {
    hotelName,
    legalEntity,
    gstin,
    pan,
    invoicePrefix,
    startingNumber,
    email,
    phone,
    website,
    address,
    city,
    state,
    pincode,
    checkInTime,
    checkOutTime,
    turnoverBufferMinutes,
  } = config;
  const setHotelName = (v: string) => setConfig(prev => ({ ...prev, hotelName: v }));
  const setLegalEntity = (v: string) => setConfig(prev => ({ ...prev, legalEntity: v }));
  const setGstin = (v: string) => setConfig(prev => ({ ...prev, gstin: v }));
  const setPan = (v: string) => setConfig(prev => ({ ...prev, pan: v }));
  const setInvoicePrefix = (v: string) => setConfig(prev => ({ ...prev, invoicePrefix: v }));
  const setStartingNumber = (v: string) => setConfig(prev => ({ ...prev, startingNumber: v }));
  const setEmail = (v: string) => setConfig(prev => ({ ...prev, email: v }));
  const setPhone = (v: string) => setConfig(prev => ({ ...prev, phone: v }));
  const setWebsite = (v: string) => setConfig(prev => ({ ...prev, website: v }));
  const setAddress = (v: string) => setConfig(prev => ({ ...prev, address: v }));
  const setCity = (v: string) => setConfig(prev => ({ ...prev, city: v }));
  const setState = (v: string) => setConfig(prev => ({ ...prev, state: v }));
  const setPincode = (v: string) => setConfig(prev => ({ ...prev, pincode: v }));
  const setCheckInTime = (v: string) => setConfig(prev => ({ ...prev, checkInTime: v }));
  const setCheckOutTime = (v: string) => setConfig(prev => ({ ...prev, checkOutTime: v }));
  const setTurnoverBufferMinutes = (v: number) =>
    setConfig(prev => ({ ...prev, turnoverBufferMinutes: Math.max(0, Math.min(360, Number.isFinite(v) ? v : 0)) }));
  const [isSaved, setIsSaved] = useState(false);

  const outletSyncKey = `${outletId}:${activeOutlet?.name ?? ''}:${activeOutlet?.city ?? ''}:${bookingPolicy.defaultCheckInTime}:${bookingPolicy.defaultCheckOutTime}:${bookingPolicy.turnoverBufferMinutes}:${taxSettings?.gstin ?? ''}:${taxSettings?.legalName ?? ''}:${taxSettings?.stateName ?? ''}`;
  const [prevOutletSyncKey, setPrevOutletSyncKey] = useState(outletSyncKey);
  if (outletSyncKey !== prevOutletSyncKey) {
    setPrevOutletSyncKey(outletSyncKey);
    const loaded = loadConfig();
    setConfig({
      ...loaded,
      legalEntity: taxSettings?.legalName || loaded.legalEntity,
      gstin: taxSettings?.gstin || loaded.gstin,
      state: taxSettings?.stateName || loaded.state,
      checkInTime: bookingPolicy.defaultCheckInTime || loaded.checkInTime,
      checkOutTime: bookingPolicy.defaultCheckOutTime || loaded.checkOutTime,
      turnoverBufferMinutes: bookingPolicy.turnoverBufferMinutes ?? loaded.turnoverBufferMinutes,
    });
  }

  const [earlyCheckinGraceMins, setEarlyCheckinGraceMins] = useState(60);
  const [earlyCheckinFee, setEarlyCheckinFee] = useState(0);
  const [lateCheckoutGraceMins, setLateCheckoutGraceMins] = useState(60);
  const [lateCheckoutFee, setLateCheckoutFee] = useState(0);
  const [freeCancelHoursBefore, setFreeCancelHoursBefore] = useState(24);
  const [cancelPenaltyType, setCancelPenaltyType] = useState('NONE');
  const [cancelPenaltyValue, setCancelPenaltyValue] = useState(0);
  const [syncedPolicyKey, setSyncedPolicyKey] = useState('');
  const livePolicyKey = `${bookingPolicy.earlyCheckinGraceMins}:${bookingPolicy.earlyCheckinFee}:${bookingPolicy.lateCheckoutGraceMins}:${bookingPolicy.lateCheckoutFee}:${bookingPolicy.freeCancelHoursBefore}:${bookingPolicy.cancelPenaltyType}:${bookingPolicy.cancelPenaltyValue}`;
  if (livePolicyKey !== syncedPolicyKey) {
    setSyncedPolicyKey(livePolicyKey);
    setEarlyCheckinGraceMins(bookingPolicy.earlyCheckinGraceMins ?? 60);
    setEarlyCheckinFee(bookingPolicy.earlyCheckinFee ?? 0);
    setLateCheckoutGraceMins(bookingPolicy.lateCheckoutGraceMins ?? 60);
    setLateCheckoutFee(bookingPolicy.lateCheckoutFee ?? 0);
    setFreeCancelHoursBefore(bookingPolicy.freeCancelHoursBefore ?? 24);
    setCancelPenaltyType(bookingPolicy.cancelPenaltyType ?? 'NONE');
    setCancelPenaltyValue(bookingPolicy.cancelPenaltyValue ?? 0);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: PropertyProfileConfig = {
      hotelName,
      legalEntity,
      gstin,
      pan,
      invoicePrefix,
      startingNumber,
      email,
      phone,
      website,
      address,
      city,
      state,
      pincode,
      checkInTime,
      checkOutTime,
      turnoverBufferMinutes,
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
    try {
      await updateBookingPolicy({
        defaultCheckInTime: checkInTime,
        defaultCheckOutTime: checkOutTime,
        turnoverBufferMinutes,
        earlyCheckinGraceMins,
        earlyCheckinFee,
        lateCheckoutGraceMins,
        lateCheckoutFee,
        freeCancelHoursBefore,
        cancelPenaltyType,
        cancelPenaltyValue,
      });
    } catch {
      // keep local fallback if policy save fails
    }
    try {
      await updateTaxConfigApi({
        gstin: gstin.trim().toUpperCase() || null,
        legalName: legalEntity.trim() || null,
        stateName: state.trim() || null,
        isSpecifiedPremises: taxSettings?.isSpecifiedPremises ?? false,
        showCgstSgstSplit: taxSettings?.showCgstSgstSplit ?? true,
        isTaxInclusive: taxSettings?.isTaxInclusive ?? false,
        rules: taxRules.map(r => ({
          chargeCategory: r.chargeCategory,
          minAmount: r.minAmount ?? null,
          maxAmount: r.maxAmount ?? null,
          gstRate: r.gstRate,
          sacCode: r.sacCode ?? null,
          description: r.description ?? null,
          isActive: r.isActive,
        })),
      });
      await refreshTaxRules();
    } catch {
      // keep local fallback if tax identity save fails
    }
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
        <div>
          <h2 className="text-lg font-bold text-[var(--foreground)] tracking-tight flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[var(--primary)]" />
            Property Identity &amp; Tax Configuration
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Configure legal business details, GSTIN, invoice prefix, contact information, and operational check-in pacing.
          </p>
        </div>
        {isSaved && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> Changes Saved
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card 1: Legal Entity & Branding */}
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--muted)]/20">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[var(--foreground)]">
              <Building2 className="w-4 h-4 text-[var(--primary)]" /> Hotel Brand &amp; Legal Entity
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Hotel Display Name (Guest Facing)
                </label>
                <Input
                  value={hotelName}
                  onChange={e => setHotelName(e.target.value)}
                  placeholder="e.g. Grand Azure Hotel & Suites"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Registered Legal Entity Name
                </label>
                <Input
                  value={legalEntity}
                  onChange={e => setLegalEntity(e.target.value)}
                  placeholder="e.g. Azure Hospitality Private Limited"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  GSTIN Tax Registration Number
                </label>
                <Input
                  value={gstin}
                  onChange={e => setGstin(e.target.value.toUpperCase())}
                  placeholder="29AAAAA0000A1Z5"
                  className="font-mono uppercase"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Corporate PAN
                </label>
                <Input
                  value={pan}
                  onChange={e => setPan(e.target.value.toUpperCase())}
                  placeholder="AAAAA0000A"
                  className="font-mono uppercase"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Billing & Folio Invoice Settings */}
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--muted)]/20">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[var(--foreground)]">
              <Receipt className="w-4 h-4 text-[var(--primary)]" /> Folio Billing &amp; Invoicing
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Tax Invoice Number Prefix
                </label>
                <Input
                  value={invoicePrefix}
                  onChange={e => setInvoicePrefix(e.target.value)}
                  placeholder="e.g. INV-2026-"
                  className="font-mono"
                  required
                />
                <p className="text-[10px] text-[var(--muted-foreground)] mt-1">
                  Appended before receipt numbers: e.g. {invoicePrefix}{startingNumber}
                </p>
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Next Sequence Starting Number
                </label>
                <Input
                  type="number"
                  value={startingNumber}
                  onChange={e => setStartingNumber(e.target.value)}
                  className="font-mono"
                  required
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Contact & Location */}
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--muted)]/20">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[var(--foreground)]">
              <MapPin className="w-4 h-4 text-[var(--primary)]" /> Contact &amp; Physical Address
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5 flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" /> Front Desk Email
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="frontdesk@hotel.com"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" /> Official Phone / PBX
                </label>
                <Input
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5 flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" /> Website
                </label>
                <Input
                  value={website}
                  onChange={e => setWebsite(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                Street Address (Printed on Guest Folio)
              </label>
              <Input
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="Building name, street, locality..."
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">City</label>
                <Input value={city} onChange={e => setCity(e.target.value)} required />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">State</label>
                <Input value={state} onChange={e => setState(e.target.value)} required />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">PIN / Postal Code</label>
                <Input value={pincode} onChange={e => setPincode(e.target.value)} className="font-mono" required />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Operating Hours */}
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--muted)]/20">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[var(--foreground)]">
              <Clock className="w-4 h-4 text-[var(--primary)]" /> Standard Check-in &amp; Check-out Times
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Standard Check-in Time
                </label>
                <TimePicker
                  align="start"
                  value={checkInTime}
                  onChange={setCheckInTime}
                  ariaLabel="Standard Check-in Time"
                />
                <span className="text-[10px] text-[var(--muted-foreground)] mt-1 block">
                  Default arrival time for reservations (e.g. 12:00 PM).
                </span>
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Standard Check-out Time
                </label>
                <TimePicker
                  align="start"
                  value={checkOutTime}
                  onChange={setCheckOutTime}
                  ariaLabel="Standard Check-out Time"
                />
                <span className="text-[10px] text-[var(--muted-foreground)] mt-1 block">
                  Default departure time for reservations (e.g. 11:00 AM).
                </span>
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Turnover Cleaning Buffer (Minutes)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={360}
                  step={5}
                  value={turnoverBufferMinutes}
                  onChange={e => setTurnoverBufferMinutes(parseInt(e.target.value || '0', 10))}
                  required
                />
                <span className="text-[10px] text-[var(--muted-foreground)] mt-1 block">
                  Gap after checkout before the next guest can book the same room (e.g. 30 min).
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[var(--border)]">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Early Check-In Fee (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  step={50}
                  value={earlyCheckinFee}
                  onChange={e => setEarlyCheckinFee(Number(e.target.value || 0))}
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Early Check-In Grace (Mins)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={earlyCheckinGraceMins}
                  onChange={e => setEarlyCheckinGraceMins(Number(e.target.value || 0))}
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Late Check-Out Fee (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  step={50}
                  value={lateCheckoutFee}
                  onChange={e => setLateCheckoutFee(Number(e.target.value || 0))}
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Late Check-Out Grace (Mins)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={lateCheckoutGraceMins}
                  onChange={e => setLateCheckoutGraceMins(Number(e.target.value || 0))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--border)]">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Free Cancel Window (Hours Before Check-In)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={freeCancelHoursBefore}
                  onChange={e => setFreeCancelHoursBefore(Number(e.target.value || 0))}
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Cancel Penalty Rule
                </label>
                <select
                  value={cancelPenaltyType}
                  onChange={e => setCancelPenaltyType(e.target.value)}
                  className="w-full h-9 rounded-md border border-[var(--input)] bg-[var(--background)] px-2.5 text-xs"
                >
                  <option value="NONE">Manual / Staff Determined</option>
                  <option value="ONE_NIGHT">1 Night Charge</option>
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount (₹)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Penalty Value (₹ or %)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={cancelPenaltyValue}
                  onChange={e => setCancelPenaltyValue(Number(e.target.value || 0))}
                  disabled={cancelPenaltyType === 'NONE' || cancelPenaltyType === 'ONE_NIGHT'}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="submit" className="bg-[var(--primary)] text-white font-bold h-9 px-6 flex items-center gap-1.5 cursor-pointer">
            <Save className="w-4 h-4" /> Save Configuration
          </Button>
        </div>
      </form>
    </div>
  );
};

