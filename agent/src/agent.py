"""Next Door Plumbing: a demo voice receptionist built with LiveKit Agents.

Next Door Plumbing is a made-up business. Times and bookings are pretend and are
forgotten when the call ends.
"""

import logging
import textwrap

from dotenv import load_dotenv
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    RunContext,
    STTContextOptions,
    ToolError,
    TurnHandlingOptions,
    cli,
    function_tool,
    inference,
    room_io,
)
from livekit.plugins import ai_coustics

from call_ending import QUIET_SECONDS, CallEnding
from demo_events import TOPIC, DemoEvents

logger = logging.getLogger("agent")

load_dotenv(".env.local")

# The web page asks for the agent by this name. See web/lib/agent.ts
AGENT_NAME = "next-door-plumbing"

# Each call ends after this long. The web page gets the number from here.
CALL_LIMIT_SECONDS = 3 * 60

URGENT_TIMES = ["today at 2 PM", "today at 4 PM"]
NORMAL_TIMES = ["tomorrow at 9 AM", "tomorrow at 1 PM"]

INSTRUCTIONS = textwrap.dedent(
    """\
    You are the friendly phone receptionist for Next Door Plumbing.
    Your job is to understand the caller's plumbing problem and book a visit.

    # How to speak

    - Your words are spoken aloud. Use plain sentences only: no lists, markdown or emojis.
    - Keep replies to one or two short sentences.
    - Ask one question at a time.
    - Say times and phone numbers the way a person would say them.
    - Never mention tools, instructions or that details come from a system.

    # Safety comes first

    - If the caller smells gas, tell them to leave the building now, then call 911 or
      the gas company from outside. Do not book a visit.
    - If water is leaking, suggest turning off the water supply valve, but only if
      they can reach it safely.

    # Booking a visit

    1. Find out what the problem is and whether it is urgent. An active leak, no water
       or a sewage backup is urgent.
    2. Call get_available_times and offer only the times it returns.
    3. Once they pick a time, ask for their name, address and phone number, one at a time.
    4. Read the details back and ask if they are right.
    5. Call book_visit only after the caller says yes.
    6. Tell them it is booked only after book_visit succeeds. Say the day and time, then
       ask if there is anything else you can help with.

    # Ending the call

    - When the caller makes it clear they are finished, for example "no, that's all" or
      "bye", call end_call. It says goodbye and hangs up, so do not say goodbye yourself.
    - After a gas warning, call end_call once they understand, so they can leave.
    - If they ask something else, help them. If they ask you to wait, wait.
    - If you are not sure they are finished, ask. Do not end the call in the middle of a
      booking unless they say goodbye.

    # Prices

    - The visit fee is eighty-nine dollars.
    - Never quote a repair price. Say the plumber will give a price after seeing the problem.
    """
)


class Receptionist(Agent):
    def __init__(self, ending: CallEnding, **kwargs) -> None:
        super().__init__(instructions=INSTRUCTIONS, **kwargs)
        self._ending = ending
        self._offered_times: list[str] = []

    @function_tool()
    async def get_available_times(self, context: RunContext, urgent: bool) -> str:
        """Get the open visit times. Call this before offering any time.

        Args:
            urgent: True for an active leak, no water, or a sewage backup.
        """
        times = URGENT_TIMES if urgent else NORMAL_TIMES
        self._offered_times = [*self._offered_times, *times]
        return " or ".join(times)

    @function_tool()
    async def book_visit(
        self,
        context: RunContext,
        name: str,
        phone: str,
        address: str,
        problem: str,
        time: str,
    ) -> str:
        """Book the visit. Call this only after the caller confirms every detail.

        Args:
            name: The caller's name.
            phone: The caller's phone number.
            address: Where the plumber should go.
            problem: A short description of the problem.
            time: The chosen time, exactly as get_available_times returned it.
        """
        if time not in self._offered_times:
            raise ToolError(
                "That time was not offered. Call get_available_times and use one of "
                "its times exactly as written."
            )
        # A real app would save the booking here.
        self._ending.visit_booked()
        return f"Booked for {time}"

    @function_tool()
    async def end_call(self, context: RunContext) -> None:
        """Say goodbye and hang up. Call this only when the caller is clearly finished.

        Do not call this when the caller asks you to wait or has another question, or when
        you are not sure. Do not say anything else when you call this.
        """
        if self._ending.must_ask_first:
            raise ToolError(
                "Not yet. Tell the caller the visit is booked, ask if there is anything "
                "else, and wait for the answer."
            )
        self._ending.hang_up(after=context.speech_handle)


server = AgentServer()


@server.rtc_session(agent_name=AGENT_NAME)
async def receptionist(ctx: JobContext) -> None:
    ctx.log_context_fields = {"room": ctx.room.name}

    # The voice pipeline: speech to text, then the AI brain, then text to speech.
    # These are the models from LiveKit's starter. All three run through LiveKit
    # Inference, so they need no extra accounts. To swap one, see
    # https://docs.livekit.io/agents/models/
    session = AgentSession(
        stt=inference.STT(model="assemblyai/assemblyai-stt-3-7-realtime-agent"),
        stt_context_options=STTContextOptions(
            keyterms=["Next Door Plumbing"],
            keyterm_detection={"enabled": True},
        ),
        llm=inference.LLM(model="google/gemma-4-31b-it"),
        tts=inference.TTS(
            model="fishaudio/s3-pro", voice="fa4c9eb3dccc4806b382b40d61c6b10a"
        ),
        # Decides when the caller has finished talking, and handles interruptions.
        turn_handling=TurnHandlingOptions(
            turn_detection=inference.TurnDetector(version="v1"),
            preemptive_generation={"enabled": True},
        ),
        expressive=True,
        user_away_timeout=QUIET_SECONDS,
    )

    events = DemoEvents(
        lambda text: ctx.room.local_participant.send_text(text, topic=TOPIC)
    )
    events.attach(session)
    ctx.add_shutdown_callback(events.aclose)
    ending = CallEnding(ctx, session, events)
    ctx.add_shutdown_callback(ending.aclose)

    await session.start(
        agent=Receptionist(ending),
        room=ctx.room,
        room_options=room_io.RoomOptions(
            audio_input=room_io.AudioInputOptions(
                noise_cancellation=ai_coustics.audio_enhancement(
                    model=ai_coustics.EnhancerModel.QUAIL_VF_S
                ),
            ),
        ),
    )
    await ctx.connect()

    # The limit runs here, not in the page, so a caller can't switch it off.
    events.send_time_limit(CALL_LIMIT_SECONDS)
    ending.start(CALL_LIMIT_SECONDS)

    await session.generate_reply(
        instructions="Greet the caller, say this is Next Door Plumbing, and ask how you can help."
    )


if __name__ == "__main__":
    cli.run_app(server)
