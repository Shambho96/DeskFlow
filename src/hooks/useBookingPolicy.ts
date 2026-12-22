import useSWR from 'swr';
import { graphqlRequest } from '../lib/graphql';
import { useUser } from './useUser';

export interface OutletBookingPolicy {
  defaultCheckInTime: string;
  defaultCheckOutTime: string;
  turnoverBufferMinutes: number;
  earlyCheckinGraceMins?: number;
  earlyCheckinFee?: number;
  lateCheckoutGraceMins?: number;
  lateCheckoutFee?: number;
  freeCancelHoursBefore?: number;
  cancelPenaltyType?: string;
  cancelPenaltyValue?: number;
}

const GET_OUTLET_BOOKING_POLICY_QUERY = `
  query GetOutletBookingPolicy {
    outletBookingPolicy {
      defaultCheckInTime
      defaultCheckOutTime
      turnoverBufferMinutes
      earlyCheckinGraceMins
      earlyCheckinFee
      lateCheckoutGraceMins
      lateCheckoutFee
      freeCancelHoursBefore
      cancelPenaltyType
      cancelPenaltyValue
    }
  }
`;

const UPDATE_OUTLET_BOOKING_POLICY_MUTATION = `
  mutation UpdateOutletBookingPolicy(
    $defaultCheckInTime: String!
    $defaultCheckOutTime: String!
    $turnoverBufferMinutes: Int!
    $earlyCheckinGraceMins: Int
    $earlyCheckinFee: Float
    $lateCheckoutGraceMins: Int
    $lateCheckoutFee: Float
    $freeCancelHoursBefore: Int
    $cancelPenaltyType: String
    $cancelPenaltyValue: Float
  ) {
    updateOutletBookingPolicy(
      defaultCheckInTime: $defaultCheckInTime
      defaultCheckOutTime: $defaultCheckOutTime
      turnoverBufferMinutes: $turnoverBufferMinutes
      earlyCheckinGraceMins: $earlyCheckinGraceMins
      earlyCheckinFee: $earlyCheckinFee
      lateCheckoutGraceMins: $lateCheckoutGraceMins
      lateCheckoutFee: $lateCheckoutFee
      freeCancelHoursBefore: $freeCancelHoursBefore
      cancelPenaltyType: $cancelPenaltyType
      cancelPenaltyValue: $cancelPenaltyValue
    ) {
      defaultCheckInTime
      defaultCheckOutTime
      turnoverBufferMinutes
      earlyCheckinGraceMins
      earlyCheckinFee
      lateCheckoutGraceMins
      lateCheckoutFee
      freeCancelHoursBefore
      cancelPenaltyType
      cancelPenaltyValue
    }
  }
`;

export function useBookingPolicy(enabled: boolean = true) {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;

  const { data, isLoading, mutate } = useSWR<OutletBookingPolicy>(
    enabled && outletId ? ['outlet-booking-policy', outletId] : null,
    async () => {
      const res = await graphqlRequest<{ outletBookingPolicy: OutletBookingPolicy }>(
        GET_OUTLET_BOOKING_POLICY_QUERY
      );
      return res.outletBookingPolicy;
    },
    { revalidateOnFocus: false, dedupingInterval: 15000 }
  );

  const updateBookingPolicy = async (payload: OutletBookingPolicy) => {
    const res = await graphqlRequest<{ updateOutletBookingPolicy: OutletBookingPolicy }>(
      UPDATE_OUTLET_BOOKING_POLICY_MUTATION,
      {
        defaultCheckInTime: payload.defaultCheckInTime,
        defaultCheckOutTime: payload.defaultCheckOutTime,
        turnoverBufferMinutes: payload.turnoverBufferMinutes,
        earlyCheckinGraceMins: payload.earlyCheckinGraceMins ?? null,
        earlyCheckinFee: payload.earlyCheckinFee ?? null,
        lateCheckoutGraceMins: payload.lateCheckoutGraceMins ?? null,
        lateCheckoutFee: payload.lateCheckoutFee ?? null,
        freeCancelHoursBefore: payload.freeCancelHoursBefore ?? null,
        cancelPenaltyType: payload.cancelPenaltyType ?? null,
        cancelPenaltyValue: payload.cancelPenaltyValue ?? null,
      }
    );
    await mutate(res.updateOutletBookingPolicy, false);
    return res.updateOutletBookingPolicy;
  };

  return {
    policy: data ?? {
      defaultCheckInTime: '12:00',
      defaultCheckOutTime: '11:00',
      turnoverBufferMinutes: 30,
      earlyCheckinGraceMins: 60,
      earlyCheckinFee: 0,
      lateCheckoutGraceMins: 60,
      lateCheckoutFee: 0,
      freeCancelHoursBefore: 24,
      cancelPenaltyType: 'NONE',
      cancelPenaltyValue: 0,
    },
    isLoading,
    updateBookingPolicy,
  };
}
