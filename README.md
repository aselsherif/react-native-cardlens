<p align="center">
  <img src="https://raw.githubusercontent.com/aselsherif/react-native-cardlens/main/logo.png" alt="react-native-cardlens" width="600" />
</p>

<p align="center">
  <b>On-device payment card scanning for React Native and Expo.</b><br />
  Point the camera at a card and get back its number, expiry and cardholder name.<br />
  It needs no network, API key or vendor account, and you draw your own UI over the camera.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/iOS-16.4%2B-000000?style=for-the-badge&logo=apple&logoColor=white" alt="iOS 16.4+" />
  <img src="https://img.shields.io/badge/Android-7.0%2B%20(API%2024)-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android 7.0+" />
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-8B5CF6?style=flat-square" alt="MIT licence" />
  <img src="https://img.shields.io/badge/on--device-no%20network-8B5CF6?style=flat-square&logo=shield&logoColor=white" alt="On device" />
  <img src="https://img.shields.io/badge/tests-101%20passing-22C55E?style=flat-square&logo=vitest&logoColor=white" alt="101 tests passing" />
  <img src="https://img.shields.io/badge/status-pre--release-F59E0B?style=flat-square" alt="Pre-release" />
</p>

```tsx
const scanner = useCardScanner({ onScanned: (card) => save(card) });

<CardlensView style={{ aspectRatio: 1.586 }} detectsDigits {...scanner.scannerProps} />;
// card → { number: '4263558202838315', expiry: '08/29', holderName: 'JANE A DOE' }
```

