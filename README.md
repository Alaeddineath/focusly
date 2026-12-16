<p align="center"><img src="docs/banner.svg" alt="Focusly, a calm focus timer" width="100%"></p>

# Focusly

A calm focus timer for studying, writing, coding or any work that needs your full attention. It uses the Pomodoro rhythm (focus, short break, and a long break every few rounds), ties each session to a task, plays soft rain or waves while you work, and shows you where your time went.

No account, no server, no tracking. Everything stays in your browser and it works offline.

## Features

- **Timer that keeps time.** It counts against the clock, not against ticks, so it stays right when the tab sleeps or you close the page. Come back later and it catches up on every session that ended.
- **Pomodoro cycles.** Focus, short break and long break, with your own lengths and how many rounds come before a long break. Breaks and focus can start by themselves, or wait for you.
- **Tasks with estimates.** Add what you plan to do and how many sessions you think it needs. Pick one, and every focus session counts toward it. You see when a task goes over its estimate.
- **Ambient sound.** Rain, waves, white, pink or brown noise, all made in the browser with the Web Audio API (no audio files). It plays only while you focus and fades out on breaks. A soft chime marks the end of each session.
- **Stats.** Today, this week, your day streak and all-time totals, the last 7 days against your daily goal, a 16-week heat map, the hours you focus best, and where the time went by task.
- **Undo.** Reset, skip, delete or clear by mistake? One tap brings it back.
- **Three languages.** English, French and Arabic, with a full right-to-left layout and proper Arabic plurals.
- **Light and dark.** Follows your system, or pick one. The colours change with the phase: warm for focus, teal for short breaks, indigo for long ones.
- **Notifications** when a session ends while you're in another tab (optional).
- **Backup and restore** as a JSON file.
- **Installable** as an app (PWA), and works with no connection.

## Keyboard

| Key | Action |
| --- | --- |
| Space | Start or pause |
| R | Reset the current timer |
| S | Skip to the next phase |
| N | Add a new task |

## Run it

It's plain HTML, CSS and JavaScript with no build step and no dependencies.

```bash
git clone https://github.com/Alaeddineath/focusly.git
cd focusly
python3 -m http.server 8000
```

Then open http://localhost:8000. You can also open `index.html` straight from disk; only the offline install needs a web server.

To put it online, turn on GitHub Pages for the `main` branch in the repository settings.

## Tests

```bash
npm test
```

The tests use Node's built-in test runner (Node 18 or newer) and cover the timer engine (start, pause, cycles, catching up after sleep, skip, reset, settings changes), the stats (day totals, streaks across months and years, week start, heat levels, per hour and per task), data validation for backups, and the translations (every key in every language, matching placeholders, Arabic plural forms).

## Files

| File | What it does |
| --- | --- |
| `core.js` | Timer engine, settings, stats and data checks. Pure functions, no DOM. |
| `sound.js` | Ambient noise and the chime, built with the Web Audio API. |
| `i18n.js` | English, French and Arabic text. |
| `app.js` | The interface. |
| `styles.css` | Layout and themes. |
| `sw.js` | Service worker for offline use. |

## Privacy

Focusly stores your tasks, sessions and settings in your browser's local storage. Nothing is sent anywhere. Use **Settings → Download backup** to keep a copy or move it to another device.

## License

MIT
