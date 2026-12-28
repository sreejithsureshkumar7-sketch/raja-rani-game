# Raja Rani Game — Design Brief

Approved direction: **Style 2** (user rejected Style 1 cream/maroon/gold
and asked for English only, then approved Style 2). Reference image:
`media-generation-edit-this-ui-ux-design-image-w-0-4377a313-bc2a-419e-b4ba-32c3b74cb58a.webp`
in the owner's media folder.

## System

- Colours: off-white `#FAFBF7` background, deep teal `#0F4C4C` primary,
  coral `#FF6B4A` accent, mustard `#FFC53D` highlight, ink `#1D2A2A`.
- Flat design only: no gradients, no glow, no glassmorphism, no emoji
  icons. Crown / shield / mask / trophy / lock are inline SVG line icons
  in coloured circles.
- Bold chunky rounded headings, chunky 20px-radius cards, dotted details,
  playing-card chits. 360px mobile-first, 44px+ touch targets, WCAG AA
  text contrast (coral text uses the darker `#D94F30` where needed).
- UI language: **English only** — no Tamil, no Tanglish in the interface.

## Screens

1. **Home** — hero chit cards, Play Online (primary), Pass & Play,
   How to Play, Privacy & Security, resume banners for saved games.
2. **Play Online** — Create Room (name + rounds 5/10/20) / Join Room
   (6-character code + name).
3. **Lobby** — big mustard room-code card with Copy Code + Share, live
   player list, host Start (4–10), host remove, leave/end room.
4. **Secret Card** — hidden chit, tap to reveal own role + points + duty,
   Ready flow with pending list, host Continue anyway, auto-hide on
   app/tab switch.
5. **The Court** — Police row revealed, everyone else names only until the result, "Who is the Thief?",
   suspect radio list for the Police, waiting state for everyone else,
   guesses-left counter.
6. **Result / Final** — caught-or-escaped headline, ranked scoreboard
   with round points, winner podium card, Play Again / Next Round.
7. **Pass & Play** — player count chips 4–10, name fields, rounds,
   pass-the-phone chit reveal, same Court/result/final flow.
8. **Tutorial** — 5 steps with progress dots, roles & points table, tips;
   shows on first open, skippable, reopenable from home/help.
9. **Privacy & Security** — safety checklist with shield/lock icons and
   a working Clear all data button.

Sound toggle (WebAudio beeps) and confetti on a correct guess / winner
are included. PWA manifest + icons for Add to Home Screen.
