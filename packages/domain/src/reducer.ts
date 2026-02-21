import { RoomState } from './types';

export function createRoomState(roomId: string): RoomState {
  return { roomId, round: 0, status: 'idle', queue: [] };
}

export function startRound(state: RoomState): RoomState {
  return { ...state, round: state.round + 1, status: 'active', queue: [] };
}
