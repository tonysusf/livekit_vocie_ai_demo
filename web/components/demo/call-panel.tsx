'use client';

import { useEffect, useState } from 'react';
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

const STATE_LABELS: Record<AgentState, string> = {
  disconnected: 'Not in a call',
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

  return (
    <section
      aria-label="The call"
      className="bg-card flex h-[80svh] min-h-0 flex-col rounded-xl border lg:h-auto"
    >
      <div className="flex items-center justify-between border-b px-5 py-3">
        <div>
          <h2 className="font-semibold">Next Door Plumbing</h2>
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
            className="m-3"
          />
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
          <p className="max-w-sm text-lg text-balance">
            Talk to an AI receptionist and watch what LiveKit does during the call.
          </p>
          <Button size="lg" onClick={onStart} disabled={isStarting} className="rounded-full px-10">
            {isStarting ? 'Connecting' : 'Talk'}
          </Button>
          <div className="text-muted-foreground max-w-sm text-sm">
            <p>Try saying: &ldquo;My water heater is leaking.&rdquo;</p>
            <p className="mt-1">Next Door Plumbing is made up, and bookings are pretend.</p>
          </div>
        </div>
      )}
    </section>
  );
}
