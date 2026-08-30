## Customizing it

- Change colors, panel sizing, opacity, and slideshow zoom in the variables at the top of `style.css`.
- Change radio URLs, volume, refresh timing, slideshow timing, and update text length in `CONFIG` at the top of `script.js`.
- Edit `Config.serverRules` in `shared/config.lua`. Each `[[...]]` entry is one rule or section heading, and its line breaks are preserved in the UI.
- Change Discord fetch, display, and refresh limits in `Config.discordUpdates`.

## Discord updates

Set these convars in `server.cfg`:

```cfg
set loadscreen_discord_bot_token "YOUR_BOT_TOKEN"
set loadscreen_discord_channel_id "YOUR_CHANNEL_ID"
set loadscreen_discord_refresh_seconds "60"
```

The bot needs View Channel and Read Message History permissions. Message Content Intent must be enabled. Forwarded messages are supported. This uses Discord's REST API, so the bot appearing offline is normal.

Define these convars before `ensure loadscreen`. After changing the resource or its convars, restart it and reconnect.
