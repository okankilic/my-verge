# Siri voice control

Wishcrumbs can add, start and finish plans by voice through Siri on iOS 16 and later. There are two routes. The App Intents phrases below need Apple's Shortcuts app on the phone: iOS runs them through it, and with it deleted Siri says "Wishcrumbs hasn't added support for that". SiriKit Lists (see "Without the Shortcuts app") works without it. This is the readable copy of how it works; `CLAUDE.md` points here, so keep the two in sync.

## What you can say

Every phrase names the app. Siri asks for whatever the phrase leaves out, and each command opens the app.

Say the phrase on its own; Siri asks for the title afterwards. A title can't be part of the phrase ("Add buy milk to Wishcrumbs" won't match), because App Shortcut phrases only take a fixed kind, verb or an existing plan.

| You say (English) | Siri asks | Then the app |
| --- | --- | --- |
| "Add a plan to Wishcrumbs", "Add a plan in Wishcrumbs", "Add to Wishcrumbs", "Add something to Wishcrumbs", "New plan in Wishcrumbs", "New Wishcrumbs plan", "Create a plan in Wishcrumbs", "Wishcrumbs add a plan" | "What's the plan?" | opens the New plan form with the title filled in; you check it and tap Save |
| "Add a task to Wishcrumbs", "Add a routine in Wishcrumbs" | "What's the plan?" | the same, with the form on Task or Routine (a routine starts with its Daily reminder, or its verb's own default) |
| "Add a plan to Read in Wishcrumbs", "Add a Read plan in Wishcrumbs" (any verb) | "What's the plan?" | the same, with the form on that verb and its default kind when none is spoken (Pay and Remember start as routines with their Monthly and Yearly reminders, Call and Buy as tasks) |
| "Start a plan in Wishcrumbs", "Start a plan with Wishcrumbs", "Wishcrumbs start a plan", "Start *plan* in / with / on Wishcrumbs" | which plan (unstarted plans only), then "Start "*plan*"?" | starts it: switches to Now and highlights it |
| "Mark a plan as done in Wishcrumbs", "Wishcrumbs mark a plan as done", "Finish a plan in Wishcrumbs", "Mark *plan* as done in Wishcrumbs", "*plan* is done in Wishcrumbs", "I finished *plan* in Wishcrumbs", "Finish *plan* in Wishcrumbs" | which plan, then "Mark "*plan*" as done?" | marks it done: confetti, chime, then the reflection sheet |

"Finish" is only a spoken trigger; Siri's replies and the app still say "done".

Each English phrase has one translation in `ios/App/App/<lang>.lproj/AppShortcuts.strings`. Some of them:

| | German | Spanish | Turkish |
| --- | --- | --- | --- |
| Add | "Plan zu Wishcrumbs hinzufügen", "Neuer Plan in Wishcrumbs", "Wishcrumbs Plan hinzufügen" | "Añadir un plan a Wishcrumbs", "Nuevo plan en Wishcrumbs", "Wishcrumbs añade un plan" | "Wishcrumbs için plan ekle", "Wishcrumbs ile yeni plan", "Wishcrumbs plan ekle" |
| Add a kind | "Aufgabe zu Wishcrumbs hinzufügen" | "Añadir tarea a Wishcrumbs" | "Wishcrumbs için yeni görev ekle" |
| Add to a verb | "Plan zu Lesen in Wishcrumbs hinzufügen" | "Añadir un plan a Leer en Wishcrumbs" | "Wishcrumbs ile Oku planı ekle" |
| Start | "Plan in Wishcrumbs starten", "*Plan* mit Wishcrumbs starten" | "Empezar un plan en Wishcrumbs", "Empezar *plan* con Wishcrumbs" | "Wishcrumbs ile plan başlat", "Wishcrumbs ile başlat: *plan*" |
| Done | "Plan in Wishcrumbs erledigen", "*Plan* ist in Wishcrumbs erledigt", "Ich habe *Plan* in Wishcrumbs erledigt" | "Marcar un plan como hecho en Wishcrumbs", "*plan* está hecho en Wishcrumbs", "Terminé *plan* en Wishcrumbs" | "Wishcrumbs ile planı bitir", "Wishcrumbs ile *plan* bitti", "Wishcrumbs ile bitirdim: *plan*" |

Verbs and kinds use the app's own names (de Lesen, Aufgabe; es Leer, Tarea; tr Oku, Görev). The Turkish phrases never attach a suffix to the app name or a plan title.

If the plan is already started, Siri says "It's already on Now." If it's already done, Siri says "It's already done." If it was deleted, Siri says "That plan isn't here anymore. Pick another?" In each case nothing changes.

## Without the Shortcuts app (SiriKit Lists)

SiriKit's Lists domain is handled by Siri itself, so these should work even when the Shortcuts app is deleted. **Untested:** confirm it on a device with Shortcuts removed (Testing, step 9) before relying on it. Apple lists this domain as legacy support. Both intents are restricted while the phone is locked (`INIntentsRestrictedWhileLocked`), so plan titles never show on the lock screen; a title that only partly matches is confirmed before it's marked done. The title goes inside the phrase. Siri asks for access the first time, or you allow it in Wishcrumbs › Settings › Siri › Enable.

| You say (English) | Then |
| --- | --- |
| "Add buy milk to Wishcrumbs" | the plan is saved at once (verb Do, type Plan, or the verb's default kind: Call and Buy save as tasks), with no form, and Siri confirms. Next time you open the app it's at the top of the Trail with an "Added from Siri" toast |
| "Add milk to my Buy list in Wishcrumbs" | the same, on the verb the list names (its English or localized name, e.g. Kaufen); an unknown list name gives Do; a retired verb's list goes to the verb it merged into (Try to Have, Collect to Get, Workout to Do) |
| "Add rent to my Pay list in Wishcrumbs" (Pay or Remember) | these verbs need a reminder, so nothing is saved; the New plan form opens with the title next time you open the app |
| "Mark buy milk as completed in Wishcrumbs" | Siri finds active plans by title (exact first, then containing it) and asks which one when several match; next time you open the app it's marked done (confetti, chime, reflection sheet) |

There's no Start here: the Lists domain has no matching intent. Siri speaks its own system replies for these, so they don't use the app's catalogs.

**How it runs:** `INIntentsSupported` in `Info.plist` lists `INAddTasksIntent` and `INSetTaskAttributeIntent`, and `AppDelegate.application(_:handlerFor:)` hands them to `SiriListsHandler.swift` in the app's own process (no Intents extension), often with the app launched in the background and no web view. So the handler only pushes `{action: "save", title, categoryId?}` or `{action: "finish", id}` onto `SiriInbox`. That queue is a file, `Documents/siri_inbox.json`, so it survives the background launch; the plugin fires `voiceCommand` when a command arrives and whenever the app becomes active with commands waiting. `App.tsx` runs a save through `createItem` (the same builder as the form) once hydrated, or queues a draft for Pay and Remember (`REMINDER_DEFAULTS`).

## How it works

1. **The intent runs in the app.** The intents are App Intents in the App target (not an extension), and each one sets `openAppWhenRun`. iOS opens Wishcrumbs and runs `perform()` in the app's own process.
2. **Siri reads plans straight from storage.** `PlanStore` reads `Documents/wishcrumbs_bucket_items_v1.json`, the file `src/services/storage.ts` writes through `@capacitor/filesystem` (`Directory.Data` is the Documents folder on iOS). It reads only `id`, `title`, `status`, `startedAt`, `categoryId` and `type`, and skips entries it can't read. `PlanQuery` suggests every active plan in Journal order and matches spoken titles case- and accent-insensitively. Start narrows the list to unstarted plans (`StartablePlans`). Each plan shows its verb as the subtitle, plus Task or Routine.
3. **A locked phone unlocks first.** Every intent sets `authenticationPolicy = .requiresAuthentication`, so Siri never reads plan titles out on the lock screen.
4. **Start and Done confirm in Siri.** `requestConfirmation` asks "Start "x"?" or "Mark "x" as done?", mirroring the app's inline confirms. Before asking, the intent re-reads the plan so a stale choice can't start a finished plan.
5. **The command is handed over.** `perform()` pushes a command (`{action: "add", title, type, categoryId?}` or `{action: "start" | "finish", id}`) onto `SiriInbox`, a file-backed queue (`Documents/siri_inbox.json`) in `SiriInboxPlugin.swift`, and posts a notification. The plugin then fires `voiceCommand`.
6. **The web app takes it.** `onVoiceCommand` in `src/services/siri.ts` drains the queue with `getPending` at mount and on every `voiceCommand`, so a cold launch still delivers the command. Unknown fields are dropped.
7. **`App.tsx` acts.**
   - **Add:** the draft `{ title, categoryId, type }` joins `queuedDrafts`, the queue shared drafts use. It opens `ItemFormDrawer` once hydrated and while the form is closed. The form takes the draft's category and type and fills in a required reminder through `requiredRecurrence`. Nothing is saved until you tap Save.
   - **Start and Done:** the command waits in `pendingVoice` until hydration ends, then the plan is looked up by id and passed to `handleStart` or `handleToggleComplete`, just like a tap after the inline confirm. If the plan is gone, a toast says "That plan isn't here anymore. Pick another?"
8. **Plan names stay fresh.** Once each items write lands, `notifyPlansChanged()` calls `WishcrumbsShortcuts.updateAppShortcutParameters()`, so phrases that name a plan know the current titles.

## Files

- `ios/App/App/SiriIntents.swift`: `PlanStore`, `PlanVerb` and `PlanKind` (`AppEnum`s), `PlanEntity`, `PlanQuery`, `StartablePlans`, the three intents (`AddPlanIntent`, `StartPlanIntent`, `FinishPlanIntent`) and the phrases (`WishcrumbsShortcuts`).
- `ios/App/App/SiriInboxPlugin.swift`: the file-backed `SiriInbox` queue and the `SiriInbox` Capacitor plugin (`getPending`, `plansChanged`, `siriStatus`, `requestSiri`, `voiceCommand` event), registered in `MainViewController.swift`.
- `ios/App/App/SiriListsHandler.swift`: SiriKit Lists handling (`INAddTasksIntent`, `INSetTaskAttributeIntent`), returned by `application(_:handlerFor:)` in `AppDelegate.swift`.
- `ios/App/App/<lang>.lproj/InfoPlist.strings`: `NSSiriUsageDescription` in en, de, es and tr.
- `ios/App/App/<lang>.lproj/AppIntentVocabulary.plist` (en, de, es, tr): example phrases for `INAddTasksIntent` and `INSetTaskAttributeIntent`. App Store Connect wants them for every language the app ships, or it warns with ITMS-90626. Keep them in step with the SiriKit table above, with every example naming Wishcrumbs.
- `ios/App/App/Localizable.xcstrings`: intent titles, descriptions, parameter prompts, dialogs, verb and kind names (de, es, tr; English is the key).
- `ios/App/App/de.lproj/AppShortcuts.strings` (and `es.lproj`, `tr.lproj`): the Siri phrases, one translation per English phrase. They're `.strings` files, not a string catalog, because `AppShortcuts.xcstrings` needs iOS 17 and the app targets iOS 15.
- `src/services/siri.ts`: `onVoiceCommand` and `notifyPlansChanged` (inert unless running natively on iOS).
- `src/App.tsx`: `queuedDrafts` / `formDraft` (shared with share-sheet drafts) and `pendingVoice`.
- `src/components/ItemFormDrawer.tsx`: a new plan takes `draft.categoryId` and `draft.type` when present.

## Setup

SiriKit Lists needs the **Siri** capability: `com.apple.developer.siri` in `App.entitlements`, Siri switched on for `com.okankilic.wishcrumbs` in the Apple Developer portal, and the App Store profile regenerated and refreshed in Codemagic's Code signing identities (Codemagic fetches profiles but doesn't create them). `NSSiriUsageDescription` is localized in `<lang>.lproj/InfoPlist.strings`.

The App Intents themselves need no extra capability. App Intents need no Siri entitlement, no extra target and no new provisioning profile of their own. The App target must link `AppIntents.framework` (as Optional, since iOS 15 doesn't have it) in `project.pbxproj`. `import AppIntents` alone builds and runs, but Xcode then skips writing `Metadata.appintents` ("Metadata extraction skipped. No AppIntents.framework dependency found."), so iOS never registers the phrases. Codemagic's "Check the Siri shortcuts shipped" step unzips the `.ipa` and fails the build when that metadata or one of the three intents is missing. `INAlternativeAppNames` in `Info.plist` adds "Wish Crumbs" as a spoken name, so Siri still matches when it hears two words. Every Siri type is `@available(iOS 16.0, *)`. The app still targets iOS 15, where the shortcuts simply don't appear. String catalogs need Xcode 15 or later; Codemagic uses `xcode: latest`.

## Testing

There's no local Mac, so test on a TestFlight build from Codemagic `ios-testflight`:

1. Install the build and open Wishcrumbs once (iOS registers the phrases on first launch).
2. In the Shortcuts app, Wishcrumbs lists Add a plan, Start a plan and Mark a plan as done.
3. "Hey Siri, add a plan in Wishcrumbs": Siri asks for the title, then the form opens filled in.
4. "Add a routine in Wishcrumbs": the form is on Routine with a Daily reminder. "Add a plan to Pay in Wishcrumbs": the form is on Pay with a Monthly reminder.
5. "Start a plan in Wishcrumbs": Siri offers only unstarted plans and confirms, then the app lands on Now with the plan highlighted.
6. "*plan* is done in Wishcrumbs": Siri confirms, then confetti and the reflection sheet.
7. Close the app from the switcher and repeat steps 3 and 5: the command still runs once the journal has loaded.
8. Set the device language to German, Spanish or Turkish and repeat with that language's phrases.
9. SiriKit: in Wishcrumbs › Settings › Siri tap Enable, delete the Shortcuts app, then say "Add buy milk to Wishcrumbs". Siri confirms, and opening the app shows the plan on top of the Trail with a toast. If Siri says the app hasn't added support, SiriKit needs Shortcuts too.
10. "Add rent to my Pay list in Wishcrumbs": opening the app shows the form on Pay with a Monthly reminder. "Mark buy milk as completed in Wishcrumbs": opening the app plays confetti and opens the reflection sheet.

## Extending

- **Phrases:** add the English phrase in `WishcrumbsShortcuts` and its translations under the same key (`${applicationName}`, `${kind}`, `${category}`, `${plan}`) in each `<lang>.lproj/AppShortcuts.strings` (one value per key; a new language gets its own `.lproj` file, added to the `AppShortcuts.strings` variant group in `project.pbxproj`). Every phrase must contain the app name. An app can have at most 10 App Shortcuts (there are 3). Each phrase uses at most one parameter besides the app name, and every translation within a language must be different from the others.
- **Verbs and kinds:** `PlanVerb` must match `DEFAULT_CATEGORIES` (`src/data/categories.ts`) and `PlanKind` must match `PLAN_TYPES` (`src/types/index.ts`). Add their names to `Localizable.xcstrings` too, using the same words as `category.<id>.verb` and `type.<kind>` in `src/i18n/locales`.
- **Copy:** Siri's dialogs follow the app's tone and wording rules: warm, "you", "done" for finishing, the title in quotes.
- **Android:** Google Assistant App Actions aren't built. They'd need `shortcuts.xml` and a deep link into `MainActivity` handing the same commands to `siri.ts`.

## Troubleshooting

- **"Wishcrumbs hasn't added support for that with Siri":** Siri heard the app name but matched no phrase. Check these in order:
  1. **Registration.** Swipe down on the Home Screen and search "Wishcrumbs" in Spotlight. Add a plan, Start a plan and Mark a plan as done should show under the app (the Shortcuts app lists them too, but Siri doesn't need that app). If they're missing, the App Intents metadata didn't ship. Check the Codemagic log for `appintentsmetadataprocessor` warnings ("Metadata extraction skipped" means the App target lost its `AppIntents.framework` link; see Setup) and the "Check the Siri shortcuts shipped" step, which looks for `Payload/App.app/Metadata.appintents` in the `.ipa`. With Xcode attached, the app logs `[Siri] App Shortcuts: 3` at launch.
  2. **Siri access.** Settings › Apps › Wishcrumbs › Siri › "Use with Ask Siri" is on. Switch it off and on to make Siri reload phrases.
  3. **Wording.** Say a phrase from the table as it stands, with no title inside it.
  4. **First launch.** Open the app once after installing or updating. iOS can take a few minutes after an install to list the actions in Spotlight and Shortcuts, so wait a little before treating them as missing.
  5. **The Shortcuts app.** App Intents phrases need it installed. Without it, use the SiriKit phrases ("Add buy milk to Wishcrumbs").
- **A plan named in a phrase isn't recognized:** the titles refresh after the app saves its plans (`plansChanged`). Open the app once, or use the general phrase ("Start a plan in Wishcrumbs") and pick from the list.
- **Siri confirms after the app has opened:** every intent sets `openAppWhenRun`, so iOS may bring the app forward before the confirm and the "already on Now" lines. If that feels off on a device, move the checks and the confirm ahead of opening the app (iOS 17's `ForegroundContinuableIntent`), or drop the Siri confirm.
- **Siri feels slow on a big journal:** `PlanStore` parses the whole items file, inline photos included, on each query. A slim index written next to it would fix this if it ever matters.
- **A SiriKit phrase gets no answer or Siri says it can't:** check Wishcrumbs › Settings › Siri shows On (or Settings › Apps › Wishcrumbs › Siri on iOS).
- **Nothing happens after Siri confirms:** the command waits until the journal loads. If loading fails (the Retry screen), it runs after a successful Retry.
