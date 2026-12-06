<p align="center">
  <img src="https://raw.githubusercontent.com/aselsherif/react-native-cardlens/main/logo.png" alt="react-native-cardlens" width="600" />
</p>

<p align="center">
  <b>On-device payment card scanning for React Native and Expo.</b><br />
  Point the camera at a card and get back its number, expiry and cardholder name.<br />
  It needs no network, API key or vendor account, and you draw your own UI over the camera.
</p>

```tsx
const scanner = useCardScanner({ onScanned: (card) => save(card) });

<CardlensView style={{ aspectRatio: 1.586 }} detectsDigits {...scanner.scannerProps} />;
// card → { number: '4263558202838315', expiry: '08/29', holderName: 'JANE A DOE' }
```

> **Status: pre-release.** The JavaScript side is complete and covered by 101
> unit tests. The native code hasn't been compiled or run on a device in this
> repository yet, and the package isn't on npm. See [Roadmap](#roadmap).

## Contents

- [What it is](#what-it-is)
- [Installation](#installation)
- [Usage](#usage)
- [How it works](#how-it-works)
- [Why use it](#why-use-it)
- [What makes it stand out](#what-makes-it-stand-out)
- [Comparison and trade-offs](#comparison-and-trade-offs)
- [API](#api)
- [Credits](#credits)
- [Contributing](#contributing)

## What it is

A card scanner in two parts:

- **`CardlensView`** is a native camera view (Swift on iOS, Kotlin on Android).
  On every frame it runs two readers and reports what they saw.
- **`useCardScanner()`** is a hook that turns those frames into one card. It
  waits until several frames agree, then hands you
  `{ number, expiry?, holderName? }`.

It's an [Expo module](https://docs.expo.dev/modules/overview/). It works in
Expo apps with a development build, and in bare React Native apps that have
Expo modules installed.

## Installation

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

## Usage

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

## How it works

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

**1. Capture**

- The back camera runs at 1080p, and each frame is cropped to what the user
  sees.
- On Android, the view zooms in so the user holds the card far enough away
  for autofocus to lock.

**2. Two readers**

- The **card digit model** is a small neural network trained only on card
  numbers. It's the better reader for the number, including raised (embossed)
  digits.
- The phone's **text recognizer** reads the expiry and the name. It also
  reads the number, as a backup.

**3. Reading one frame**

- **Number:** must be 13–19 digits and pass the Luhn checksum. Letters OCR
  mistakes for digits are mapped back first (`O → 0`, `B → 8`).
- **Expiry:** `MM/YY`. When a card prints two dates, the later one wins.
- **Name:** an upper-case line of 2–4 words that contains no stop-list word
  (`VALID`, `VISA`, …).
- **Number groups:** each 4-digit group of the number is also recorded, with
  its position.

**4. Agreement across frames**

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

## Why use it

- **Private by design.** Card data never leaves the phone: no network, no API
  key, no account. Frames are discarded after reading, and release builds
  never log card data.
- **Free and open.** MIT-licensed, with no per-scan fees, licence keys or
  vendor approval.
- **Your UI, your flow.** It's a view, not a full-screen modal. You choose the
  frame, the copy, the language, the layout direction, the haptics, and what
  happens after the scan.
- **Both platforms, one behaviour.** iOS and Android use the same two readers,
  the same votes and the same stopping rule.
- **Results you can trust.** A number is returned only once it passes Luhn
  and three frames agree, so one misread frame can't fill in a wrong card.

## What makes it stand out

1. **Two readers, not one.** Most React Native OCR packages run only the
   platform's text recognizer, which often misreads embossed digits. Cardlens
   adds a model trained only on card numbers, and keeps the text recognizer
   for the expiry and name.
2. **Agreement across frames.** Every value is voted on across frames, rather
   than taken from the first frame that looks right.
3. **Numbers built from groups.** A number can settle even when no single
   frame read all 16 digits, by joining groups read in different frames.
4. **Android parity.** The model and text recognizer are paired on Android
   too, with a zoom fix for phones that can't focus close to a card. Stripe's
   comparable scanner is iOS-only.
5. **A testable core.** All the card logic is in `cardlens-core`, a pure
   TypeScript package with 101 unit tests. It can also sit behind any other
   OCR source.
6. **Scan progress for your UI.** `phase` moves from `searching` to
   `analysing` to `reading`, so your UI can say what's happening instead of
   showing a spinner.

## Comparison and trade-offs

### How it compares

This comparison is by feature. Accuracy and speed haven't been benchmarked
yet (see [Roadmap](#roadmap)).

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

### Trade-offs

| You get                             | You pay                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| A card-trained model for the number | 1.6 MB for the model, plus TensorFlow Lite (iOS) or LiteRT (Android) and ML Kit's bundled text model |
| Votes across frames                 | At least 3 frames per number: a fraction of a second slower than taking the first read               |
| A view you build your UI around     | You write the screen, the hints and the permission request                                           |
| An Expo module                      | It needs a development build, and bare apps need `install-expo-modules` once                         |
| No vendor                           | No vendor support or accuracy guarantee, and accuracy isn't measured yet                             |

### Limits

- Latin script only.
- Number groups assume a 4-4-4-4 layout, so Amex and 19-digit numbers need a
  frame that reads them whole.
- No CVV, by design.
- mada cards aren't recognised by their prefix, but their numbers still read.

## API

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

## Credits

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

## Contributing

This is a Turborepo monorepo (yarn 1 workspaces, Node 24).

| Path                             | Package                 | What it is                                                                    |
| -------------------------------- | ----------------------- | ----------------------------------------------------------------------------- |
| `packages/core`                  | `cardlens-core`         | Pure TypeScript card logic: reading a frame, digit boxes, votes and stopping  |
| `packages/react-native-cardlens` | `react-native-cardlens` | The Expo module: the native camera view, the digit model and `useCardScanner` |
| `apps/example`                   | `cardlens-example`      | An Expo app (SDK 58, dev client) that scans a card and shows the result       |

```bash
yarn install
yarn build        # build every package
yarn typecheck
yarn lint         # oxlint
yarn test         # vitest, in cardlens-core
yarn format       # oxfmt
yarn example:ios  # build and run the example (expo run:ios)
```

### Roadmap

1. Build the example on iOS and Android, and scan real cards on each.
2. Set the copyright holder in `LICENSE`, replace `OWNER` in the podspec, and
   publish to npm.
3. Benchmark accuracy and time to scan against peers, on a fixed set of cards.

## License

MIT. The bundled card digit model is MIT-licensed by Stripe.
