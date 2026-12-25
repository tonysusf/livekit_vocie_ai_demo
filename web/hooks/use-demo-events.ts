import { useEffect, useRef, useState } from 'react';
import type { Room } from 'livekit-client';
import { EVENTS_TOPIC } from '@/lib/agent';

export interface ToolEvent {
  type: 'tool';
  id: string;
  name: string;
  status: 'running' | 'done' | 'error' | 'cancelled';
  args?: Record<string, unknown>;
  result?: string | null;
}

export interface LatencyEvent {
  type: 'latency';
  id: string;
  total_ms: number;
  turn_ms: number | null;
  llm_ms: number | null;
  tts_ms: number | null;
}

export interface InterruptedEvent {
  type: 'interrupted';
  id: string;
}

/** The receptionist said goodbye and is hanging up. */
export interface CallEndedEvent {
  type: 'call_ended';
  id: string;
}

export type DemoEvent = ToolEvent | LatencyEvent | InterruptedEvent | CallEndedEvent;

/** The agent's AI models failed, so the call cannot go on. */
interface ErrorEvent {
  type: 'error';
}

/** The agent started its timer. It ends the call after this many seconds. */
interface TimeLimitEvent {
  type: 'time_limit';
  seconds: number;
}

/** The limit was reached. The agent says goodbye, then ends the call. */
interface TimeUpEvent {
  type: 'time_up';
}

interface AgentEventHandlers {
  onAgentError: () => void;
  onTimeUp: () => void;
  onCallEnded: () => void;
}

/** Adds an event to the list. A tool's second event updates its first one. */
export function addEvent(events: DemoEvent[], event: DemoEvent): DemoEvent[] {
  if (event.type !== 'tool') return [...events, event];

  const index = events.findIndex((e) => e.type === 'tool' && e.id === event.id);
  if (index === -1) return [...events, event];
  return events.map((e, i) => (i === index ? ({ ...e, ...event } as ToolEvent) : e));
}

/** The events the Python agent sent during this call, oldest first. */
export function useDemoEvents(room: Room, handlers: AgentEventHandlers) {
  const [events, setEvents] = useState<DemoEvent[]>([]);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    room.registerTextStreamHandler(EVENTS_TOPIC, async (reader) => {
      try {
        const event = JSON.parse(await reader.readAll()) as
          | DemoEvent
          | ErrorEvent
          | TimeLimitEvent
          | TimeUpEvent;
        if (event.type === 'error') handlersRef.current.onAgentError();
        else if (event.type === 'time_up') handlersRef.current.onTimeUp();
        else if (event.type === 'time_limit') setEndsAt(Date.now() + event.seconds * 1000);
        else {
          if (event.type === 'call_ended') handlersRef.current.onCallEnded();
          setEvents((previous) => addEvent(previous, event));
        }
      } catch (error) {
        console.warn('Ignored a demo event that could not be read', error);
      }
    });
    return () => room.unregisterTextStreamHandler(EVENTS_TOPIC);
  }, [room]);

  const clearEvents = () => {
    setEvents([]);
    setEndsAt(null);
  };

  return { events, endsAt, clearEvents };
}
