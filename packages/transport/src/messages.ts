import { z } from 'zod';

export const JoinRequest = z.object({
  type: z.literal('join'),
  roomId: z.string().max(12),
  name: z.string().max(20),
  role: z.enum(['host', 'player'])
});

export type JoinRequest = z.infer<typeof JoinRequest>;
