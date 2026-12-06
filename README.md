<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/aselsherif/react-native-cardlens/main/docs/assets/logo/dark-mode-logo.svg" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/aselsherif/react-native-cardlens/main/docs/assets/logo/white-mode-logo.svg" />
    <img src="https://raw.githubusercontent.com/aselsherif/react-native-cardlens/main/docs/assets/logo/white-mode-logo.svg" alt="CardLens" width="520" />
  </picture>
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

<p align="center">
  <a href="https://github.com/aselsherif/react-native-cardlens/raw/main/docs/assets/demo.mp4">
    <img src="https://raw.githubusercontent.com/aselsherif/react-native-cardlens/main/docs/assets/demo.gif" alt="The example app scanning a test card: the brackets turn purple, the card's number, expiry and name appear over the camera, then the result screen lists them" width="280" />
  </a>
  <br />
  <sub>The <a href="https://github.com/aselsherif/react-native-cardlens/tree/main/apps/example">example app</a> on an iPhone 14, scanning a test card shown on a screen. <a href="https://github.com/aselsherif/react-native-cardlens/raw/main/docs/assets/demo.mp4">Watch as MP4</a>.</sub>
</p>

```tsx
const scanner = useCardScanner({ onScanned: (card) => save(card) });

<CardlensView style={{ aspectRatio: 1.586 }} detectsDigits {...scanner.scannerProps} />;
// card → { number: '4263558202838315', expiry: '08/29', holderName: 'JANE A DOE' }
```

