import useSWR from 'swr';
import { graphqlRequest } from '../lib/graphql';
import { useUser } from './useUser';

export interface OutletBookingPolicy {
  defaultCheckInTime: string;
  defaultCheckOutTime: string;
  turnoverBufferMinutes: number;
}

const GET_OUTLET_BOOKING_POLICY_QUERY = `
  query GetOutletBookingPolicy {
    outletBookingPolicy {
      defaultCheckInTime
      defaultCheckOutTime
      turnoverBufferMinutes
    }
  }
`;

const UPDATE_OUTLET_BOOKING_POLICY_MUTATION = `
  mutation UpdateOutletBookingPolicy(
    $defaultCheckInTime: String!
    $defaultCheckOutTime: String!
    $turnoverBufferMinutes: Int!
  ) {
    updateOutletBookingPolicy(
      defaultCheckInTime: $defaultCheckInTime
      defaultCheckOutTime: $defaultCheckOutTime
      turnoverBufferMinutes: $turnoverBufferMinutes
    ) {
      defaultCheckInTime
      defaultCheckOutTime
      turnoverBufferMinutes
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
    },
    isLoading,
    updateBookingPolicy,
  };
}
