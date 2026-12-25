"""Tells the web page what is happening inside the agent.

The page already gets the transcript and the agent's state (listening, thinking,
speaking) from LiveKit. This module sends the rest: tool calls, reply speed,
interruptions, the time limit, and why the call ended. Each one is a small JSON
message, sent through the room as a LiveKit text stream.
"""

import asyncio
import json
import logging
from collections.abc import Awaitable, Callable
from typing import Any

from livekit.agents import (
    AgentSession,
    CloseEvent,
    ConversationItemAddedEvent,
    ToolExecutionUpdatedEvent,
)
from livekit.agents.llm import ChatMessage

logger = logging.getLogger("agent.events")

# The web page listens on the same topic. See web/hooks/use-demo-events.ts
TOPIC = "demo.events"

# A message that gets stuck must not keep the call open.
SEND_TIMEOUT_SECONDS = 3

SendText = Callable[[str], Awaitable[Any]]


def _ms(seconds: float | None) -> int | None:
    return None if seconds is None else round(seconds * 1000)


class DemoEvents:
    """Forwards session events to the page, in the order they happened."""

    def __init__(self, send: SendText) -> None:
        self._send = send
        self._queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self._task: asyncio.Task[None] | None = None
        self._tool_names: dict[str, str] = {}
        self._user_metrics: dict[str, Any] = {}

    def attach(self, session: AgentSession) -> None:
        session.on("tool_execution_updated", self._on_tool)
        session.on("conversation_item_added", self._on_item)
        session.on("close", self._on_close)
        self._task = asyncio.create_task(self._run())

    async def aclose(self) -> None:
        if self._task:
            self._task.cancel()
            await asyncio.gather(self._task, return_exceptions=True)

    def send_time_limit(self, seconds: int) -> None:
        self._queue.put_nowait({"type": "time_limit", "seconds": seconds})

    async def send_time_up(self) -> None:
        await self._send_before_closing({"type": "time_up"})

    async def send_call_ended(self) -> None:
        await self._send_before_closing({"type": "call_ended", "id": "call_ended"})

    async def _send_before_closing(self, event: dict[str, Any]) -> None:
        """Wait until the page has been told, because the room closes soon after."""
        self._queue.put_nowait(event)
        try:
            await asyncio.wait_for(self._queue.join(), SEND_TIMEOUT_SECONDS)
        except TimeoutError:
            logger.warning("could not tell the page why the call is ending")

    async def _run(self) -> None:
        while True:
            event = await self._queue.get()
            try:
                await self._send(json.dumps(event))
            except Exception:
                # The side panel is a bonus. It must never break the call.
                logger.warning("could not send a demo event", exc_info=True)
            finally:
                self._queue.task_done()

    def _on_tool(self, ev: ToolExecutionUpdatedEvent) -> None:
        update = ev.update
        if update.type == "tool_call_started":
            call = update.function_call
            self._tool_names[call.call_id] = call.name
            self._queue.put_nowait(
                {
                    "type": "tool",
                    "id": call.call_id,
                    "name": call.name,
                    "status": "running",
                    "args": json.loads(call.arguments or "{}"),
                }
            )
        elif update.type == "tool_call_ended":
            self._queue.put_nowait(
                {
                    "type": "tool",
                    "id": update.call_id,
                    "name": self._tool_names.pop(update.call_id, "tool"),
                    "status": update.status,
                    "result": update.message,
                }
            )

    def _on_close(self, ev: CloseEvent) -> None:
        # For example, the free plan's AI credits ran out in the middle of a call.
        if ev.error is not None:
            self._queue.put_nowait({"type": "error"})

    def _on_item(self, ev: ConversationItemAddedEvent) -> None:
        item = ev.item
        if not isinstance(item, ChatMessage):
            return

        if item.role == "user":
            self._user_metrics = dict(item.metrics)
            return
        if item.role != "assistant":
            return

        if item.interrupted:
            self._queue.put_nowait({"type": "interrupted", "id": item.id})

        total = item.metrics.get("e2e_latency")
        if total is not None:
            self._queue.put_nowait(
                {
                    "type": "latency",
                    "id": item.id,
                    "total_ms": _ms(total),
                    "turn_ms": _ms(self._user_metrics.get("end_of_turn_delay")),
                    "llm_ms": _ms(item.metrics.get("llm_node_ttft")),
                    "tts_ms": _ms(item.metrics.get("tts_node_ttfb")),
                }
            )
            self._user_metrics = {}
