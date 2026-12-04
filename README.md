# Today

A calm to-do list for the browser and iPhone (as an installable web app). Tasks live in three sections: **Daily**, **Long-term** and **Reminders**. Anything unfinished at local midnight carries over to the next day.

## Features

- **Three sections**, shown as columns on desktop and stacked on mobile.
- **Fast capture.** Type and press Enter, and the field stays focused for the next task. Natural-language dates are detected as you type ("dentist next friday", "pay rent dec 1", "senior goodbye (22nd)"). The date is shown as a chip and removed from the title; tap the chip's × to keep the text as typed.
- **Paste a list** into any add field. Each line becomes a task, with list markers (`-`, `*`, `1.`) removed. A preview lets you fix titles, remove dates that were detected wrongly, and choose the section.
- **Edit inline** by clicking or tapping a title. `…` opens notes and the date picker; Enter saves and closes, and clicking outside closes too.
- **Complete** with the checkbox. Finished tasks collect in a small **Done today** group.
- **Delete** with a swipe left on mobile, the trash icon or `⌫` on desktop. Every delete can be undone (button or `z`).
- **Drag to reorder**, or drag into another section. Order is always manual; dates never reorder tasks.
- **Select several** with shift-click (range) or ⌘/Ctrl-click within a section; on iPhone, press and hold a task, then tap others to add or remove them. Complete, delete or move them together, or drag any selected task to carry the whole selection.
- **Carried over** (Daily only). Rolled-over tasks get their own group with a quiet "from Tue" hint. Nothing turns red and nothing is labelled "overdue". Long-term and Reminders tasks simply stay where they are.
- **Stale prompt.** A Daily task carried 7+ days (configurable) asks "Still want this?" with Keep / Move to Long-term / Delete.
- **History** of the last 30 days, with "Restore to today".
- Dark mode, offline cache, optimistic updates, passwordless sign-in by email.

Keyboard shortcuts (desktop): `n` new task, `1` `2` `3` jump to a section, `↑`/`↓` or `j`/`k` move, `x` complete, `e` edit, `o` details, `⌫` delete, `z` undo, `Esc` close details. Shift-click (or `⇧↑`/`⇧↓`) selects a range within a section and ⌘/Ctrl-click adds or removes one task; `x` or `⌫` then completes or deletes the whole selection, `Esc` clears it.

## Run locally

```bash
npm install
npm run dev
```

Without Supabase settings the app runs in **local mode**: no sign-in, and tasks are stored in this browser only (a "local" badge appears in the header). This is useful for trying it out and for UI work.

```bash
npm test        # date parsing, rollover and timezone tests
npm run build   # type-check and production build (includes the service worker)
```

## Deploy (TL;DR)

1. **Supabase project:** create one at [supabase.com](https://supabase.com) (the free tier is fine).
2. **Database:** in the SQL editor, run every file in [`supabase/migrations/`](supabase/migrations/) in filename order (or `supabase db push` with the CLI).
3. **Email sign-in:** see [Sign-in by email](#sign-in-by-email) below. It takes two minutes and needs no OAuth apps.
4. **Host:** import the repo into Vercel or Netlify with build command `npm run build`, output directory `dist`, and these environment variables from *Project Settings → API*:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. **Redirect URLs:** in Supabase, *Authentication → URL Configuration*, set the Site URL to your deployed URL and add both it and `http://localhost:5173` to the allowed redirect URLs.
6. **iPhone:** open the deployed URL in Safari, tap **Share → Add to Home Screen**, and sign in from inside the installed app (see below).

For local development against Supabase, copy `.env.example` to `.env` and fill in the same two values.

## Sign-in by email

The app sends a one-time **sign-in link and code** by email; there are no passwords and no Google or GitHub setup.

1. *Authentication → Sign In / Providers → Email*: make sure **Email** is enabled. "Confirm email" can stay on.
2. *Authentication → Emails → Templates*: add the code to both the **Magic Link** and **Confirm signup** templates (new users get the second one), for example:

   ```html
   <h2>Sign in to Today</h2>
   <p><a href="{{ .ConfirmationURL }}">Open Today</a></p>
   <p>Or enter this code in the app: <strong>{{ .Token }}</strong></p>
   ```

3. Optional, for a personal app: once you've signed in the first time, turn off *Authentication → Sign In / Providers → Allow new users to sign up*, so nobody else can create an account.

Why the code matters on iPhone: links in Mail open in Safari, and iOS keeps Home Screen apps' storage separate from Safari. So in the installed app, type the code instead of tapping the link. On desktop, either works (open the link in the same browser you requested it from).

Supabase's built-in email sender is rate-limited to a few emails per hour, which is fine for personal use. For more, add your own SMTP provider (for example Resend) under *Project Settings → Authentication → SMTP*.

## How rollover works

There is no server cron job. On load, when the app becomes visible again, and at the next local midnight, the client computes today's date in the device's timezone and calls the `roll_over(today)` database function. That function moves the user's incomplete tasks from earlier days onto today, keeps their section, and (for Daily tasks only) adds the number of days skipped to `rollover_count`. It is idempotent, so several open devices are fine. Completed tasks never roll over. The timezone is also saved to the user's profile.

## Project layout

- `src/App.tsx`: board layout, actions, drag and drop, selection, global shortcuts.
- `src/components/`: `Section`, `TaskRow`, `AddTask`, `CarriedOverGroup`, `StaleCard`, `DoneToday`, `DateChip`, `PasteImportDialog`, `HistoryPanel`, `SettingsPanel`, `LoginScreen`, `Toast`.
- `src/lib/`: `parseTask.ts` (natural-language dates and pasted lists), `dates.ts` (timezone helpers), `rollover.ts` (grouping, sorting, rollover mirror), `repo.ts` (Supabase and local storage backends), `tasks.ts` (TanStack Query hooks).
- `supabase/migrations/`: schema, row-level security, profile trigger, `roll_over`.
