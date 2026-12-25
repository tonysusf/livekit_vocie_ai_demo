"""Ends the call. Every way a call can end goes through here, so only one can happen.

1. The AI decides the caller is finished and uses its end_call action.
2. The caller goes quiet after booking.
3. The time limit is reached.

In the first two, the call goes on if the caller speaks during the goodbye.
"""

import asyncio
import logging

from livekit.agents import (
    AgentSession,
    ConversationItemAddedEvent,
    JobContext,
    UserStateChangedEvent,
)
from livekit.agents.llm import ChatMessage
from livekit.agents.voice import SpeechHandle

from demo_events import DemoEvents

logger = logging.getLogger("agent.ending")

GOODBYE = "Thanks for calling Next Door Plumbing. Goodbye!"
TIME_UP_GOODBYE = (
    "I'm sorry, we're out of time for this call. Thanks for calling. Goodbye!"
)
STILL_THERE = "Are you still there?"

# After a booking, ask STILL_THERE when nobody has spoken for this long...
QUIET_SECONDS = 15
# ...and hang up if there is still no answer after this much longer.
NO_ANSWER_SECONDS = 10
# If a goodbye takes longer than this, end the call anyway.
GOODBYE_TIMEOUT_SECONDS = 10
# Lets the page hear why the call ended before the room closes.
CLOSE_DELAY_SECONDS = 0.5


class CallEnding:
    def __init__(
        self, ctx: JobContext, session: AgentSession, events: DemoEvents
    ) -> None:
        self._ctx = ctx
        self._session = session
        self._events = events
        self._booked = False
        self._must_ask_first = False
        self._time_is_up = False
        self._closing = False
        self._hang_up_task: asyncio.Task[None] | None = None
        self._quiet_task: asyncio.Task[None] | None = None
        self._limit_task: asyncio.Task[None] | None = None

    def start(self, limit_seconds: float) -> None:
        """Start the time limit and begin listening for silence."""
        self._session.on("conversation_item_added", self._on_item)
        self._session.on("user_state_changed", self._on_user_state)
        self._limit_task = asyncio.create_task(self._run_time_limit(limit_seconds))

    async def aclose(self) -> None:
        """Stop everything, because the call is over."""
        for task in (self._limit_task, self._quiet_task, self._hang_up_task):
            if task:
                task.cancel()

    def visit_booked(self) -> None:
        self._booked = True
        self._must_ask_first = True

    @property
    def must_ask_first(self) -> bool:
        """True after a booking, until the caller says something else."""
        return self._must_ask_first

    def hang_up(self, after: SpeechHandle | None = None) -> None:
        """Say goodbye and end the call, unless the caller speaks up.

        Args:
            after: What the agent is saying now. The goodbye waits for it.
        """
        if self._time_is_up or (self._hang_up_task and not self._hang_up_task.done()):
            return
        self._hang_up_task = asyncio.create_task(self._run_hang_up(after))

    def _on_item(self, ev: ConversationItemAddedEvent) -> None:
        if isinstance(ev.item, ChatMessage) and ev.item.role == "user":
            self._must_ask_first = False

    def _on_user_state(self, ev: UserStateChangedEvent) -> None:
        if self._quiet_task:
            self._quiet_task.cancel()
            self._quiet_task = None
        # LiveKit says "away" once both sides have been silent for QUIET_SECONDS.
        if ev.new_state == "away" and self._booked and not self._time_is_up:
            self._quiet_task = asyncio.create_task(self._run_quiet_check())

    async def _run_quiet_check(self) -> None:
        question = self._session.say(STILL_THERE)
        await question.wait_for_playout()
        if question.interrupted:
            return
        await asyncio.sleep(NO_ANSWER_SECONDS)
        self.hang_up()

    async def _run_hang_up(self, after: SpeechHandle | None) -> None:
        if after:
            await after.wait_for_playout()
            if after.interrupted:
                return
        if await self._say_goodbye(GOODBYE, allow_interruptions=True):
            await self._events.send_call_ended()
            await self._close("caller finished")

    async def _run_time_limit(self, seconds: float) -> None:
        await asyncio.sleep(seconds)
        self._time_is_up = True
        if self._quiet_task:
            self._quiet_task.cancel()
        if self._hang_up_task and not self._hang_up_task.done():
            # Already saying goodbye. Let that finish instead of saying it twice.
            await asyncio.wait({self._hang_up_task}, timeout=GOODBYE_TIMEOUT_SECONDS)
            if self._closing:
                return
            self._hang_up_task.cancel()

        await self._events.send_time_up()
        await self._say_goodbye(TIME_UP_GOODBYE, allow_interruptions=False)
        await self._close("time limit")

    async def _say_goodbye(self, text: str, *, allow_interruptions: bool) -> bool:
        """Returns False if the caller spoke, so the call should go on."""

        async def speak() -> bool:
            if not allow_interruptions:
                await self._session.interrupt(force=True)
            goodbye = self._session.say(text, allow_interruptions=allow_interruptions)
            await goodbye.wait_for_playout()
            return not (allow_interruptions and goodbye.interrupted)

        try:
            return await asyncio.wait_for(speak(), GOODBYE_TIMEOUT_SECONDS)
        except Exception:
            logger.warning("could not say goodbye", exc_info=True)
            return True

    async def _close(self, reason: str) -> None:
        if self._closing:
            return
        self._closing = True
        await asyncio.sleep(CLOSE_DELAY_SECONDS)
        await self._ctx.delete_room()
        self._ctx.shutdown(reason=reason)
