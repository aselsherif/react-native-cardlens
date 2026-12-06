import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useCameraPermissions } from 'expo-camera';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type CardScanPhase, CardlensView, useCardScanner } from 'react-native-cardlens';

const PHASE_LABEL: Record<CardScanPhase, string> = {
  searching: 'Looking for your card',
  analysing: 'Card found, analysing the details',
  reading: 'Hold still, reading your card',
};

// Scans a card and shows what was read. The library does not ask for camera
// permission; the app does, here through expo-camera.
export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const scanner = useCardScanner();

  useEffect(() => {
    if (permission?.status === 'undetermined') void requestPermission();
  }, [permission?.status, requestPermission]);

  return (
    <View style={styles.container}>
      {permission?.granted ? (
        <CardlensView style={styles.camera} detectsDigits torch={torch} {...scanner.scannerProps} />
      ) : (
        <View style={styles.camera} />
      )}

      {scanner.card == null ? (
        <Text style={styles.label}>
          {permission?.granted ? PHASE_LABEL[scanner.phase] : 'Camera access is needed'}
        </Text>
      ) : (
        <View style={styles.result}>
          <Text style={styles.number}>{scanner.card.number}</Text>
          <Text>{scanner.card.expiry ?? 'No expiry read'}</Text>
          <Text>{scanner.card.holderName ?? 'No name read'}</Text>
        </View>
      )}

      <View style={styles.actions}>
        <Pressable style={styles.button} onPress={() => setTorch((on) => !on)}>
          <Text>{torch ? 'Torch off' : 'Torch on'}</Text>
        </Pressable>
        {scanner.card != null && (
          <Pressable style={styles.button} onPress={scanner.reset}>
            <Text>Scan again</Text>
          </Pressable>
        )}
      </View>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    padding: 24,
  },
  camera: {
    width: '100%',
    aspectRatio: 85.6 / 53.98,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#222',
  },
  label: {
    textAlign: 'center',
  },
  result: {
    alignItems: 'center',
    gap: 4,
  },
  number: {
    fontSize: 20,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#e5e5ea',
  },
});
