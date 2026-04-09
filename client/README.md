# DoodleDash! — Client

This is the **frontend** for DoodleDash!, built with [Next.js](https://nextjs.org/) 16 and [React](https://react.dev/) 19.

## Quick Start

```bash
npm install
npm run dev
```

Opens at **http://localhost:3000** — requires the server running on port 5000.

## Tech

- **Next.js 16** — App Router, SSR, `next/font` for Nunito & Poppins
- **React 19** — Hooks-based state management
- **TypeScript 5** — Full type safety
- **Tailwind CSS 4** — Utility-first styling with custom design tokens
- **Socket.IO Client 4.8** — Real-time WebSocket communication

## Structure

```
app/
  layout.tsx       # Root layout, fonts, dark mode init
  page.tsx         # Main game logic + lobby UI
  globals.css      # Design system (colors, cards, buttons, animations)

components/
  CanvasBoard.tsx  # Drawing canvas + toolbar
  ChatBox.tsx      # Chat messages + power-up panel
  PlayerList.tsx   # Live scoreboard
  ThemeToggle.tsx  # Light/dark mode switch

lib/
  socket.ts        # Socket.IO client connection
```

See the [main README](../README.md) for full project documentation.
