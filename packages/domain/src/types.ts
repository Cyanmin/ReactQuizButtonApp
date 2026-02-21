export type RoomState = {
  roomId: string;
  round: number;
  status: 'idle' | 'active' | 'completed';
  queue: Array<unknown>;
};
