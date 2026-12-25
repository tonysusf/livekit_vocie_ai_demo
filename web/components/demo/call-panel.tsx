'use client';

import { useEffect, useRef, useState } from 'react';
import { Phone } from 'lucide-react';
import {
  type AgentState,
  useAgent,
  useSessionContext,
  useSessionMessages,
} from '@livekit/components-react';
import { AgentAudioVisualizerBar } from '@/components/agents-ui/agent-audio-visualizer-bar';
import { AgentChatTranscript } from '@/components/agents-ui/agent-chat-transcript';
import { AgentControlBar } from '@/components/agents-ui/agent-control-bar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/shadcn/utils';

const STATE_LABELS: Record<AgentState, string> = {
  disconnected: 'Ready to take your call',
  connecting: 'Waiting for the AI to join',
  'pre-connect-buffering': 'Waiting for the AI to join',
  initializing: 'The AI is getting ready',
  idle: 'The AI is ready',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
  failed: 'The AI could not join',
};

/** Counts down to the moment the agent ends the call. */
function TimeLeft({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return <p className="text-muted-foreground text-sm tabular-nums">{clock} left</p>;
}

interface CallPanelProps {
  isStarting: boolean;
  /** When the agent will end the call. Null until the agent starts its timer. */
  endsAt: number | null;
  onStart: () => void;
  onDeviceError: (error: Error) => void;
}

export function CallPanel({ isStarting, endsAt, onStart, onDeviceError }: CallPanelProps) {
  const session = useSessionContext();
  const agent = useAgent();
  const { messages } = useSessionMessages(session);
  const { isConnected } = session;

  // On a phone the page gets shorter when the call starts, so bring the call back into view.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isConnected) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [isConnected]);

  return (
    <section
      ref={panel}
      aria-label="The call"
      className={cn(
        'bg-card text-card-foreground flex min-h-0 scroll-my-3 flex-col overflow-hidden rounded-2xl shadow-xl lg:sticky lg:top-6 lg:h-[36rem] lg:self-start',
        isConnected && 'h-[calc(100svh-1.5rem)] max-h-[40rem]'
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-lg font-bold">Front desk</h2>
          <p className="text-muted-foreground text-sm" role="status">
            {session.isConnected ? STATE_LABELS[agent.state] : STATE_LABELS.disconnected}
          </p>
        </div>
        {session.isConnected && (
          <div className="flex items-center gap-4">
            {endsAt !== null && <TimeLeft endsAt={endsAt} />}
            <AgentAudioVisualizerBar
              size="sm"
              barCount={5}
              state={agent.state}
              audioTrack={agent.microphoneTrack}
            />
          </div>
        )}
      </div>

      {session.isConnected ? (
        <>
          <AgentChatTranscript
            agentState={agent.state}
            messages={messages}
            className="min-h-0 flex-1 **:data-[slot=message-scroller-content]:p-5"
          />
          <AgentControlBar
            controls={{
              leave: true,
              microphone: true,
              chat: true,
              camera: false,
              screenShare: false,
            }}
            onDeviceError={({ error }) => onDeviceError(error)}
            className={cn(
              'm-3',
              // Big enough to tap, and 16px text so iPhones don't zoom in on the chat box.
              '[&_button]:h-11! [&_button]:min-w-11 [&_textarea]:text-base',
              // The chat button is red while chat is closed, which looks like an error.
              "[&_[aria-label='Toggle transcript']]:bg-secondary! [&_[aria-label='Toggle transcript']]:text-secondary-foreground!"
            )}
          />
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-8 text-center">
          <span className="bg-muted text-brand grid size-20 place-items-center rounded-full dark:text-white">
            <Phone aria-hidden className="size-9" />
          </span>
          <div>
            <p className="text-2xl font-bold text-balance">What can we fix for you?</p>
            <p className="text-muted-foreground mt-2">
              Try saying: &ldquo;My water heater is leaking.&rdquo;
            </p>
          </div>
          <Button
            onClick={onStart}
            disabled={isStarting}
            className="h-14 w-full max-w-72 rounded-full text-lg font-semibold"
          >
            {isStarting ? 'Connecting' : 'Talk now'}
          </Button>
          <p className="text-muted-foreground max-w-72 text-sm">
            This is a demo with an AI voice, and bookings aren&rsquo;t real. Please use a made-up
            name, address and phone number.
          </p>
        </div>
      )}
    </section>
  );
}
