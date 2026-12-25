'use client';

import { Fragment, type ReactNode } from 'react';
import {
  type AgentState,
  useAgent,
  useParticipants,
  useSessionContext,
} from '@livekit/components-react';
import { Button } from '@/components/ui/button';
import type { DemoEvent, LatencyEvent, ToolEvent } from '@/hooks/use-demo-events';
import { cn } from '@/lib/shadcn/utils';

function Panel({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="bg-card text-card-foreground rounded-xl p-5">
      <h3 className="font-bold">{title}</h3>
      <p className="text-muted-foreground mb-4 text-sm">{hint}</p>
      {children}
    </section>
  );
}

function RoomPanel() {
  const { isConnected, room } = useSessionContext();
  const participants = useParticipants();

  return (
    <Panel
      title="LiveKit room"
      hint="You and the AI join the same room. LiveKit carries the audio."
    >
      {isConnected ? (
        <>
          <ul className="flex flex-wrap gap-2">
            {participants.map((participant) => (
              <li
                key={participant.identity}
                className="flex items-center gap-2 rounded-full border px-3 py-1 text-sm"
              >
                <span
                  aria-hidden
                  className={cn(
                    'size-2 rounded-full',
                    participant.isSpeaking ? 'bg-primary' : 'bg-foreground/25'
                  )}
                />
                {participant.isLocal ? 'You' : participant.isAgent ? 'AI agent' : 'Guest'}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground mt-3 font-mono text-xs break-all">{room.name}</p>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">Nobody is in the room yet.</p>
      )}
    </Panel>
  );
}

const STEPS: { label: string; detail: string; activeIn: AgentState }[] = [
  { label: 'Speech to text', detail: 'Turns your voice into words', activeIn: 'listening' },
  { label: 'AI brain', detail: 'Decides what to say or do', activeIn: 'thinking' },
  { label: 'Text to speech', detail: 'Says the answer out loud', activeIn: 'speaking' },
];

function PipelinePanel() {
  const { isConnected } = useSessionContext();
  const { state } = useAgent();

  return (
    <Panel
      title="Voice pipeline"
      hint="The highlight follows the AI as it listens, thinks and speaks."
    >
      <ol className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
        {STEPS.map((step, index) => {
          const isActive = isConnected && state === step.activeIn;
          return (
            <Fragment key={step.label}>
              {index > 0 && (
                <li aria-hidden className="text-muted-foreground hidden sm:block">
                  &rarr;
                </li>
              )}
              <li
                aria-current={isActive ? 'step' : undefined}
                className={cn(
                  'h-full rounded-lg border p-3 transition-colors',
                  isActive && 'border-primary bg-primary/10'
                )}
              >
                <p className="text-sm font-medium">{step.label}</p>
                <p className="text-muted-foreground text-xs">{step.detail}</p>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </Panel>
  );
}

function formatMs(ms: number | null) {
  return ms === null ? 'not measured' : `${ms.toLocaleString('en-US')} ms`;
}

function SpeedPanel({ replies }: { replies: LatencyEvent[] }) {
  const last = replies.at(-1);

  return (
    <Panel title="Reply speed" hint="From when you stop talking to when the AI starts.">
      {last ? (
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <p className="text-3xl font-semibold tabular-nums">{formatMs(last.total_ms)}</p>
          <dl className="grid grid-cols-[auto_auto] gap-x-4 text-sm tabular-nums">
            <dt className="text-muted-foreground">You finished</dt>
            <dd className="text-right">{formatMs(last.turn_ms)}</dd>
            <dt className="text-muted-foreground">Brain answered</dt>
            <dd className="text-right">{formatMs(last.llm_ms)}</dd>
            <dt className="text-muted-foreground">Voice started</dt>
            <dd className="text-right">{formatMs(last.tts_ms)}</dd>
          </dl>
          {replies.length > 1 && (
            <p className="text-muted-foreground w-full text-xs">
              Average of {replies.length} replies:{' '}
              {formatMs(
                Math.round(replies.reduce((sum, r) => sum + r.total_ms, 0) / replies.length)
              )}
              . Steps can overlap.
            </p>
          )}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">Shows up after the AI answers you.</p>
      )}
    </Panel>
  );
}

const TOOL_TITLES: Record<string, { running: string; done: string }> = {
  get_available_times: { running: 'Checking times', done: 'Checked times' },
  book_visit: { running: 'Booking visit', done: 'Booked visit' },
  end_call: { running: 'Hanging up', done: 'Decided to hang up' },
};

function toolTitle({ name, status }: ToolEvent) {
  const title = TOOL_TITLES[name] ?? { running: `Running ${name}`, done: `Ran ${name}` };
  if (status === 'running') return title.running;
  if (status === 'done') return title.done;
  return `${title.running}: ${status === 'error' ? 'did not work' : 'cancelled'}`;
}

function ActionsPanel({ actions }: { actions: DemoEvent[] }) {
  return (
    <Panel title="What the AI did" hint="Each action runs a small Python function. Newest first.">
      {actions.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Ask for a visit today to see an action here.
        </p>
      ) : (
        <ol className="space-y-3" aria-live="polite">
          {actions.map((action) =>
            action.type === 'tool' ? (
              <li key={action.id} className="border-primary border-l-2 pl-3">
                <p className="text-sm font-medium">{toolTitle(action)}</p>
                {action.args && Object.keys(action.args).length > 0 && (
                  <dl className="text-muted-foreground mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-xs">
                    {Object.entries(action.args).map(([key, value]) => (
                      <Fragment key={key}>
                        <dt>{key}</dt>
                        <dd className="text-foreground break-words">{String(value)}</dd>
                      </Fragment>
                    ))}
                  </dl>
                )}
                {action.result && <p className="mt-1 text-xs">Result: {action.result}</p>}
              </li>
            ) : action.type === 'call_ended' ? (
              <li key={action.id} className="border-primary border-l-2 pl-3">
                <p className="text-sm font-medium">Said goodbye and ended the call</p>
              </li>
            ) : (
              <li key={`interrupted-${action.id}`} className="border-l-2 pl-3">
                <p className="text-sm font-medium">You interrupted, so the AI stopped talking</p>
              </li>
            )
          )}
        </ol>
      )}
    </Panel>
  );
}

interface UnderTheHoodProps {
  events: DemoEvent[];
  /** Set after the call ends, so the visitor can go back to the welcome text. */
  onClose?: () => void;
}

export function UnderTheHood({ events, onClose }: UnderTheHoodProps) {
  const replies = events.filter((e) => e.type === 'latency');
  const actions = events.filter((e) => e.type !== 'latency').reverse();

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 className="text-2xl font-bold">Behind this call</h2>
        {onClose && (
          <Button variant="secondary" onClick={onClose} className="h-11 rounded-full px-5">
            Close
          </Button>
        )}
      </div>
      <PipelinePanel />
      <ActionsPanel actions={actions} />
      <div className="grid gap-4 sm:grid-cols-2">
        <RoomPanel />
        <SpeedPanel replies={replies} />
      </div>
    </div>
  );
}