> 🚧 **Status: pre-release.** The JavaScript side is complete and covered by 101
> unit tests. On iOS the example app builds and scans real cards on an iPhone;
> Android hasn't been built yet, and the package isn't on npm.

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
npm install react-native-cardlens
```

<details>
<summary>Other package managers</summary>

```bash
yarn add react-native-cardlens
pnpm add react-native-cardlens
bun add react-native-cardlens
```

</details>

In an Expo project you can use `npx expo install react-native-cardlens`
instead. It runs your package manager for you and picks the version that
matches your Expo SDK.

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
- ✅ **Checked before it's returned.** A number is returned only once it passes
  Luhn and three frames agree, so one misread frame can't fill in a wrong card.

## ✨ What makes it stand out

The scanning approach itself isn't new: Stripe's iOS scanner pairs a card
digit model with the platform's text reader and waits for frames to agree, and
Cardlens does the same. What's different is where it runs, who controls the
screen, and what it takes to use it.

|                                        | **Cardlens**                 | Stripe CardScan           | Google Pay card recognition                 |
| -------------------------------------- | ---------------------------- | ------------------------- | ------------------------------------------- |
| Platforms                              | ✅ iOS and Android           | iOS only                  | Android only                                |
| React Native / Expo                    | ✅ One API                   | ❌ Native iOS SDK         | ❌ Native Android intent                    |
| Where the camera UI lives              | ✅ A view inside your screen | A fixed full-screen sheet | A system sheet                              |
| What you need first                    | ✅ Nothing                   | Nothing                   | Google Pay production access, Play services |
| Fields returned                        | Number, expiry, name         | Number, expiry, name      | Number, expiry (no name)                    |
| Card digit model + text reader + votes | ✅                           | ✅                        | Google's own model                          |
| Measured accuracy                      | ❌ Not yet                   | Years in production       | Google's                                    |

### 1. 📱 One API, both platforms

**The gap.** Each of the two big scanners covers one platform. Stripe's card
scanner is iOS-only (its Android version was removed) and isn't exposed by
Stripe's React Native SDK. Google's card recognition is Android-only and
reached through a native intent. A React Native app that wants scanning on
both platforms ends up wiring two different native scanners, with two
behaviours to test and explain.

**What Cardlens does.** One `CardlensView` and one `useCardScanner()` on both
platforms. Every decision about what was read runs in shared TypeScript, so
iOS and Android accept the same cards, need the same votes and stop at the
same moment. Android gets the same design as iOS, not a lesser one:

- **The same pair of readers:** the card digit model (on LiteRT) next to ML
  Kit's text recognizer.
- **Close-focus zoom.** Many Android phones can't focus as close as a card
  held to fill the screen. The view zooms in (up to 3×) so the user holds the
  card further away, where autofocus locks.
- **Android 15 ready.** LiteRT 1.4 ships the 16 KB-aligned native libraries
  that Android 15 devices with 16 KB memory pages require.

### 2. 🎨 Your UI, not a vendor's sheet

**The gap.** Stripe presents its own full-screen scanning sheet, and Google
shows a system sheet. The app gets the result at the end, but not the screen:
not the layout, the copy, the language, right-to-left support, the animation,
or what happens in between.

**What Cardlens does.** It's a view. Put it anywhere, at any size: its bounds
are the viewfinder, and only text inside them is read. Draw anything over it.
To drive that UI, `useCardScanner()` reports how the scan is going:

| `phase`     | Means                                    | Example hint                        |
| ----------- | ---------------------------------------- | ----------------------------------- |
| `searching` | Nothing card-like in view                | "Point the camera at your card"     |
| `analysing` | Card text in view, no valid number yet   | "Card found, analysing the details" |
| `reading`   | A number has been read; collecting votes | "Hold still, reading your card"     |

Then `card` arrives, and the next screen is yours. The
[example app](apps/example) uses these to draw corner brackets that change
colour, a sweeping line, the read card over the camera, and a result screen.

### 3. 🔓 Nothing to apply for

**The gap.** Google's card recognition is part of the Google Pay API: an app
needs Google's approval for production access, and devices need Google Play
services. Commercial SDKs need a licence key and a contract.

**What Cardlens does.** `npm install react-native-cardlens` and rebuild.
No approval, no account, no API key, and no Play services: the text
recognizer is ML Kit's bundled model, which works offline and on devices
without Google services. MIT-licensed, and everything runs on the phone.

### 4. 🪪 Number, expiry and name

Google's result carries the card number and the expiry date, but not the
cardholder's name. Cardlens reads all three (as Stripe's does) and returns
whatever settled: the number always, the expiry and name when they were read.

### 5. 🏗️ Built on a proven design

Cardlens doesn't invent a new way to read cards. It follows the design of
Bouncer's CardScan, later Stripe's scanner (see [Credits](#-credits)):

- **Two readers.** A model trained only on card numbers reads the number,
  including raised (embossed) digits that general text recognizers misread.
  The platform's text recognizer reads the expiry and name, and the number
  too, as a backup when the model misses a frame.
- **Agreement across frames.** Each frame's read is a vote. A number must
  pass Luhn before it can vote, and needs 3 agreeing frames; the expiry and
  name need 2. One misread frame can't fill in a wrong card.

This is what most React Native OCR packages lack: they run only the general
text recognizer, on single frames.

### 6. 🧱 Numbers built from groups (experimental)

On top of that design, Cardlens adds something we haven't found in other
open-source scanners, though we haven't confirmed Stripe's lacks it.

A text recognizer rarely reads all 16 embossed digits in one frame; usually a
different group is clipped or blurred each time. So every 4-4-4-4 number is
also split into its groups, and each group votes at its position. When no
single frame has read the whole number, the best-voted group at each position
is joined:

```text
            pos 1  pos 2  pos 3  pos 4
frame 1     4263   5582   0283   3815 ✗   read "4263 5582 0283815": merged, one digit dropped
frame 2     4263   5582    —     8315     read "4263 5582 028 8315": third group broken
frame 3     4263    —     0283   8315     read "4263 558 02838315"
            ────   ────   ────   ────
