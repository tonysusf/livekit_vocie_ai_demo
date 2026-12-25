import { NextResponse } from 'next/server';
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk';
import { randomUUID } from 'node:crypto';
import { AGENT_NAME } from '@/lib/agent';

export const dynamic = 'force-dynamic';

/**
 * Creates a short-lived token, the "ticket" that lets this browser join one room.
 * The token also asks LiveKit to send the Next Door Plumbing agent into that room.
 *
 * This route is public: anyone who can open the page can start a call and use your
 * LiveKit minutes. The agent ends each call at its time limit (CALL_LIMIT_SECONDS in
 * agent/src/agent.py), but nothing here limits how many calls people can start.
 */
export async function POST() {
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    return new NextResponse('Missing LiveKit settings. See web/.env.example', { status: 500 });
  }

  const roomName = `next-door-plumbing-${randomUUID().slice(0, 8)}`;
  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: `caller-${randomUUID().slice(0, 8)}`,
    name: 'Caller',
    ttl: '15m',
  });
  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canPublishData: true,
    canSubscribe: true,
  });
  token.roomConfig = new RoomConfiguration({
    agents: [new RoomAgentDispatch({ agentName: AGENT_NAME })],
  });

  return NextResponse.json(
    {
      serverUrl: LIVEKIT_URL,
      roomName,
      participantName: 'Caller',
      participantToken: await token.toJwt(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
