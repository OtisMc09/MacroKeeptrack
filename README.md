# Macro Keep Track

This app now supports Telegram food logging through the same SQLite-backed food log storage used by the web app.

## Telegram bot setup

1. Open Telegram and start a chat with @BotFather.
2. Create a new bot with `/newbot`.
3. Copy the bot token that BotFather gives you.
4. Add it to your local environment:

   ```bash
   TELEGRAM_BOT_TOKEN=your_bot_token_here
   ```

5. Start the server. The bot will begin polling for updates automatically.

## Local development

```bash
npm install
npm run dev
```

This starts:
- the Express server on http://localhost:4000
- the Vite frontend on the Vite dev URL

## Test Telegram food logging

1. Start the app.
2. In Telegram, send `/start` to your bot.
3. Link your account with:

   ```text
   /link your_account your_password
   ```

4. Then send examples such as:

   ```text
   breakfast: 2 eggs, 1 banana
   lunch: chicken rice 650 kcal
   dinner: salmon, salad 500 kcal
   snack: yogurt
   ```

5. Open the web app and check the daily food log page. Telegram-created entries will appear with a Telegram badge.

## Useful bot commands

- `/start` — explain how to use the bot
- `/help` — show examples
- `/today` — show today's food logs
- `/delete_last` — delete the latest entry
- `/summary` — show a simple daily summary

## Notes

- The bot reads `TELEGRAM_BOT_TOKEN` from the environment at runtime.
- Telegram entries are saved to the same backend storage path as web entries.
- Long polling is used for local development.
