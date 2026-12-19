# VIKI for Android

VIKI tracks household groceries by batch, quantity, location and estimated time remaining. The Android app runs the mobile interface in a bundled WebView and saves inventory locally in SQLite.

## QOL preview · 0.5.2-beta

[Download VIKI](downloads/viki-qol.apk) · [SHA-256](downloads/viki-qol.apk.sha256)

Install this APK over VIKI or VIKI QOL to keep your inventory. This version removes games and cash profiles. Older backups still restore your groceries and settings, and the app ignores retired game data. The debug-signed preview keeps the same package ID (`dev.viki.app.qol`) and signing certificate. If you still use the original VIKI Beta, it has separate storage. Export JSON there and import it in **VIKI → Settings → Storage**. Import replaces the preview’s local data.

## Chat

Type **add** and press Enter, or type **move** or **used** followed by Space. Tap a suggestion or use Space to accept it. **Help** opens examples on demand. Tapping an example fills the field for editing.

| Example | Result |
| --- | --- |
| `add (Cookies; Chocolate Chip.4, Milk, Eggs)` | Adds four chocolate chip cookies, one milk and one batch of eggs. |
| `add (Milk: Shamrock.2, American Cheese: Kraft.5, Milk: Chocolate 2%) From (2) days ago` | Stores three distinct products with quantities 2, 5 and 1. The date applies to every item. |
| `add (Eggs) From (1) week ago` | Starts the countdown a week earlier. |
| `move (Milk: Shamrock) to (Freezer)` | Moves one selected batch. The current location is disabled. |
| `used (Milk: Shamrock) (1)` | Deducts one unit. For a batch of one, omit the count. |
| `used (Eggs) (all)` | Finishes the selected batch immediately. |
| `What is expiring` | Shows expired items and items due within three days. |
| `Full inventory` | Shows all batches, soonest first. |
| `VIKI add two milks and move bread to the freezer` | Requests a powered proposal. Review it and reply CONFIRM or CANCEL. |

Type a comma between foods. VIKI adds the space for you. Put the preset name first and separate the brand or flavor with `;` or `:`. Type a period followed by the count, as in `Chocolate Chip.4` or `Chocolate Chip .4`. Omit the count for one unit.

To backdate the batch, tap **From…** or type **F** after the closing parenthesis and press Space. Enter a number, Space, **d** or **w**, then Space.

Preset additions save immediately. Missing foods prompt for shelf life in offline mode. With powered mode enabled, VIKI can request the missing details. Review unfamiliar foods before saving. Use the underlined names in completed results to edit a batch. Pending proposals have no edit links.

VIKI greets you once every 12 hours. Reopening sooner resumes the current conversation. Scroll above the next greeting and tap **↑ Show History** to read earlier conversations. Chat stays on this device for seven days and is excluded from backups and cloud sync. Archived messages are read-only.

## Assets and presets

Tap any row to edit the name, count, unit, location, category, date, shelf life, note or favorite. **Delete** removes that batch after confirmation. Location colors follow the current theme.

Check **Opened** to track an individual package. Review the opening time and use-within days before saving. VIKI separates one opened unit from the sealed quantity and uses the earlier of the original deadline and the opening deadline. The same estimate drives inventory, reports and alerts.

**Settings → Advanced → Tags & Preset Info** searches 791 built-in grocery names by food, category or location. Tap a match to edit it. Changes apply to future additions. Backups store customizations and exclusions, with the base catalog supplied by the app.

