import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Building2,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Calendar,
  BedDouble,
} from 'lucide-react';
import { graphqlRequest } from '../lib/graphql';

const PUBLIC_GUEST_REG_FIELDS = `
  reservationCode
  hotelName
  checkInDate
  checkOutDate
  roomNumber
  categoryName
  firstName
  lastName
  phone
  email
  dateOfBirth
  gender
  addressLine1
  city
  state
  postalCode
  nationality
  purposeOfVisit
  idType
  idNumber
  specialPreferences
  isCompleted
  completedAt
`;

const GET_PUBLIC_GUEST_REGISTRATION_QUERY = `
  query PublicGuestRegistration($token: String!) {
    publicGuestRegistration(token: $token) {
      ${PUBLIC_GUEST_REG_FIELDS}
    }
  }
`;

const SUBMIT_PUBLIC_GUEST_REGISTRATION_MUTATION = `
  mutation SubmitPublicGuestRegistration($token: String!, $input: PublicGuestRegistrationInput!) {
    submitPublicGuestRegistration(token: $token, input: $input) {
      ${PUBLIC_GUEST_REG_FIELDS}
    }
  }
`;
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../components/ui/Select';

interface PublicGuestRegistrationData {
  reservationCode: string;
  hotelName: string;
  checkInDate: string;
  checkOutDate: string;
  roomNumber?: string | null;
  categoryName: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  nationality: string;
  purposeOfVisit?: string | null;
  idType?: string | null;
  idNumber?: string | null;
  specialPreferences?: string | null;
  isCompleted: boolean;
  completedAt?: string | null;
}

