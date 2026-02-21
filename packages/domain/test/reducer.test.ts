import { describe, it, expect } from 'vitest';
import { createRoomState, startRound } from '../src/reducer';

describe('domain reducer', () => {
  it('starts round', () => {
    const s = createRoomState('r1');
    const s2 = startRound(s);
    expect(s2.round).toBe(1);
    expect(s2.status).toBe('active');
  });
});