Planning references include [USDA FoodKeeper](https://www.foodsafety.gov/keep-food-safe/foodkeeper-app) and the [cold food storage chart](https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts). The catalog groups similar foods and uses editable estimates, including conservative reminders for dairy where guidance depends on a package date. Follow package instructions and safe temperature guidance. A countdown cannot establish that food is safe.

**Notifications** keeps alerts and email activity readable after marking them read. Personal scheduled reminders are retired.

## Android build

Install a full JDK 17 or later, Android SDK 35 and Build Tools 35.0.0. Set JAVA_HOME and ANDROID_HOME, then run the following from the repository root.

```sh
bash scripts/android-build.sh -PqolPreview testDebugUnitTest assembleDebug lintDebug
```

Omit `-PqolPreview` to build the original package ID. In-place updates require the original signing certificate. The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. See [Android development notes](android/README.md).

For interface regression tests with Node and Chromium, run `npm ci` and `npm test`. Set CHROMIUM_PATH if Chromium is outside /usr/bin. Check cold launch, virtual keyboard composition, insets and native notifications on a physical phone before release.

### Storage location, usage, and weekly backups

Settings → Storage shows the active database location, exact current JSON data size, SQLite file usage on Android (origin usage estimates in browsers), selected backup folder, last backup, and backup file totals. Size updates follow local saves and refresh while Settings is open. SQLite reuses freed pages, so deleting items can shrink the JSON payload while the allocated database file remains steady.

Choose a folder using Android’s system folder picker. The live SQLite database stays in app-private storage; arbitrary document folders cannot safely host a live SQLite database. The selected folder stores portable JSON copies, and choosing another folder preserves existing local inventory and earlier copies. Choose a local folder you control: backup files are unencrypted JSON and can contain reminder text and recipient addresses. No broad file permission or Google service is needed.

Enable weekly backups explicitly. Android schedules battery-friendly approximate weekly checks, restored after reboot/unlock; Doze, force-stop, or inaccessible folder grants can delay them. The app skips unchanged data, verifies new file contents before accepting the backup, and retains a configurable 4/8/12 automatic weekly copies. Manual dated copies are never rotated. No attachments or large image assets are included. Provider credentials are excluded.

Manual Export/Import remains available even without a selected folder. The HTML version supports directory backups where the browser implements folder access, with checks only while VIKI is open; other browsers use ordinary downloads/uploads. Browser permissions may need renewal. Weekly copies have the same version-1 JSON format as manual exports; appearance and permission choices remain device-specific.

Supabase support remains available but is not required or expanded in this update. On-device-only storage is the default.

## Local data and backups

Use **EXPORT** or **Settings → Export data** to save a versioned JSON backup. Browser and APK exports use the same format, retaining inventory, presets, favorite rules, reminders, and model preferences. Import validates the package before replacing those fields; export first if you need to retain the current registry. Android uses the system document picker, and the browser downloads/uploads a file. No broad file-access permission is required.

Connection credentials and device notification permissions/history are not part of the portable backup. Reconfigure notification choices on each device. Clearing browser site data, clearing Android app data, uninstalling, or losing the device can remove the local database. Browser storage may also be evicted by the browser. Keep exported backups outside the app; optional cloud copies are another explicit backup path. Save failures are shown in the app rather than silently switching to temporary storage.

## Supabase — optional cloud copy

Supabase is disconnected by default. Existing Email authentication, Auth/PostgREST endpoints, the `viki_state` JSON state column, and owner-based Row Level Security remain supported. Local changes do not automatically upload, download, or merge with another device.

1. Create a Supabase project and enable Email authentication.
2. Run [`supabase-schema.sql`](supabase-schema.sql) once in the project's SQL editor. It creates `viki_state`, enables Row Level Security, and restricts each row to its authenticated owner. Existing projects with that schema do not need a different storage table.
3. Create an Email user in Supabase Authentication.
4. Open **Settings → Supabase — Optional Cloud Copy**, enter the project URL, browser-safe anon key, login email, and password, then select **CONNECT**. Connecting authenticates without replacing local data.
5. Choose **UPLOAD_LOCAL_COPY** to replace the account's cloud registry, or **DOWNLOAD_CLOUD_COPY** to replace this device's registry. Both transfers require an explicit confirmation. Export a backup first if both copies matter.

There is no automatic conflict resolution: the selected whole-registry copy wins. Device notification settings/history stay on the device. Disconnecting preserves local inventory and reminders. Restarting the app does not automatically connect to Supabase; saved connection/session information is used only when explicitly connecting.

Never enter a `service_role` key. The password is used for sign-in and is not persisted; connection details and the resulting refresh session are retained in the app's browser storage. Credentials are excluded from exports. No Supabase SDK or npm runtime dependency is required: the app uses documented HTTPS Auth and PostgREST requests. Testing against mocked endpoints does not validate authorization or schema in your live project.

## Local notifications and reminders

Open **Settings → On-device Notifications** and enable alerts explicitly. Choose daily summaries, item milestones, or both, then select **SAVE_NOTIFICATIONS**.

- Daily summaries use the device's local time and list items with three days or less remaining, including expired stock. Empty summaries are skipped. Keeping daily summaries enabled deliberately repeats that daily review.
- Optional item milestones fire once per inventory batch/shelf-life revision at 30%, 15%, and expiration. Percentage warnings apply only when more than three days remain. Catch-up chooses the most recent crossed milestone rather than sending every old stage; delivery history prevents the same stage repeating hourly.

Android persists schedules and delivery history in SQLite and schedules the next needed alarm instead of polling hourly. Grant notification permission to display alerts. **ALLOW_PRECISE_REMINDERS** opens Android's separate exact-alarm access setting; with that access the scheduler uses alarms allowed during Doze. Without it, scheduling is approximate and may be delayed. Android's own alarm limits still apply; exact-alarm access is not an unconditional delivery guarantee.

The app restores schedules after reboot, app updates, and clock/timezone changes. Storage is credential-protected: reboot recovery occurs after the first unlock. Powering off, force-stopping the app, revoking permissions, or disabling notifications can prevent delivery. Open VIKI again after a force-stop. Test locked-screen and extended-idle delivery on the actual target phone before relying on important reminders.

The APK declares `INTERNET` for optional integrations, `POST_NOTIFICATIONS` for visible alerts, `RECEIVE_BOOT_COMPLETED` to restore schedules, and `SCHEDULE_EXACT_ALARM` for optional precise delivery. It does not request Google account, contacts, SMS, location, microphone, broad storage, or unrestricted battery access.

## Filters and sorting

The **Search assets // Filters** area starts closed. Use its arrow to show or hide the complete search and filter area without clearing the active view.

The asset registry can be filtered by:

- Location: all, fridge, freezer, or cupboard.
- Search text across name, category, and location.
- Category.
- Status: all, fresh, expiring soon, expired, or hide expired.
- Quantity: all, low quantity, stocked, or fractional.
- Age: all, added today, added this week, added this month, or never used.
- Days left: minimum and maximum degradation days remaining.
- Added date range: added on/after and added on/before.

Sort options include expiration soonest, name, location, recently added, quantity low-to-high, quantity high-to-low, and oldest added.

## AI configuration

AI is optional and disabled through **NO_LLM mode** by default. To opt in, disable NO_LLM mode, enter a Venice API key in **Settings**, then select **Save AI settings**. The desktop HTML version can also use local Ollama mode; the APK blocks its cleartext HTTP endpoint. No API key is included in the source or data exports. The key is stored only in the current browser's `localStorage`. VIKI sends the current inventory snapshot and browser device timestamp to the configured service.

AI responses are required to be JSON objects with this shape:

```json
{
  "message": "Acknowledged, Operator. ...",
  "actions": []
}
```

Supported actions are validated before being applied:

- `add_item`
- `consume_item`
- `modify_item`
- `remove_item`
- `set_view`
- `update_settings`

VIKI receives a persistent identity system prompt and recent conversation context on every model request. Venice requests automatically enable web search and citations when the model determines that current information is needed, allowing VIKI to answer forecast, headline, and other live-information questions. Local Ollama can answer from its own knowledge but does not gain a web-search backend from VIKI.

Historical additions accept `today`, `yesterday`, and relative day phrases such as `add eggs from two days ago` or `add 3 milk. I bought it two days ago`. Purchase/storage attribution clauses are removed before the item name is normalized, so the latter stores the asset as `milk`, not `milk i bought it`. VIKI stores the derived historical timestamp and calculates degradation from that actual stored date. For example, an item with a seven-day shelf life entered as stored two days ago displays approximately five days remaining. Explicitly dated stock is kept as a separate batch from same-name stock received on another date so each batch retains the correct degradation timeline.

Use `analyze ITEM` for a web-supported shelf-life review. Inventory cards do not trigger analysis when selected. If current sources suggest that the stored total timeline is wrong, VIKI shows the current and proposed timelines and their calculated days remaining, then waits for confirmation. Analysis can update only `shelfLife`; it explicitly preserves `addedDate`, quantity, and location.

VIKI remains the conversational identity when a request needs model-powered interpretation. During that processing the header and response label display `VIKI [POWERED]`, without presenting a separate assistant persona. Approximate commands can be resolved with a natural “Did you mean…?” question and confirmed by replying `yes`. Common variants such as `delete everything`, `remove all items`, `clear the whole inventory`, and `wipe all assets` request a full registry clear and always require confirmation before any data is removed.

The **DAILY** shortcut sends the exact `Daily briefing` command. That exact command retrieves only the current day's conditions, high, low, and precipitation from Open-Meteo, followed by six recent world stories from The Guardian Open Platform with each article's headline, source, date, and summary. It renders once under **DAILY BRIEFING** directly from verified API fields and never invokes the language model. Under **Settings → Daily Briefing APIs**, configure the location, choose Fahrenheit (the default) or Celsius, and enter the Guardian developer key. Other weather phrasings—including `what's the weather tomorrow?` and the apostrophe-free `whats the weather tomorrow?`—retrieve the required Open-Meteo forecast days before the configured language model responds. Other briefing and headline requests similarly use fresh Guardian data. After a briefing, commands such as `read article 5`, `expand on article 2`, or `summarize article 1` send only the selected article's full Guardian text to the model for a detailed original summary; VIKI reports when API data or article text is unavailable rather than inventing details.

Settings include optional EmailJS degradation alerts. When enabled and fully configured, VIKI sends a one-time alert when an asset displays exactly 30% remaining and another one-time alert when it displays exactly 15% remaining, but only while more than three days remain. These percentage milestones do not fire merely because an asset is below either percentage, and they are suppressed at three days or less to avoid duplicating the short-term alert. VIKI continues to send one alert per item/day for assets with fewer than four days remaining, including degraded assets, until the item is removed from inventory. Supply recipient addresses plus an EmailJS service ID, template ID, and public key; the template receives `to_email`, `item_name`, `quantity`, `location`, `days_left`, `percentage_remaining`, `alert_type`, and `message`. EmailJS browser public keys are supported, but Twilio SendGrid secret API keys must remain on a trusted server and must not be placed in this browser application.
