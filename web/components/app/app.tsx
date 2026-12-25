'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { TokenSource } from 'livekit-client';
import { toast } from 'sonner';
import { SessionEvent, useAgent, useSession, useSessionContext } from '@livekit/components-react';
import { AgentSessionProvider } from '@/components/agents-ui/agent-session-provider';
import { StartAudioButton } from '@/components/agents-ui/start-audio-button';
import { CallPanel } from '@/components/demo/call-panel';
import { UnderTheHood } from '@/components/demo/under-the-hood';
import { StreetScene } from '@/components/site/street-scene';
import { Toaster } from '@/components/ui/sonner';
import { useDemoEvents } from '@/hooks/use-demo-events';
import { cn } from '@/lib/shadcn/utils';

function showMicrophoneError(error: Error) {
  toast.error('The microphone is not working', {
    id: 'microphone',
    description:
      error.name === 'NotAllowedError'
        ? 'Allow the microphone for this page in your browser, then press Talk now again.'
        : 'Check that a microphone is connected and not used by another app.',
  });
}

function Demo() {
  const session = useSessionContext();
  const agent = useAgent();
  const endedByAgent = useRef(false);
  const { events, endsAt, clearEvents } = useDemoEvents(session.room, {
    onAgentError: () => {
      toast.error('The AI stopped working', {
        id: 'agent',
        description: 'Please wait a moment, then call again.',
      });
      session.end();
    },
    onTimeUp: () => {
      endedByAgent.current = true;
      toast.info('Time is up', {
        id: 'time-up',
        description: 'Each demo call has a time limit. Press Talk now to start a new one.',
        duration: 15_000,
      });
    },
    onCallEnded: () => {
      endedByAgent.current = true;
      toast.info('Call ended by the receptionist', {
        id: 'call-ended',
        description: 'Press Talk now to call again.',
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
    // When the agent ends the call, it leaves on purpose a moment before the call closes.
    if (!isConnected || agent.state !== 'failed' || endedByAgent.current) return;
    toast.error('The AI did not join the call', {
      id: 'agent',
      description: 'Our receptionist may be busy. Please try again in a minute.',
    });
    startAbort.current?.abort();
    end();
  }, [agent.state, isConnected, end]);

  const start = async () => {
    startAbort.current?.abort();
    const abort = new AbortController();
    startAbort.current = abort;

    endedByAgent.current = false;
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
          description: 'Please check your internet connection and try again.',
        });
      }
      setIsStarting(false);
      await session.end();
    }
  };

  // Stays open after the call, so there is time to read it.
  const showDetails = isConnected || events.length > 0;

  return (
    <section id="call" aria-label="Call us" className="bg-brand text-brand-foreground">
      <div
        className={cn(
          'mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 md:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-12',
          !showDetails && 'md:grid-cols-[minmax(0,1fr)_20rem]'
        )}
      >
        {showDetails ? (
          <div className="order-last lg:order-first">
            <UnderTheHood events={events} onClose={isConnected ? undefined : clearEvents} />
          </div>
        ) : (
          <div className="flex flex-col justify-between gap-6">
            <div className="lg:pt-6">
              <h1 className="text-4xl leading-[1.05] font-bold text-balance sm:text-5xl">
                Plumbing help from right next door
              </h1>
              <p className="mt-4 max-w-lg text-lg text-pretty text-white/85">
                Tell our AI receptionist what&rsquo;s wrong. It finds a time and books your plumber
                while you&rsquo;re on the line.
              </p>
            </div>
            <StreetScene className="hidden w-full rounded-2xl md:block" />
          </div>
        )}
        <CallPanel
          isStarting={isStarting}
          endsAt={endsAt}
          onStart={start}
          onDeviceError={showMicrophoneError}
        />
      </div>
    </section>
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
