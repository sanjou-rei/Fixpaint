import { WaveformData } from './types';

/**
 * Generates normalized peak amplitudes from raw audio sample buffer for UI waveform rendering.
 */
export function extractWaveformPeaks(
  channelData: Float32Array | number[],
  targetBins: number
): WaveformData {
  const totalSamples = channelData.length;
  if (totalSamples === 0 || targetBins <= 0) {
    return {
      peaks: [],
      durationSeconds: 0,
      samplesPerPeak: 0,
    };
  }

  const bins = Math.min(targetBins, totalSamples);
  const samplesPerBin = Math.floor(totalSamples / bins);
  const peaks: number[] = new Array(bins);

  for (let b = 0; b < bins; b++) {
    const start = b * samplesPerBin;
    const end = Math.min(totalSamples, start + samplesPerBin);
    let maxAmp = 0;

    for (let i = start; i < end; i++) {
      const abs = Math.abs(channelData[i]);
      if (abs > maxAmp) {
        maxAmp = abs;
      }
    }
    peaks[b] = Math.min(1.0, maxAmp);
  }

  return {
    peaks,
    durationSeconds: totalSamples / 44100,
    samplesPerPeak: samplesPerBin,
  };
}

/**
 * Generates synthetic deterministic waveform peaks for testing or placeholder tracks.
 */
export function generateSyntheticWaveform(
  durationSeconds: number,
  fps: number = 30
): WaveformData {
  const bins = Math.max(1, Math.round(durationSeconds * fps));
  const peaks: number[] = new Array(bins);

  for (let i = 0; i < bins; i++) {
    const t = i / bins;
    // Harmonic envelope simulation: baseline rhythm + variation
    const beat = Math.abs(Math.sin(t * Math.PI * 8));
    const noise = (Math.sin(t * 123.45) + 1) * 0.2;
    peaks[i] = Math.min(1.0, Math.max(0.05, beat * 0.7 + noise));
  }

  return {
    peaks,
    durationSeconds,
    samplesPerPeak: 1470,
  };
}
