export type GuestDto = {
  id: string;
  name: string;
  additionalGuests: number;
  additionalGuestNames: string[];
  /** Null only for a declined guest. */
  arrivalTime: string | null;
  arrivalEndTime: string | null;
  departureTime: string | null;
  departureEndTime: string | null;
  bringingSomething: boolean;
  bringingDescription: string | null;
  hasMessage: boolean;
  message: string | null;
  declined: boolean;
  /** Ids of the event's guest checkboxes this guest ticked. */
  checkedBoxes: string[];
  createdAt: string;
  updatedAt: string;
};
