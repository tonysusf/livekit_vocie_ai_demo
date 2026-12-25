'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { TokenSource } from 'livekit-client';
import { toast } from 'sonner';
import { SessionEvent, useAgent, useSession, useSessionContext } from '@livekit/components-react';
import { AgentSessionProvider } from '@/components/agents-ui/agent-session-provider';
import { StartAudioButton } from '@/components/agents-ui/start-audio-button';
import { CallPanel } from '@/components/demo/call-panel';
import { UnderTheHood } from '@/components/demo/under-the-hood';
import { Toaster } from '@/components/ui/sonner';
import { useDemoEvents } from '@/hooks/use-demo-events';

function showMicrophoneError(error: Error) {
  toast.error('The microphone is not working', {
    id: 'microphone',
    description:
      error.name === 'NotAllowedError'
        ? 'Allow the microphone for this page in your browser, then press Talk again.'
        : 'Check that a microphone is connected and not used by another app.',
  });
}

function Demo() {
  const session = useSessionContext();
  const agent = useAgent();
  const { events, endsAt, clearEvents } = useDemoEvents(session.room, {
    onAgentError: () => {
      toast.error('The AI stopped working', {
        id: 'agent',
        description:
          'Look at the agent Terminal window for the reason. Your free AI credits may have run out.',
      });
      session.end();
    },
    onTimeUp: () => {
      toast.info('Time is up', {
        id: 'time-up',
        description: 'Each demo call has a time limit. Press Talk to start a new one.',
        duration: 15_000,
      });
    },
  });
  const [isStarting, setIsStarting] = useState(false);
  const startAbort = useRef<AbortController>(null);
  const { isConnected, end } = session;

  // session.start() keeps waiting until the agent joins, so "Connecting" ends here instead.
  useEffect(() => {
    if (isConnected) setIsStarting(false);
  }, [isConnected]);

  useEffect(() => {
    const { emitter } = session.internal;
    emitter.on(SessionEvent.MediaDevicesError, showMicrophoneError);
    return () => {
      emitter.off(SessionEvent.MediaDevicesError, showMicrophoneError);
    };
  }, [session.internal]);

  useEffect(() => {
    if (!isConnected || agent.state !== 'failed') return;
    toast.error('The AI did not join the call', {
      id: 'agent',
      description: 'Check that the agent is running in the other Terminal window.',
    });
    startAbort.current?.abort();
    end();
  }, [agent.state, isConnected, end]);

  const start = async () => {
    startAbort.current?.abort();
    const abort = new AbortController();
    startAbort.current = abort;

    clearEvents();
    setIsStarting(true);
    try {
      await session.start({ signal: abort.signal });
    } catch (error) {
      if (abort.signal.aborted) return;
      console.error(error);
      if (error instanceof DOMException) {
        showMicrophoneError(error);
      } else {
        toast.error('Could not start the call', {
          id: 'start',
          description: 'Check the LiveKit settings in web/.env.local, then restart the page.',
        });
      }
      setIsStarting(false);
      await session.end();
    }
  };

  return (
    <main className="mx-auto grid min-h-svh max-w-7xl gap-4 p-4 lg:h-svh lg:grid-cols-2 lg:grid-rows-[auto_minmax(0,1fr)] lg:p-6">
      <h1 className="text-2xl font-semibold lg:col-span-2">See inside a voice AI call</h1>
      <CallPanel
        isStarting={isStarting}
        endsAt={endsAt}
        onStart={start}
        onDeviceError={showMicrophoneError}
      />
      <UnderTheHood events={events} />
    </main>
  );
}

// On LiveKit's free plan, a deployed agent that has been idle can take 10 to 20 seconds to join.
const AGENT_JOIN_TIMEOUT_MS = 45_000;

export function App() {
  const tokenSource = useMemo(() => TokenSource.endpoint('/api/token'), []);
  const session = useSession(tokenSource, {
    agentConnectTimeoutMilliseconds: AGENT_JOIN_TIMEOUT_MS,
  });

  return (
    <AgentSessionProvider session={session}>
      <Demo />
      <StartAudioButton
        label="Turn on sound"
        className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2"
      />
      <Toaster position="top-center" />
    </AgentSessionProvider>
  );
}
