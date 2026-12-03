import { createContext, useContext } from 'react';
import type {
  Room,
  Floor,
  RoomType,
  Reservation,
  ShiftNote,
  CashRegisterState,
  RoomStatus,
} from '../types/hotel';

export interface HotelContextType {
  rooms: Room[];
  floors: Floor[];
  roomTypes: RoomType[];
  reservations: Reservation[];
  shiftNotes: ShiftNote[];
  cashRegister: CashRegisterState;
  businessDate: string;
  propertyName: string;
  nightAuditPending: boolean;

  checkInGuest: (reservationId: string) => void;
  checkOutGuest: (reservationId: string) => void;
  updateRoomStatus: (roomId: string, status: RoomStatus) => void;
  addReservation: (newRes: Omit<Reservation, 'id'>) => Reservation;
  addBulkRooms: (floorId: string, typeId: string, startNum: number, endNum: number) => Room[];
  addFloor: (name: string) => Floor;
  addSingleRoom: (roomData: Omit<Room, 'id'>) => Room;
  deleteRoom: (roomId: string) => void;
  updateRoom: (roomId: string, updates: Partial<Room>) => void;
  addShiftNote: (text: string, author?: string) => void;
  togglePinNote: (noteId: string) => void;
  reassignRoom: (reservationId: string, newRoomNumber: string) => void;
  updatePayment: (reservationId: string, additionalAmount: number) => void;
  reassignReservation: (reservationId: string, newRoomNumber: string, shiftDays: number) => void;
}

export const HotelContext = createContext<HotelContextType | undefined>(undefined);

export const useHotel = () => {
  const context = useContext(HotelContext);
  if (!context) {
    throw new Error('useHotel must be used within a HotelProvider');
  }
  return context;
};
