import { NextResponse } from 'next/server';
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk';
import { randomUUID } from 'node:crypto';
import { AGENT_NAME } from '@/lib/agent';

export const dynamic = 'force-dynamic';

/**
 * Creates a short-lived token, the "ticket" that lets this browser join one room.
 * The token also asks LiveKit to send the Bay Plumbing agent into that room.
 *
 * Anyone who can reach this route can use your LiveKit minutes, so it only works
 * in development. Add sign-in or rate limits before you put it online.
 */
export async function POST() {
  if (process.env.NODE_ENV !== 'development') {
    return new NextResponse('The demo token route only works in development', { status: 403 });
  }

  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    return new NextResponse('Missing LiveKit settings in web/.env.local', { status: 500 });
  }

  const roomName = `bay-plumbing-${randomUUID().slice(0, 8)}`;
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
