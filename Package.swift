// swift-tools-version: 5.9
//
// CardlensKit for Swift Package Manager: the scanner for a plain iOS app, with
// no React Native in it.
//
// At the repository root because Swift Package Manager only reads a manifest
// there. The sources live inside the React Native package
// (packages/react-native-cardlens/ios/CardlensKit) so that npm ships them too,
// and Cardlens.podspec builds them into React Native apps from the same files:
// one copy of the code, whichever way it is installed.

import PackageDescription

let package = Package(
  name: "CardlensKit",
  platforms: [.iOS(.v15)],
  products: [
    .library(name: "CardlensKit", targets: ["CardlensKit"]),
  ],
  targets: [
    .target(
      name: "CardlensKit",
      path: "packages/react-native-cardlens/ios/CardlensKit"
    ),
  ]
)
