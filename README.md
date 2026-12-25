# See inside a voice AI call

A small demo that shows how [LiveKit](https://livekit.io) works. You talk to an AI
receptionist on a plumbing company's page and watch what happens behind the call.

Next Door Plumbing is made up. Times and bookings are pretend and are forgotten when the call
ends. There is no database, sign-in or phone number.

## How it works

```
Web page (Next.js)  <->  LiveKit room  <->  Voice agent (Python)
                                                 |
                              speech to text, AI brain, text to speech
```

- `web/` is the page. It also creates the token that lets your browser join a room.
- `agent/` is the AI receptionist. It has three actions: check times, book a visit
  and end the call.

## How the voice agent works

**One turn of the call.** Your voice goes through three AI models, one after another:

1. Speech to text turns what you say into words.
2. The AI model reads the conversation so far and decides what to say or do.
3. Text to speech says the answer out loud.

A fourth, smaller model listens for when you have finished talking, so the agent doesn't
answer while you are only pausing. If you talk over the agent, it stops and listens.

**How it knows what to ask.** There is no fixed script. `INSTRUCTIONS` in
`agent/src/agent.py` is a page of plain English that tells the AI model what to find out and
in what order: the problem, how urgent it is, a time, then name, address and phone number.
The model chooses the words.

**Where the appointment times come from.** They are pretend times written in the code: two
for urgent problems and two for the rest. There is no calendar. The agent looks them up with
`get_available_times`, and `book_visit` refuses any time that was not offered. This app
doesn't save the booking anywhere.

**What it knows about plumbing.** General knowledge comes from the AI model, which was not
trained specially for this demo and has no plumbing documents to look things up in. The
shop's own rules are in `INSTRUCTIONS`: what counts as urgent, what to do about a gas smell,
the visit fee, and never quoting a repair price. The model can still make mistakes.

**How it decides to hang up.**

- The AI model ends the call when you make it clear you are finished, such as "no, that's
  all" or "bye". After a booking, the code makes it wait for you to speak again first.
- If nobody speaks for 15 seconds after a booking, it asks "Are you still there?" It hangs
  up after 10 more seconds of silence.
- If you speak during either goodbye, the call goes on.
- Every call ends after 3 minutes, whatever is happening.

**To change something, edit this:**

| What | File | Name |
| --- | --- | --- |
| Questions, visit fee, safety rules | `agent/src/agent.py` | `INSTRUCTIONS` |
| Appointment times | `agent/src/agent.py` | `URGENT_TIMES`, `NORMAL_TIMES` |
| Voice and AI models | `agent/src/agent.py` | `tts`, `llm` and `stt` in `AgentSession` |
| Call limit | `agent/src/agent.py` | `CALL_LIMIT_SECONDS` |
| Silence times and goodbye words | `agent/src/call_ending.py` | the settings at the top |

If the agent runs on LiveKit Cloud, changes go live only after you run `lk agent deploy` in
the `agent` folder.
That command reads `agent/livekit.toml`, which Git ignores, so it stays on the computer that
first deployed the agent. From another computer, run `lk agent deploy --id <agent ID>`.

## Set up once (Mac)

You need a free [LiveKit Cloud](https://cloud.livekit.io) account and Node.js 22 or later.

1. Install the tools and sign in:

   ```bash
   brew install livekit-cli uv pnpm
   lk cloud auth
   ```

2. Save your LiveKit keys in a private file for the agent, and copy it for the web page:

   ```bash
   cd agent
   lk app env -w -d .env.local
   cp .env.local ../web/.env.local
   ```

   Both files are ignored by Git. Never commit them or paste them into a chat. You can
   also copy `.env.example` to `.env.local` in both folders and fill it in by hand from
   your LiveKit project's settings.

3. Install the packages:

   ```bash
   uv sync
   cd ../web
   pnpm install
   ```

## Run the demo

Open two Terminal windows in this folder.

```bash
# Window 1: the AI receptionist
cd agent
uv run src/agent.py dev
```

```bash
# Window 2: the web page
cd web
pnpm dev
```

Open http://localhost:3000, press **Talk now** and allow the microphone. Headphones help, so
the AI doesn't hear itself.

## What to show

1. Press **Talk now**. You and the AI agent both appear in the room.
2. Say "My water heater is leaking." Watch the pipeline light up.
3. Interrupt the AI while it is talking. It stops and listens.
4. Ask for a visit today, pick a time and confirm. Both actions appear under
   **What the AI did**.
5. Point to the reply speed.
6. Say "No, that's all." The AI says goodbye and hangs up.

## If something goes wrong

- **The AI did not join the call:** check that window 1 is still running.
- **Could not start the call:** check `web/.env.local`, then restart window 2.
- **The microphone is not working:** allow it for this page in your browser settings.

## Good to know

- The free LiveKit plan has a monthly limit on AI model use. Press **End call** when you
  finish.
- The page has no sign-in. If you put it online, anyone with the link can start calls and
  use your minutes. The time limit is per call: it doesn't limit how many calls people
  make. Add sign-in or rate limits if that becomes a problem.
- Tests that need no LiveKit account: `cd agent && uv run pytest`.

Built from LiveKit's [Python](https://github.com/livekit-examples/agent-starter-python) and
[React](https://github.com/livekit-examples/agent-starter-react) starters (MIT License).
