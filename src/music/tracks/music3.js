// Moonlight — serene, weightless Debussy-inspired nocturne in Db major.
// Auto-discovered by src/music/player.js.

export default {
  name: 'Moonlight',
  bpm: 44,
  arpOffsets: [0.0, 0.55, 1.35, 2.25, 3.15],
  sparkle: true,
  tone: {
    warmthHz: 2150,
    breezeGain: 0.048,
    padGain: 0.056,
    pianoGain: 0.145,
    delayGain: 0.34,
  },
  // Diatonic Db major nocturnal progression (8 bars)
  progression: [
    { bass: [37, 44], pad: [53, 56, 60, 63], arp: [49, 56, 60, 63, 65] }, // Dbmaj9
    { bass: [34, 41], pad: [49, 53, 56, 60], arp: [46, 53, 56, 60, 65] }, // Bbm9
    { bass: [42, 49], pad: [53, 56, 58, 61], arp: [42, 49, 53, 56, 58] }, // Gbmaj9
    { bass: [44, 51], pad: [51, 56, 58, 60], arp: [44, 51, 58, 60, 63] }, // Abadd9
    { bass: [41, 48], pad: [51, 56, 60, 63], arp: [41, 48, 51, 56, 60] }, // Fm7
    { bass: [34, 41], pad: [49, 53, 56, 60], arp: [46, 53, 56, 60, 63] }, // Bbm11
    { bass: [39, 46], pad: [54, 58, 61, 65], arp: [39, 46, 54, 58, 61] }, // Ebm9
    { bass: [44, 51], pad: [54, 58, 61, 63], arp: [44, 51, 54, 58, 61] }, // Ab9sus4
  ],
  // Spacious, floating starlight melodies ([beatOffset, midiNote, velocity, durationBeats])
  melodies: [
    // Phrase A — silvery drifting arc
    [
      [[0.75, 77, 0.42, 2.8], [3.0, 75, 0.34, 1.8]],
      [[0.5, 73, 0.38, 2.6], [2.75, 72, 0.32, 1.8]],
      [[0.5, 70, 0.38, 2.4], [2.5, 73, 0.36, 2.2]],
      [[0.5, 75, 0.4, 3.2]],
      [[0.75, 80, 0.38, 2.8], [3.0, 77, 0.34, 1.8]],
      [[0.5, 75, 0.36, 2.4], [2.75, 73, 0.34, 2.0]],
      [[0.5, 73, 0.36, 2.2], [2.75, 70, 0.32, 2.0]],
      [[0.75, 68, 0.34, 3.4]],
    ],
    // Phrase B — high starlight shimmer
    [
      [[0.5, 80, 0.34, 3.0], [3.25, 77, 0.28, 1.8]],
      [[1.0, 75, 0.32, 2.8]],
      [[0.5, 77, 0.34, 2.6], [2.75, 78, 0.32, 2.0]],
      [[0.5, 75, 0.36, 3.4]],
      [[0.5, 77, 0.34, 2.4], [2.5, 75, 0.3, 2.0]],
      [[0.75, 73, 0.32, 2.8]],
      [[0.5, 70, 0.32, 2.4], [2.75, 72, 0.3, 2.0]],
      [[0.5, 73, 0.32, 3.6]],
    ],
    // Phrase C — quiet, still horizon (long breathing space)
    [
      [[1.5, 77, 0.28, 3.4]],
      [],
      [[1.25, 73, 0.28, 3.4]],
      [],
      [[1.5, 80, 0.26, 3.4]],
      [],
      [[1.0, 73, 0.28, 3.2]],
      [[2.0, 75, 0.26, 3.0]],
    ],
  ],
};
