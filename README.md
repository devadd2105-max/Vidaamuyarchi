# Vidaamuyarchi (விடாமுயற்சி)

> Relentless effort. A personal training and health dashboard for the 15-week push to **15 March 2027**.

Goal: lean, strong, IPPT-ready. 89.9 kg (3 Dec 2026) → about 77 kg by 15 Mar → 70 kg by mid-May 2027.

## Plan

One installable web app (PWA) for Windows, iPad and Android, with the same data on every device.

### Screens
1. **Today**: session card with per-exercise checkboxes and set/weight log, rings for water (3 L), calories (2,200), protein (160 g) and steps, streak counter, countdown to 15 Mar.
2. **Weight**: daily entries, 7-day average and target curve in one chart; on-track status and projected date for 70 kg.
3. **Food**: photo plus grams gives an editable calorie and protein estimate; saved meals.
4. **Body**: steps, active calories and body fat % from the watch; waist, 2.4 km time trial, push-up and sit-up tests.
5. **Plan**: the full 15-week schedule and workout history.

### Features
- Streaks for workouts, water, food logging and weigh-ins (rest days do not break a streak)
- Notifications: morning weigh-in, session reminder, water nudges, evening food-log nudge
- Sunday weekly report with average weight, rate of loss and a calorie adjustment hint
- Watch data from Samsung Health via a Health Sync export to Google Sheets (batched, not live)

### Build order
1. Today, Weight chart, water, streaks
2. Food photo calories (serverless function holds the AI key)
3. Watch sync, weekly report, polish

### Stack (proposed)
- PWA hosted free (GitHub Pages or Netlify)
- Free cloud database with login for cross-device sync (Supabase or Firebase)
- Small serverless function for photo calorie estimates
- Health Sync to Google Sheets for Samsung watch data

## Status
Planning. Nothing built yet.