> 🚧 **Status: pre-release.** The JavaScript side is complete and covered by 101
> unit tests. On iOS the example app builds and scans real cards on an iPhone;
> Android hasn't been built yet, and the package isn't on npm. See
> [Roadmap](#-roadmap).

## 🗂️ Contents

- 💳 [What it is](#-what-it-is)
- 📦 [Installation](#-installation)
- 🚀 [Usage](#-usage)
- ⚙️ [How it works](#-how-it-works)
- 💡 [Why use it](#-why-use-it)
- ✨ [What makes it stand out](#-what-makes-it-stand-out)
- 📊 [Comparison and trade-offs](#-comparison-and-trade-offs)
- 🧩 [API](#-api)
- 🙏 [Credits](#-credits)
- 🛠️ [Contributing](#-contributing)

## 💳 What it is

A card scanner in two parts:

- **`CardlensView`** is a native camera view (Swift on iOS, Kotlin on Android).
  On every frame it runs two readers and reports what they saw.
- **`useCardScanner()`** is a hook that turns those frames into one card. It
  waits until several frames agree, then hands you
  `{ number, expiry?, holderName? }`.

It's an [Expo module](https://docs.expo.dev/modules/overview/). It works in
Expo apps with a development build, and in bare React Native apps that have
Expo modules installed.

## 📦 Installation

```bash
npx expo install react-native-cardlens
```

Then rebuild the native app (`npx expo run:ios` or `npx expo run:android`).
Expo Go can't load the package because it contains native code. In a bare
React Native app, run `npx install-expo-modules` once first.

The package doesn't ask for camera permission itself. Add the usage string,
then request permission in your app, for example with `expo-camera`:

```json
{
  "expo": {
    "ios": { "infoPlist": { "NSCameraUsageDescription": "Scan your card" } },
    "android": { "permissions": ["android.permission.CAMERA"] }
  }
}
```

## 🚀 Usage

```tsx
import { Text } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { CardlensView, useCardScanner } from 'react-native-cardlens';

const HINT = {
  searching: 'Point the camera at your card',
  analysing: 'Card found, analysing the details',
  reading: 'Hold still, reading your card',
};

function ScanCard({ onDone }) {
  const [permission] = useCameraPermissions();
  const scanner = useCardScanner({ onScanned: onDone });

  if (!permission?.granted) return null;

  return (
    <>
      <CardlensView style={{ aspectRatio: 1.586 }} detectsDigits {...scanner.scannerProps} />
      <Text>{HINT[scanner.phase]}</Text>
    </>
  );
}
```

- The view reads only what's inside its own bounds, so its size and shape
  are your viewfinder.
- `phase` drives your hint text. To scan another card, call
  `scanner.reset()`.
- Scanning needs a physical device: the iOS simulator has no camera.

## ⚙️ How it works

No single camera frame is trusted. Every frame goes through **two readers**,
and a value is accepted only once **several frames agree**.

```mermaid
flowchart LR
    CAM[Back camera] --> CROP[Crop to the visible view]
    CROP --> TXT["Text recognizer<br/>Vision on iOS, ML Kit on Android"]
    CROP --> SSD["Card digit model<br/>SSD-OCR, 1.6 MB"]
    TXT -->|lines| READ[Read one frame]
    SSD -->|digit boxes| READ
    READ -->|"number, expiry, name, groups"| VOTE[Count votes across frames]
    VOTE -->|enough frames agree| CARD["{ number, expiry, holderName }"]

    subgraph Native ["Native: Swift / Kotlin"]
      CAM
      CROP
      TXT
      SSD
    end
    subgraph Core ["cardlens-core: TypeScript"]
      READ
      VOTE
    end
```

📷 **1. Capture**

- The back camera runs at 1080p, and each frame is cropped to what the user
  sees.
- On Android, the view zooms in so the user holds the card far enough away
  for autofocus to lock.

👓 **2. Two readers**

- The **card digit model** is a small neural network trained only on card
  numbers. It's the better reader for the number, including raised (embossed)
  digits.
- The phone's **text recognizer** reads the expiry and the name. It also
  reads the number, as a backup.

🔍 **3. Reading one frame**

- **Number:** must be 13–19 digits and pass the Luhn checksum. Letters OCR
  mistakes for digits are mapped back first (`O → 0`, `B → 8`).
- **Expiry:** `MM/YY`. When a card prints two dates, the later one wins.
- **Name:** an upper-case line of 2–4 words that contains no stop-list word
  (`VALID`, `VISA`, …).
- **Number groups:** each 4-digit group of the number is also recorded, with
  its position.

🗳️ **4. Agreement across frames**

| Value             | Votes needed      |
| ----------------- | ----------------- |
| Number            | 3 matching frames |
| Expiry, name      | 2 matching frames |
| Each number group | 2 at its position |

- When no single frame reads the whole number, the best-voted group at each
  position is joined. The joined number must pass Luhn.
- The scan stops once the number has settled and either the expiry and name
  have too, or about two seconds have passed.

Here is one scan, frame by frame:

```mermaid
sequenceDiagram
    participant F as Camera frames
    participant V as Vote count
    F->>V: 1. text reads 08/29
    F->>V: 2. text reads 4263 5582 0283 831 and 08/29
    Note right of V: expiry settled, groups 1–3 at one vote
    F->>V: 3. model reads 4263558202838315
    F->>V: 4. model reads the number, text reads JANE A DOE
    F->>V: 5. text reads the number (model missed a blurred frame)
    Note right of V: number settled at three votes
    F->>V: 6. model reads the number, text reads JANE A DOE
    Note right of V: name settled, scan done
```

The native code only captures frames and runs the readers. Every decision
lives in `cardlens-core`, which is plain TypeScript, so both platforms behave
the same and the logic is unit-tested without a device.
[docs/how-it-works.md](docs/how-it-works.md) covers it in full.

## 💡 Why use it

- 🔒 **Private by design.** Card data never leaves the phone: no network, no API
  key, no account. Frames are discarded after reading, and release builds
  never log card data.
- 🆓 **Free and open.** MIT-licensed, with no per-scan fees, licence keys or
  vendor approval.
- 🎨 **Your UI, your flow.** It's a view, not a full-screen modal. You choose the
  frame, the copy, the language, the layout direction, the haptics, and what
  happens after the scan.
- 📱 **Both platforms, one behaviour.** iOS and Android use the same two readers,
  the same votes and the same stopping rule.
- ✅ **Results you can trust.** A number is returned only once it passes Luhn
  and three frames agree, so one misread frame can't fill in a wrong card.

## ✨ What makes it stand out

Card scanning on React Native today means choosing between generic text
recognition, which reads any text but not cards well, and a paid SDK with its
own screen. Cardlens sits between them. Here is what that takes, point by
point.

### 1. 👀 Two readers, not one

**The problem.** The platform text recognizers (Apple Vision and Google ML Kit)
are trained on printed text: signs, documents, screenshots. Card numbers are
often embossed, with raised silver digits that catch the light, sit on busy
artwork and use a card-specific font. Generic recognizers read them as `O`
for `0`, `B` for `8`, or miss a digit entirely. Most React Native OCR packages
stop there.

**What Cardlens does.** Every frame goes to two readers at once:

| Reader                             | Trained on           | Reads                                            |
| ---------------------------------- | -------------------- | ------------------------------------------------ |
| Card digit model (SSD-OCR, 1.6 MB) | Payment card numbers | The number, embossed digits included             |
| Text recognizer (Vision / ML Kit)  | Text in general      | The expiry, the name, and the number as a backup |

- When the model finds a valid number in a frame, its number replaces the
  text reader's for that frame.
- When the model misses a frame (blur, glare), the text reader's number still
  counts, so a scan never depends on one reader alone.
- The text reader is tuned for cards: language correction is off, so it
  doesn't "fix" `4263` or a surname into a dictionary word, and look-alike
  letters (`O → 0`, `I → 1`, `B → 8`) are mapped back only inside tokens that
  already contain a digit, so names stay names.

**Why it matters.** The number is where a scanner is most often wrong, and
it's the field a user least wants to retype. A reader built for it is the
biggest single gain in reliability.

### 2. 🗳️ Agreement across frames

**The problem.** Taking the first frame that "looks like a card number" is
fast and wrong often enough to matter. One blurred frame can turn `8` into
`3`, and if that wrong number happens to pass a check, it fills the form.

**What Cardlens does.** Each frame's read is a vote, and a value is accepted
only once enough frames agree:

| Value  | Gate before it can vote             | Votes needed      |
| ------ | ----------------------------------- | ----------------- |
| Number | 13–19 digits, passes Luhn           | 3 matching frames |
| Expiry | `MM/YY`; the later of two dates     | 2 matching frames |
| Name   | 2–4 upper-case words, no stop words | 2 matching frames |

- **Luhn first.** The checksum catches every single-digit misread and most
  swapped neighbours, so most bad reads never get to vote.
- **Agreement second.** A misread that slips past Luhn has to repeat itself
  in three separate frames to win, which random OCR noise rarely does.
- **It doesn't wait forever.** Once the number has settled, the scan waits
  about two seconds (8 frames) for the expiry and name, then returns what it
  has. A card with no readable name never traps the user.
- **Votes survive a wobble.** If the card leaves the frame for a moment, the
  votes are kept, so moving the phone doesn't restart the scan.

**Why it matters.** The result is either right or absent. A scanner that is
occasionally confidently wrong is worse than one that asks the user to type.

### 3. 🧱 Numbers built from groups

**The problem.** A text recognizer rarely reads all 16 embossed digits in a
single frame. Usually one group is clipped, blurred or in glare, and a
different one in each frame. A scanner that needs the whole number in one
frame can keep a user waiting on a card it has, between its frames, read
completely.

**What Cardlens does.** Every 4-4-4-4 number the text reader sees is also
split into its groups, and each group votes at its position, needing 2 votes
there. A group is placed only where the line makes its position certain: the
line must start at the number's first digit, and its groups must add up to
four positions. A broken group (3 or 7 digits) gets no vote but still moves
the position on. When no single frame has read the whole number, the
best-voted group at each position is joined:

```text
            pos 1  pos 2  pos 3  pos 4
frame 1     4263   5582   0283   3815 ✗   read "4263 5582 0283815": merged, one digit dropped
frame 2     4263   5582    —     8315     read "4263 5582 028 8315": third group broken
frame 3     4263    —     0283   8315     read "4263 558 02838315"
            ────   ────   ────   ────
joined      4263   5582   0283   8315     ✓ Luhn  ✓ Visa prefix
```

No frame read all sixteen digits, and the one bad group (`3815`) is outvoted.
The joined number exists from the third frame, and settles once it has
collected its 3 votes as a number. Run through the real `cardlens-core` code,
these three lines, repeated, settle the number on `4263 5582 0283 8315` by the sixth
frame.

The joined number is held to a higher bar than a whole read: it must pass
Luhn **and** start with a known card scheme's prefix, and it still needs its
3 votes.

**Why it matters.** Embossed cards in ordinary light are the hard case, and
this is where scans would otherwise stall.

> As far as we know this is new: we haven't found per-group voting in other
> open-source scanners, though we haven't confirmed Stripe's doesn't do it.
> It assumes 4-4-4-4, so Amex (4-6-5) and 19-digit numbers still need one
> frame that reads them whole.

### 4. 🤖 Android parity

**The problem.** The closest open-source scanner, Stripe's CardScan, is
iOS-only now; its Android version was removed. Google's own card recognition
is Android-only, needs Google's approval, and shows its own sheet. Shipping
the same experience on both platforms usually means two different scanners.

**What Cardlens does.** Android runs the same design as iOS: the same digit
model (on LiteRT) next to ML Kit, the same frame-reading rules and the same
votes, because those live in shared TypeScript. On top of that, it handles
things specific to Android phones:

- **Close-focus zoom.** Many Android phones can't focus as close as a card
  held to fill the screen, so the image stays soft forever. The view zooms
  in (up to 3×) so the user naturally holds the card further away, where
  autofocus locks.
- **No Play services needed.** It uses ML Kit's bundled text model, so it
  works offline, on the very first scan, and on devices without Google Play
  services.
- **Android 15 ready.** LiteRT 1.4 ships 16 KB-aligned native libraries,
  which Android 15 devices with 16 KB memory pages require.
- **Reads only what the user sees** — on both platforms each frame is
  cropped to the visible view, so text beside the card is ignored.

**Why it matters.** One component and one behaviour to test, support and
explain, on both platforms.

### 5. 🧪 A testable core

**The problem.** In most scanners the card logic is buried in native code
or in a component, so the only way to check it is to point a phone at a card.

**What Cardlens does.** Native code only captures frames and runs the two
readers. Every decision (what counts as a number, a name or an expiry, how
votes add up, when to stop) is in `cardlens-core`: plain TypeScript with no
React Native, no camera and no device, covered by 101 unit tests that run in
Node.

That also makes the core usable on its own, behind any source of text:

```ts
import { EMPTY_CARD_SCAN_TALLY, readCardText, settledCardScan, tallyCardScan } from 'cardlens-core';

let tally = EMPTY_CARD_SCAN_TALLY;

function onLines(lines: string[]) {
  // lines from any OCR: vision-camera-ocr-plus, ML Kit, a server, a test fixture
  tally = tallyCardScan(tally, readCardText(lines));
  const card = settledCardScan(tally);
  if (card) done(card);
}
```

**Why it matters.** A bug report becomes a unit test: the lines a frame read
go in, the expected card comes out. Changes to the rules are checked in
milliseconds, not by re-scanning cards by hand.

### 6. 📡 Scan progress for your UI

**The problem.** A camera with a spinner gives the user no idea whether the
scanner sees the card, so they tilt, move closer and give up.

**What Cardlens does.** `useCardScanner()` reports a `phase` that changes as
the scan advances:

| Phase       | Means                                    | Example hint                        |
| ----------- | ---------------------------------------- | ----------------------------------- |
| `searching` | Nothing card-like in view                | "Point the camera at your card"     |
| `analysing` | Card text in view, no valid number yet   | "Card found, analysing the details" |
| `reading`   | A number has been read; collecting votes | "Hold still, reading your card"     |

When the card leaves the frame, `phase` goes back to `searching`, but the
votes are kept. The copy, language, animation and haptics are yours: the
package gives the state, not the words.

**Why it matters.** Users hold still when told they're nearly done. Clear
progress shortens scans and cuts the number of people who abandon them.

## 📊 Comparison and trade-offs

### 🆚 How it compares

This comparison is by feature. Accuracy and speed haven't been benchmarked
yet (see [Roadmap](#-roadmap)).

|                           | **react-native-cardlens** | Stripe CardScan | Google Pay card recognition | BlinkCard / Scanbot | RN OCR packages¹ |
| ------------------------- | ------------------------- | --------------- | --------------------------- | ------------------- | ---------------- |
| iOS                       | ✅                        | ✅              | ❌                          | ✅                  | ✅               |
| Android                   | ✅                        | ❌ removed      | ✅                          | ✅                  | ✅               |
| React Native / Expo       | ✅                        | ❌              | ❌                          | ✅                  | ✅               |
| Card-trained number model | ✅                        | ✅              | ✅                          | ✅                  | ❌               |
| Expiry and name           | ✅                        | ✅              | ✅                          | ✅                  | You parse them   |
| Votes across frames       | ✅                        | ✅              | ✅                          | ✅                  | ❌               |
| Your own UI               | ✅ embeddable view        | ❌ fixed screen | ❌ system sheet             | Limited             | ✅               |
| Fully on device           | ✅                        | ✅              | ✅                          | ✅                  | ✅               |
| Cost and access           | Free, MIT                 | Free, MIT       | Needs Google approval       | Paid licence        | Free             |

¹ For example `@react-native-ml-kit/text-recognition`,
`react-native-vision-camera-ocr-plus` and `expo-text-extractor`. These read
text in general; none of them reads a card.

### ⚖️ Trade-offs

| You get                             | You pay                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| A card-trained model for the number | 1.6 MB for the model, plus TensorFlow Lite (iOS) or LiteRT (Android) and ML Kit's bundled text model |
| Votes across frames                 | At least 3 frames per number: a fraction of a second slower than taking the first read               |
| A view you build your UI around     | You write the screen, the hints and the permission request                                           |
| An Expo module                      | It needs a development build, and bare apps need `install-expo-modules` once                         |
| No vendor                           | No vendor support or accuracy guarantee, and accuracy isn't measured yet                             |

### ⚠️ Limits

- Latin script only.
- Number groups assume a 4-4-4-4 layout, so Amex and 19-digit numbers need a
  frame that reads them whole.
- No CVV, by design.
- mada cards aren't recognised by their prefix, but their numbers still read.

## 🧩 API

### `<CardlensView />`

| Prop            | Type                                                | Default | What it does                                                              |
| --------------- | --------------------------------------------------- | ------- | ------------------------------------------------------------------------- |
| `active`        | `boolean`                                           | `true`  | `false` keeps the preview showing but stops reading frames                |
| `torch`         | `boolean`                                           | `false` | Turns on the camera light                                                 |
| `detectsDigits` | `boolean`                                           | `false` | Also runs the card digit model (recommended)                              |
| `onFrameRead`   | `(e: NativeSyntheticEvent<FrameReadEvent>) => void` |         | Receives `{ lines, digits }` for every frame; `useCardScanner` handles it |

The view also takes every `ViewProps`. It stops the camera on its own while
another screen covers it.

### `useCardScanner(options?)`

| Option      | Type                          | What it does                                             |
| ----------- | ----------------------------- | -------------------------------------------------------- |
| `onScanned` | `(card: ScannedCard) => void` | Called once per scan, with the settled card              |
| `paused`    | `boolean`                     | Stops reading, for example while a sheet covers the view |

It returns `{ phase, card, reset, scannerProps }`. Spread `scannerProps` onto
`CardlensView`.

The package also exports `formatCardNumber`, `isLuhnValid`, and the types
`ScannedCard`, `CardScanPhase`, `CardlensViewProps`, `FrameReadEvent` and
`DetectedDigit`.

## 🙏 Credits

The approach isn't new. Bouncer's CardScan
([cardscan-ios](https://github.com/getbouncer/cardscan-ios) and
[cardscan-android](https://github.com/getbouncer/cardscan-android), MIT),
continued as Stripe's
[StripeCardScan](https://github.com/stripe/stripe-ios/tree/master/StripeCardScan)
on iOS, first paired a card-trained model with the platform's text reader and
required several frames to agree. This package follows that design.

The card digit model, `models/ssd_ocr.tflite`, is Stripe's SSD-OCR model,
used under its MIT licence
([`models/LICENSE`](packages/react-native-cardlens/models/LICENSE)).

What this package adds:

- the same pairing on Android;
- building a number from groups read in different frames;
- React Native and Expo packaging, with an embeddable view and a standalone
  TypeScript core.

<!-- repo-only:start -->

## 🛠️ Contributing

This section is for working on Cardlens itself. It isn't published to npm:
the package's own README, generated from this one, links back here instead.

### 🧰 Prerequisites

| Tool                  | Version                     | For                                       |
| --------------------- | --------------------------- | ----------------------------------------- |
| Node                  | 24 (`.nvmrc`)               | Everything                                |
| Yarn                  | 1.22.22 (Corepack)          | Workspaces                                |
| Xcode and CocoaPods   | Xcode 16 or later (Swift 6) | Building the example on iOS               |
| Android Studio        | JDK 17+, Android SDK 37     | Building the example on Android           |
| A phone with a camera | iOS 16.4+ or Android 7.0+   | Scanning: the iOS simulator has no camera |

### 🗂️ Repository layout

```text
.
├── packages/
│   ├── core/                     cardlens-core: every decision, pure TypeScript
│   │   └── src/
│   │       ├── card.ts           card number helpers: digits, format, brand, Luhn
│   │       ├── digits.ts         the digit model's boxes → a number
│   │       └── scan.ts           one frame's read, votes across frames, phases, stopping
│   └── react-native-cardlens/    the published package: an Expo module
│       ├── src/                  CardlensView, useCardScanner, types
│       ├── ios/                  Swift: camera, crop, Vision, the digit model
│       ├── android/              Kotlin: CameraX, crop, zoom, ML Kit, the digit model
│       ├── models/               ssd_ocr.tflite, shared by both platforms, and its licence
│       └── Cardlens.podspec
├── apps/example/                 an Expo app (SDK 58, dev client) that scans a card
├── docs/how-it-works.md          the scanner end to end
└── scripts/readme.mjs            generates the package README from this one
```

### 🚀 Getting started

```bash
corepack enable
yarn install
yarn build
yarn test
```

To run the example on a phone connected by cable:

```bash
yarn example:ios       # expo run:ios: builds the dev client and installs it
yarn example:android   # expo run:android
yarn example           # Metro only, once the dev client is installed
```

The example needs a development build, because Expo Go can't load native
code. A change to Swift, Kotlin, the podspec or `build.gradle` needs a
rebuild; a change to TypeScript only needs Metro to reload.

### ⌨️ Commands

Run from the repository root. Turborepo runs each task in every workspace that
has it, and caches the result.

| Command             | What it does                                       |
| ------------------- | -------------------------------------------------- |
| `yarn build`        | Builds `cardlens-core` and `react-native-cardlens` |
| `yarn typecheck`    | `tsc` in every workspace                           |
| `yarn lint`         | oxlint, with no warnings allowed                   |
| `yarn test`         | vitest in `cardlens-core`                          |
| `yarn format`       | oxfmt, writing changes                             |
| `yarn format:check` | oxfmt, failing on unformatted files                |
| `yarn readme`       | Regenerates the package README from this one       |
| `yarn readme:check` | Fails if the package README is out of date         |

### 🧭 Where a change goes

| You're changing…                              | Edit                                     | Prove it with                      |
| --------------------------------------------- | ---------------------------------------- | ---------------------------------- |
| What counts as a number, an expiry or a name  | `packages/core/src/scan.ts`              | A test in `scan.test.ts`           |
| How votes add up, or when a scan stops        | `packages/core/src/scan.ts`              | A test in `scan.test.ts`           |
| Turning the model's digit boxes into a number | `packages/core/src/digits.ts`            | A test in `digits.test.ts`         |
| Luhn, formatting or brand detection           | `packages/core/src/card.ts`              | A test in `card.test.ts`           |
| The camera, cropping, focus or the readers    | `ios/*.swift` and `android/**/*.kt`      | The example app, on both platforms |
| The hook or the view's props                  | `packages/react-native-cardlens/src/`    | Typecheck, and the example app     |
| The digit model                               | `models/`, and both `CardDigitDetector`s | The example app, on both platforms |

### 📐 Rules of the codebase

- **Native code captures; TypeScript decides.** Swift and Kotlin only capture
  frames, crop them and run the two readers, then send `{ lines, digits }`.
  Anything that decides what the frame means goes in `cardlens-core`, so both
  platforms behave the same and the decision can be tested.
- **Every change to `cardlens-core` comes with a test**, beside the file it
  changes. When a real card misreads, turn the lines it produced into a test
  case first, then fix it.
- **Keep the platforms in step.** A change to one platform's camera or readers
  needs the same change on the other, or a comment saying why not.
- **Card data stays on the device.** No network calls, and nothing that logs a
  card number, expiry or name outside debug builds.
- **Style:** TypeScript strict, oxfmt (single quotes, 100 columns) and oxlint
  with no warnings. Run `yarn format` before committing.

### 📝 Editing the READMEs

This file is the source. `packages/react-native-cardlens/README.md`, which npm
shows, is generated from it by `yarn readme`:

- the part of this file marked `repo-only` (this section) is replaced by a
  short link back to the repository;
- links to files in the repository become GitHub links, so they work on npm.

Edit this file, run `yarn readme`, and commit both. `yarn readme:check` fails
when you forget.

### ✅ Before opening a pull request

```bash
yarn format:check && yarn lint && yarn typecheck && yarn test && yarn readme:check
```

- Keep a pull request to one change, and say in its description what it fixes
  and how you checked it.
- For native changes, say which phones you scanned real cards on. Attach a
  screenshot or a short recording if the camera's behaviour changed.
- Never commit a real card number. Use test numbers such as
  `4242 4242 4242 4242` or `4263 5582 0283 8315`.

### 🚢 Releasing

Nothing has been published yet. Before the first release:

1. `react-native-cardlens` depends on `cardlens-core`, which is marked
   private. Publish `cardlens-core` too, or bundle it into the package's build.
2. Remove `"private": true`, set the version, and set the copyright holder in
   `LICENSE` and the repository URL in `Cardlens.podspec` (it still says
   `OWNER`).
3. Run `yarn build`, then `npm pack --dry-run` in
   `packages/react-native-cardlens` and check the file list: `build`, `src`,
   `ios`, `android`, `models`, `expo-module.config.json`, `Cardlens.podspec`
   and the README.
4. `npm publish` from `packages/react-native-cardlens`.

### 🗺️ Roadmap

1. ~~Build the example on iOS and scan real cards on an iPhone.~~
2. Build the example on Android and scan real cards on a phone.
3. Publish to npm (see [Releasing](#-releasing)).
4. Benchmark accuracy and time to scan against peers, on a fixed set of cards.

<!-- repo-only:end -->

## 📄 License

MIT. The bundled card digit model is MIT-licensed by Stripe.
