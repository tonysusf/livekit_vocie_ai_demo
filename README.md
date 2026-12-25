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
- `agent/` is the AI receptionist. It has two actions: check times and book a visit.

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

## If something goes wrong

- **The AI did not join the call:** check that window 1 is still running.
- **Could not start the call:** check `web/.env.local`, then restart window 2.
- **The microphone is not working:** allow it for this page in your browser settings.

## Good to know

- The free LiveKit plan has a monthly limit on AI model use. Press **End call** when you
  finish.
- Each call ends after 3 minutes. To change this, edit `CALL_LIMIT_SECONDS` in
  `agent/src/agent.py`, then restart the agent.
- The page has no sign-in. If you put it online, anyone with the link can start calls and
  use your minutes. The time limit is per call: it doesn't limit how many calls people
  make. Add sign-in or rate limits if that becomes a problem.
- To change what the receptionist says, edit `INSTRUCTIONS` in `agent/src/agent.py`.
- Tests that need no LiveKit account: `cd agent && uv run pytest`.

Built from LiveKit's [Python](https://github.com/livekit-examples/agent-starter-python) and
[React](https://github.com/livekit-examples/agent-starter-react) starters (MIT License).
