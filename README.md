# 🎨 DoodleDash! — Real-Time Multiplayer Drawing Game

> A fun, fast-paced **Pictionary-style** multiplayer drawing and guessing game built with **Next.js**, **Node.js**, and **Socket.IO**. Players take turns drawing a secret word while others race to guess it in real time.

---

## 📸 Overview

DoodleDash! is a browser-based party game where:

1. One player **draws** a secret word on a shared canvas
2. Other players **guess** the word in a live chat
3. Faster correct guesses earn **more points**
4. The player with the highest score at the end **wins** 🏆

The game features **theme-based rooms**, a **power-up system**, **dark mode**, and a playful **Duolingo-inspired UI**.

---

## 🛠️ Tech Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Frontend Framework** | [Next.js](https://nextjs.org/) | 16.2.1 | React-based app with SSR, routing, and optimizations |
| **UI Library** | [React](https://react.dev/) | 19.2.4 | Component-based UI rendering |
| **Language** | [TypeScript](https://www.typescriptlang.org/) | 5.x | Type-safe frontend development |
| **Styling** | [Tailwind CSS](https://tailwindcss.com/) | 4.x | Utility-first CSS framework |
| **Fonts** | [Google Fonts](https://fonts.google.com/) (Nunito, Poppins) | — | Custom typography via `next/font` |
| **Real-Time Comms** | [Socket.IO Client](https://socket.io/) | 4.8.3 | WebSocket-based event communication |
| **Backend Runtime** | [Node.js](https://nodejs.org/) | — | Server-side JavaScript runtime |
| **HTTP Server** | [Express.js](https://expressjs.com/) | 5.2.1 | REST API and HTTP server |
| **WebSocket Server** | [Socket.IO](https://socket.io/) | 4.8.3 | Real-time bidirectional event-based communication |
| **CORS** | [cors](https://www.npmjs.com/package/cors) | 2.8.6 | Cross-origin resource sharing |
| **Build Tool** | [PostCSS](https://postcss.org/) | — | CSS processing pipeline for Tailwind |
| **Linting** | [ESLint](https://eslint.org/) | 9.x | Code quality and consistency |
| **Canvas** | HTML5 Canvas API | — | Drawing surface for the game |

---

## 📁 Project Structure

```
FSDL_MP/
├── client/                     # Frontend (Next.js)
│   ├── app/
│   │   ├── layout.tsx          # Root layout — fonts, metadata, dark mode script
│   │   ├── page.tsx            # Main page — lobby + game view + state management
│   │   ├── globals.css         # Design system — colors, cards, buttons, animations
│   │   └── favicon.ico
│   ├── components/
│   │   ├── CanvasBoard.tsx     # Drawing canvas + toolbar + status bar
│   │   ├── ChatBox.tsx         # Chat messages + guessing input + power-up panel
│   │   ├── PlayerList.tsx      # Scoreboard sidebar with live scores
│   │   └── ThemeToggle.tsx     # Light/dark mode toggle switch
│   ├── lib/
│   │   └── socket.ts          # Socket.IO client connection config
│   ├── package.json
│   └── tsconfig.json
│
├── server/                     # Backend (Node.js + Express + Socket.IO)
│   ├── index.js                # All server logic — rooms, turns, scoring, power-ups
│   ├── package.json
│   └── test_difficulty.js      # Test script for difficulty system
│
└── README.md                   # ← You are here
```

---

## 🚀 How to Run

### Prerequisites
- **Node.js** (v18 or later)
- **npm** (comes with Node.js)

### 1. Install Dependencies

```bash
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 2. Start the Server

```bash
cd server
node index.js
```
> Server starts on **http://localhost:5000**

### 3. Start the Client

```bash
cd client
npm run dev
```
> Client starts on **http://localhost:3000**

### 4. Play!

1. Open **http://localhost:3000** in your browser
2. Enter your name and pick an avatar
3. **Create a room** (pick a theme + number of rounds) or **Join** with a room code
4. Share the room code with friends
5. Draw, guess, and have fun!

---

## 🎮 Game Features

### 🏠 Room System
- **Create rooms** with a custom room code generated automatically
- **Join rooms** by entering the code
- Up to any number of players per room
- Each room is fully independent (no global state)

### 🎨 Drawing Canvas
- **11 colors** — black, gray, white, red, orange, yellow, green, blue, indigo, violet, pink
- **4 brush sizes** — small, medium, large, extra-large
- **Eraser tool** — toggle between draw and erase mode
- **Clear canvas** button for the drawer
- **Real-time sync** — all strokes broadcast instantly to other players via Socket.IO

### 💬 Chat & Guessing
- Live chat for guessers to type their guesses
- **Correct guess detection** — server automatically checks if the guess matches the secret word
- Chat is **disabled for the drawer** (can't accidentally leak the word)
- System messages for round transitions and celebrations

### ⏱ Turn-Based Rounds
- Configurable **3, 5, or 7 rounds** per game
- **60-second timer** per turn
- Each player gets a turn to draw
- If you're the drawer, you see the word; guessers see `_ _ _ _ _` hints
- **Skip button** — the drawer can skip to the next turn

### 📊 Scoring
- Points = **time remaining × 2** (faster guesses earn more)
- Live scoreboard updates after every correct guess
- Final leaderboard shown at game end with rankings

---

## 🌍 Theme-Based Rooms

Each room has a **theme** that determines the word pool:

| Theme | Emoji | Example Words |
|-------|-------|---------------|
| Animals | 🐶 | cat, dog, lion, tiger, elephant, giraffe, penguin, dolphin |
| Food | 🍕 | pizza, burger, pasta, cake, sushi, taco, cookie, donut |
| Movies | 🎬 | batman, spiderman, avengers, joker, frozen, shrek |
| Tech | 💻 | laptop, keyboard, mouse, server, robot, drone |
| General | 🌍 | tree, car, house, sun, book, clock, umbrella |

The active theme is shown in the **header badge** and the **canvas status bar**.

---

## ⚡ Power-Up System

Players earn power-ups at the **end of each turn** based on performance:

- **Top 3 players** (by score) → guaranteed a random power-up
- **Other players** → 20% chance to receive one
- **Max 1 power-up** per player at a time
- **Drawer cannot use** power-ups (enforced on both server and UI)

### Power-Up Types

| Power-Up | Emoji | Effect | How It Works |
|----------|-------|--------|-------------|
| **Reveal Letter** | 💡 | Reveals one hidden letter to all guessers | Server picks a random hidden index, updates the hint, broadcasts to guessers |
| **Clear Canvas** | 🧽 | Clears the drawing canvas for everyone | Emits `clear_canvas` event to all players in the room |
| **Double Points** | ⚡ | Next correct guess earns 2× points | Sets `activeEffects.doublePoints = true`; auto-resets after one guess or turn end |
| **Extra Time** | ⏱ | Adds 10 seconds to the round timer | Server adds +10 to `room.timeLeft` and broadcasts `timer_update` |

### Fairness Rules
- **No repeats** — tracks last 2 power-ups per player to ensure variety
- **Server-authoritative** — all power-up validation happens on the server; clients can't cheat
- **Drawer restriction** — drawers see their power-up grayed out with "⚠️ Disabled while drawing"

---

## 🌙 Dark Mode

- Toggle between **light** and **dark** mode with the animated sun/moon switch
- Preference is **saved to localStorage** and persists across sessions
- Applied **before first paint** via an inline script to prevent flash of wrong theme
- All components, the canvas toolbar, and background gradients adapt seamlessly

---

## 🎨 Design System

The UI follows a **Duolingo-inspired** design language:

| Element | Style |
|---------|-------|
| **Cards** | `.duo-card` — rounded-3xl, glassmorphism-inspired, subtle borders |
| **Buttons** | `.duo-btn` — chunky with `box-shadow` press effect and scale animation |
| **Colors** | Primary (`#6366F1` indigo), Success (`#58CC02` green), Accent (`#FACC15` yellow) |
| **Fonts** | Nunito (primary), Poppins (secondary) — loaded via `next/font` |
| **Animations** | Floating blobs, bounce-subtle, fade-in transitions |
| **Scrollbar** | Custom styled — thin, rounded, dark-mode aware |

---

## 🔌 Socket Events Reference

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `create_room` | `{ username, avatar, rounds, theme }` | Create a new game room |
| `join_room` | `{ roomCode, username, avatar }` | Join an existing room |
| `draw` | `{ x, y, color, size, type }` | Send drawing stroke data |
| `clear_canvas` | — | Drawer clears the canvas |
| `send_message` | `{ text, username }` | Send a chat message / guess |
| `next_turn` | — | Drawer skips to next turn |
| `reset_game` | — | Reset and play again |
| `use_powerup` | `{ type }` | Activate a power-up |
| `leave_game` | — | Leave the current room |

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `room_created` | `roomCode` | Room was created successfully |
| `room_info` | `{ theme, rounds }` | Room metadata for joining players |
| `players_update` | `Player[]` | Updated player list with scores |
| `current_drawer` | `Player` | Who is currently drawing |
| `your_word` | `word` | Secret word (sent only to the drawer) |
| `word_hint` | `hint` | Hint string like `_ _ _ _ _` (sent to guessers) |
| `word_hint_update` | `hint` | Updated hint after a Reveal power-up |
| `turn_started` | `{ drawerId, round, maxRounds }` | New turn has started |
| `timer_update` | `timeLeft` | Countdown timer tick |
| `receive_draw` | `drawData` | Incoming drawing stroke to render |
| `clear_canvas` | — | Clear the canvas |
| `receive_message` | `{ username, text, senderId }` | Chat message from another player |
| `correct_guess` | `{ username, word }` | Someone guessed correctly |
| `powerup_used` | `{ type, by }` | A power-up was activated |
| `game_over` | `Player[]` | Game ended — final sorted leaderboard |
| `error_message` | `message` | Error (e.g., room not found) |

---

## 👤 Player Object Structure

```typescript
{
  id: string,              // Socket ID
  username: string,        // Display name
  avatar: string,          // Emoji avatar (😀, 😎, 🤖, etc.)
  score: number,           // Total points
  correctGuesses: number,  // Number of correct guesses
  powerUp: string | null,  // "reveal" | "clear" | "double" | "time" | null
  activeEffects: {
    doublePoints: boolean   // Whether 2x points is active
  },
  powerUpHistory: string[] // Last 2 power-ups (for variety)
}
```

---

## 📝 Room Object Structure (Server)

```javascript
{
  players: [],              // Array of Player objects
  currentDrawerIndex: 0,    // Index of current drawer in players array
  currentWord: "",          // The secret word being drawn
  turnActive: false,        // Whether a turn is in progress
  timeLeft: 60,             // Seconds remaining in current turn
  timerInterval: null,      // Reference to the setInterval timer
  roundCount: 1,            // Current round number
  maxRounds: 3,             // Total rounds configured for this room
  theme: "general",         // Word theme for this room
  revealedIndices: []       // Indices of letters revealed by power-ups
}
```

---

## 🧩 Component Breakdown

### `page.tsx` — Main Application
- Manages all game state (players, drawer, word, timer, rounds, power-ups)
- Renders the **lobby** (name input, avatar picker, create/join room) or the **game view**
- Handles all Socket.IO event listeners and emitters
- Shows the **game over** overlay with final leaderboard

### `CanvasBoard.tsx` — Drawing Surface
- HTML5 Canvas with mouse/touch drawing support
- Color palette, brush sizes, eraser, and clear button
- Status bar showing: drawer name, word/hint, timer, round count, theme badge
- Real-time stroke sync via `draw` and `receive_draw` events

### `ChatBox.tsx` — Chat & Power-Ups
- Scrollable message feed with different styles for: chat, system, correct guess, and power-up messages
- Guess input (disabled for drawer)
- **Power-up panel** — shows current power-up with emoji, name, description, and "Use" button
- Power-up card shows **disabled state** (grayed out) when the player is drawing

### `PlayerList.tsx` — Scoreboard
- Lists all players with avatar, name, score, and status badges
- Highlights the current drawer with a yellow glow
- Shows power-up badge next to players holding one (💡, 🧽, ⚡, or ⏱)

### `ThemeToggle.tsx` — Dark Mode Switch
- Animated toggle button with sun/moon emoji
- Persists preference to `localStorage`
- Applies `dark` class to `<html>` for Tailwind dark mode

---

## 🔒 Security & Fairness

| Rule | How It's Enforced |
|------|------------------|
| Only the drawer can draw | Server checks `socket.id === drawer.id` before broadcasting strokes |
| Drawer can't guess | Server ignores messages from the drawer |
| Power-ups can't be faked | Server validates `player.powerUp === type` before applying effects |
| Drawer can't use power-ups | Server blocks + frontend shows disabled UI |
| No duplicate power-ups | History tracking prevents same power-up 3× in a row |
| Points can't be manipulated | All scoring is calculated server-side |

---

## 📄 License

This project was built as a learning exercise for **Full Stack Development**.

---

<p align="center">
  Built with ❤️ using <strong>Next.js + Node.js + Socket.IO</strong>
</p>
