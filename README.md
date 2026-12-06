# react-native-cardlens

On-device payment card scanning for React Native and Expo. A camera view you
draw your own UI over, reading the card number, expiry and name, with no
network, API key or vendor account.

> **Status: ported, not yet built.** The scanner has moved in: the card logic
> with its tests, the native camera code, the card digit model and a
> `useCardScanner()` hook. The JavaScript side passes its checks. The native
> code has not been compiled or run on a device in this repository yet.

[How it works](docs/how-it-works.md) explains the scanner end to end.

## Usage

```tsx
import { CardlensView, useCardScanner } from 'react-native-cardlens';

function ScanCard() {
  const scanner = useCardScanner({ onScanned: (card) => console.log(card) });

  return (
    <>
      <CardlensView style={{ aspectRatio: 1.586 }} detectsDigits {...scanner.scannerProps} />
      <Text>{scanner.phase}</Text>
    </>
  );
}
```

Ask for camera permission first (for example with `expo-camera`'s
`useCameraPermissions`), and mount the view once it is granted. `card` is
`{ number, expiry?, holderName? }`; call `scanner.reset()` to scan again.

## Layout

| Path                             | Package                 | What it is                                                                                     |
| -------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------- |
| `packages/core`                  | `cardlens-core`         | Pure TypeScript: reading a frame, digit boxes, voting across frames, and when to stop. No RN.  |
| `packages/react-native-cardlens` | `react-native-cardlens` | The Expo module: the native camera view (iOS, Android), the digit model, and `useCardScanner`. |
| `apps/example`                   | `cardlens-example`      | An Expo app (dev client, SDK 58) that scans a card and shows what was read.                    |

`cardlens-core` is separate on purpose: it can sit behind any OCR source, such as
`react-native-vision-camera-ocr-plus`, and its tests run in Node with no device.

Both packages are `"private": true` until publishing is approved.

The library is an Expo module. Expo apps need nothing extra; a bare React
Native app installs Expo modules once first (`npx install-expo-modules`).

## Commands

```bash
yarn install
yarn build        # turbo: build every package
yarn typecheck    # turbo: tsc in every workspace
yarn lint         # turbo: oxlint in every workspace
yarn test         # turbo: vitest in cardlens-core
yarn format       # oxfmt
yarn example:ios  # build and run the example on iOS (expo run:ios)
```

The example needs a development build: the view is a native module, so Expo Go
cannot load it. A physical device is needed to scan: the iOS simulator has no
camera.

## Credits

The approach is not new. Bouncer's CardScan
([cardscan-ios](https://github.com/getbouncer/cardscan-ios),
[cardscan-android](https://github.com/getbouncer/cardscan-android), MIT), later
Stripe's [StripeCardScan](https://github.com/stripe/stripe-ios/tree/master/StripeCardScan)
on iOS, first paired a model trained on card numbers with the platform's text
reader for the expiry and name, and waited for several frames to agree before
accepting a result. This package follows that design.

The card digit model, `models/ssd_ocr.tflite`, is Stripe's SSD-OCR model, used
under its MIT licence (`packages/react-native-cardlens/models/LICENSE`).

What this package adds: the same pairing on Android (the model with ML Kit,
plus a zoom for phones that cannot focus close enough), building a number from
groups read in different frames, and the React Native / Expo packaging, with a
camera view you draw your own UI over and a card logic package that runs
without React Native.

## Extraction checklist

1. ~~Port the card-reading logic and its tests into `cardlens-core`.~~
2. ~~Move the native scanner and the card digit model into
   `packages/react-native-cardlens`.~~
3. ~~Add `useCardScanner()`.~~
4. Build the example on iOS and Android, and scan a real card on each.
5. Set the copyright holder in `LICENSE`, replace `OWNER` in the podspec, and
   claim the `react-native-cardlens` name on npm.
6. Benchmark against peers on a fixed card set before the first release.