joined      4263   5582   0283   8315     ✓ Luhn  ✓ Visa prefix
```

No frame read all sixteen digits, and the bad group (`3815`) is outvoted.
A joined number must pass Luhn **and** match a card scheme's prefix, and it
still needs 3 votes. Run through the real `cardlens-core` code, these three
lines, repeated, settle the number by the sixth frame.

**Why "experimental":** how much it speeds up real scans hasn't been measured
yet, and it only handles 4-4-4-4 numbers. Amex and 19-digit numbers still
need one frame that reads them whole.

### 7. 🧪 A testable core

All card logic is in `cardlens-core`: plain TypeScript with no React Native,
no camera and no device, and 101 unit tests that run in Node. Stripe's logic
is Swift inside its iOS SDK, and Google's is closed. So a misread card can
become a unit test (the lines a frame read in, the expected card out), and the
core can sit behind any other text source:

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

### Where Stripe and Google are ahead

- **Accuracy.** Stripe's scanner has years of production tuning behind it,
  and Google's model is Google's. Cardlens hasn't been benchmarked yet.
- **Maturity.** Both ship in production. Cardlens scans real cards on an
  iPhone and hasn't been built on Android yet.
- **Scope.** Stripe also offers card image verification for fraud checks.

## 📊 Comparison and trade-offs

### 🆚 How it compares

This comparison is by feature. Accuracy and speed haven't been benchmarked
yet.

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
├── docs/
│   ├── how-it-works.md           the scanner end to end
│   └── assets/                   the README's media, loaded from GitHub
│       ├── logo/                 the logo for light and dark themes, as SVG and PNG
│       └── demo.gif, demo.mp4    the example app scanning a test card
└── scripts/
    ├── readme.mjs                generates the package README from this one
    └── bundle-core.mjs           copies cardlens-core into the package's build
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

The example's Metro config runs `react-native-cardlens` from its `src/`, so
a change there reloads like a change to the app. `cardlens-core` comes from
its `dist/`, so run `yarn build` after changing it. To run the example the
way an app that installed the package from npm does, from `build/`, start
Metro with `CARDLENS_FROM_BUILD=1 yarn example`.

### ⌨️ Commands

Run from the repository root. Turborepo runs each task in every workspace that
has it, and caches the result.

| Command             | What it does                                                              |
| ------------------- | ------------------------------------------------------------------------- |
| `yarn build`        | Builds `cardlens-core`, then `react-native-cardlens` with core bundled in |
| `yarn typecheck`    | `tsc` in every workspace                                                  |
| `yarn lint`         | oxlint, with no warnings allowed                                          |
| `yarn test`         | vitest in `cardlens-core`                                                 |
| `yarn format`       | oxfmt, writing changes                                                    |
| `yarn format:check` | oxfmt, failing on unformatted files                                       |
| `yarn readme`       | Regenerates the package README from this one                              |
| `yarn readme:check` | Fails if the package README is out of date                                |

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

Only `react-native-cardlens` is published. `cardlens-core` stays a private
workspace: the package's build copies core's compiled output into
`build/core` and points its imports there (`scripts/bundle-core.mjs`), so an
install from npm needs nothing else.

1. Set the version in `packages/react-native-cardlens/package.json`. The
   podspec reads it from there; set `version` and `versionName` in
   `android/build.gradle` to match.
2. If the root `LICENSE` changed, copy it to `packages/react-native-cardlens/`.
3. Check the tarball:

   ```bash
   cd packages/react-native-cardlens
   npm pack --dry-run
   ```

   `prepack` builds first. The list should hold `build` (with `build/core`
   and no source maps), `ios`, `android`, `models`, `expo-module.config.json`,
   `Cardlens.podspec`, `LICENSE`, `README.md` and `package.json`, and no file
   in `build` should import `cardlens-core`.

4. Publish, then tag the commit. The podspec's source points at `v<version>`:

   ```bash
   npm login
   npm publish
   git tag v0.1.0 && git push origin v0.1.0
   ```

<!-- repo-only:end -->

## 📄 License

MIT. The bundled card digit model is MIT-licensed by Stripe.