function normalizePublicIdType(raw?: string | null): string {
  const val = (raw || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (val === 'AADHAAR' || val === 'AADHAR') return 'AADHAAR';
  if (val === 'PASSPORT') return 'PASSPORT';
  if (val === 'DRIVING_LICENSE' || val === 'DL' || val === 'DRIVER_LICENSE') return 'DRIVING_LICENSE';
  if (val === 'VOTER_ID' || val === 'VOTER') return 'VOTER_ID';
  return 'AADHAAR';
}

export const GuestRegistrationPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();

  const [loading, setLoading] = useState(Boolean(token));
  const [loadError, setLoadError] = useState<string | null>(
    token ? null : 'Missing registration token.'
  );
  const [booking, setBooking] = useState<PublicGuestRegistrationData | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [nationality, setNationality] = useState('Indian');
  const [purposeOfVisit, setPurposeOfVisit] = useState('LEISURE');
  const [idType, setIdType] = useState('AADHAAR');
  const [idNumber, setIdNumber] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateRegion, setStateRegion] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [specialPreferences, setSpecialPreferences] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await graphqlRequest<{
          publicGuestRegistration: PublicGuestRegistrationData;
        }>(GET_PUBLIC_GUEST_REGISTRATION_QUERY, { token });
        const data = res.publicGuestRegistration;
        if (cancelled) return;
        setBooking(data);
        setFirstName(data.firstName || '');
        setLastName(data.lastName === 'Guest' ? '' : data.lastName || '');
        setEmail(data.email || '');
        setDateOfBirth(data.dateOfBirth ? data.dateOfBirth.slice(0, 10) : '');
        setGender(data.gender ? data.gender.trim().toUpperCase() : '');
        setNationality(data.nationality || 'Indian');
        setPurposeOfVisit(
          data.purposeOfVisit ? data.purposeOfVisit.trim().toUpperCase() : 'LEISURE'
        );
        setIdType(normalizePublicIdType(data.idType));
        setIdNumber(data.idNumber || '');
        setAddressLine1(data.addressLine1 || '');
        setCity(data.city || '');
        setStateRegion(data.state || '');
        setPostalCode(data.postalCode || '');
        setSpecialPreferences(data.specialPreferences || '');
        setSubmitted(Boolean(data.isCompleted));
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load registration form.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitError(null);

    if (!idNumber.trim()) {
      setSubmitError('Please enter your ID number for check-in verification.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await graphqlRequest<{
        submitPublicGuestRegistration: PublicGuestRegistrationData;
      }>(SUBMIT_PUBLIC_GUEST_REGISTRATION_MUTATION, {
        token,
        input: {
          firstName: firstName.trim() || undefined,
          lastName: lastName.trim() || undefined,
          email: email.trim() || undefined,
          dateOfBirth: dateOfBirth || undefined,
          gender: gender || undefined,
          nationality: nationality.trim() || 'Indian',
          purposeOfVisit: purposeOfVisit || undefined,
          idType: idType || undefined,
          idNumber: idNumber.trim() || undefined,
          addressLine1: addressLine1.trim() || undefined,
          city: city.trim() || undefined,
          state: stateRegion.trim() || undefined,
          postalCode: postalCode.trim() || undefined,
          specialPreferences: specialPreferences.trim() || undefined,
        },
      });
      setBooking(res.submitPublicGuestRegistration);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to save your details. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--muted-foreground)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--primary)]" />
          <span>Loading guest registration...</span>
        </div>
      </div>
    );
  }

  if (loadError || !booking) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-4">
        <div className="max-w-md w-full p-6 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-center space-y-2 shadow-lg">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <h1 className="text-base font-bold text-[var(--foreground)]">Link Unavailable</h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            {loadError || 'This registration link is invalid or has expired.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] py-6 px-4 text-left">
      <div className="max-w-xl mx-auto space-y-4">
        {/* Hotel + Stay Summary Header */}
        <div className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[var(--primary)]/12 border border-[var(--primary)]/25 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 text-[var(--primary)]" />
              </span>
              <div className="min-w-0">
                <h1 className="text-base font-bold text-[var(--foreground)] truncate">
                  {booking.hotelName}
                </h1>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Guest Self-Registration · {booking.reservationCode}
                </p>
              </div>
            </div>
            {submitted && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Completed
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)] text-xs">
            <div className="flex items-center gap-1.5 text-[var(--muted-foreground)]">
              <Calendar className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
              <span className="font-medium text-[var(--foreground)] tabular-nums">
                {booking.checkInDate} → {booking.checkOutDate}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[var(--muted-foreground)] justify-end">
              <BedDouble className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
              <span className="font-medium text-[var(--foreground)]">
                {booking.roomNumber ? `Room ${booking.roomNumber}` : booking.categoryName}
              </span>
            </div>
          </div>
        </div>

        {submitted ? (
          <div className="p-6 rounded-2xl bg-[var(--card)] border border-emerald-500/30 shadow-xs text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <h2 className="text-base font-bold text-[var(--foreground)]">
              Thank you, {firstName || booking.firstName}!
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] max-w-sm mx-auto">
              Your guest registration and KYC details for{' '}
              <strong className="text-[var(--foreground)]">{booking.reservationCode}</strong> have
              been saved. Enjoy your stay at {booking.hotelName}.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSubmitted(false)}
              className="rounded-xl text-xs font-semibold cursor-pointer"
            >
              Update Details
            </Button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--border)]">
              <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
              <h2 className="text-sm font-bold text-[var(--foreground)]">
                Complete Your Check-In Profile
              </h2>
            </div>

            {submitError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  First Name
                </label>
                <Input
                  value={firstName}
                  onChange={e => setFirstName(e.target.value)}
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Last Name
                </label>
                <Input
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  placeholder="Surname"
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Email Address
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Date of Birth
                </label>
                <Input
                  type="date"
                  value={dateOfBirth}
                  onChange={e => setDateOfBirth(e.target.value)}
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  ID Type <span className="text-rose-500">*</span>
                </label>
                <Select value={idType} onValueChange={setIdType}>
                  <SelectTrigger className="h-9 text-xs rounded-xl bg-[var(--background)]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AADHAAR">Aadhaar Card</SelectItem>
                    <SelectItem value="PASSPORT">Passport</SelectItem>
                    <SelectItem value="DRIVING_LICENSE">Driving License</SelectItem>
                    <SelectItem value="VOTER_ID">Voter ID</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  ID Number <span className="text-rose-500">*</span>
                </label>
                <Input
                  value={idNumber}
                  onChange={e => setIdNumber(e.target.value)}
                  placeholder="Enter ID number"
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Gender
                </label>
                <Select value={gender || 'NONE'} onValueChange={v => setGender(v === 'NONE' ? '' : v)}>
                  <SelectTrigger className="h-9 text-xs rounded-xl bg-[var(--background)]">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Prefer not to say</SelectItem>
                    <SelectItem value="MALE">Male</SelectItem>
                    <SelectItem value="FEMALE">Female</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Purpose of Visit
                </label>
                <Select value={purposeOfVisit} onValueChange={setPurposeOfVisit}>
                  <SelectTrigger className="h-9 text-xs rounded-xl bg-[var(--background)]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LEISURE">Leisure</SelectItem>
                    <SelectItem value="BUSINESS">Business</SelectItem>
                    <SelectItem value="EVENT">Event / Wedding</SelectItem>
                    <SelectItem value="MEDICAL">Medical</SelectItem>
                    <SelectItem value="TRANSIT">Transit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Nationality
                </label>
                <Input
                  value={nationality}
                  onChange={e => setNationality(e.target.value)}
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                Address
              </label>
              <Input
                value={addressLine1}
                onChange={e => setAddressLine1(e.target.value)}
                placeholder="Street address"
                className="h-9 text-xs rounded-xl bg-[var(--background)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  City
                </label>
                <Input
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  State
                </label>
                <Input
                  value={stateRegion}
                  onChange={e => setStateRegion(e.target.value)}
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Postal Code
                </label>
                <Input
                  value={postalCode}
                  onChange={e => setPostalCode(e.target.value)}
                  className="h-9 text-xs rounded-xl bg-[var(--background)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                Special Preferences (Optional)
              </label>
              <Input
                value={specialPreferences}
                onChange={e => setSpecialPreferences(e.target.value)}
                placeholder="Pillow type, quiet room, dietary notes..."
                className="h-9 text-xs rounded-xl bg-[var(--background)]"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold text-xs cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Check-In Details'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
