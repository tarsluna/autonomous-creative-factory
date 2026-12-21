/**
 * Petit arrangement instrumental original pour les prises parlées, rendu en PCM mono.
 * Pas de piste externe, de droit à gérer ou de nouvelle tâche payante. Silence pendant
 * l'attaque de la voix, clavier feutré au premier insert, résolution sur la carte.
 */
const HZ = 24000;
const TAU = 2 * Math.PI;
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export function fondParole(duree: number, carte: number, coupes: number[], format: string): Buffer {
  const piste = new Float32Array(Math.round((duree + carte) * HZ));
  const poser = (t: number, long: number, signal: (x: number) => number) => {
    const debut = Math.round(t * HZ), n = Math.min(Math.round(long * HZ), piste.length - debut);
    for (let i = 0; i < n; i++) {
      const x = i / HZ;
      piste[debut + i] = piste[debut + i]! + signal(x) * Math.min(1, i / 90, (n - i) / 580);
    }
  };
  const touche = (t: number, note: number, gain: number, tenue: number) => {
    const f = TAU * hz(note);
    poser(t, tenue, (x) => gain * Math.exp(-3.2 * x / tenue) *
      (Math.sin(f * x + 0.6 * Math.exp(-9 * x) * Math.sin(2 * f * x)) + 0.18 * Math.sin(2.004 * f * x)));
  };
  const tempo = format === "podcast-extrait" ? 86 : format === "micro-trottoir" ? 108 : 100;
  const temps = 60 / tempo;
  const accords = [[41, 57, 60, 64, 67], [45, 55, 60, 64, 69], [38, 57, 60, 65, 69], [43, 55, 59, 62, 69]];
  const jouer = (t: number, notes: number[], long: number) => {
    notes.forEach((note, i) => touche(t + i * 0.013, note, i === 0 ? 0.16 : 0.083, long));
  };
  const entree = coupes[0] ?? Math.min(1.7, duree / 3);
  for (let t = entree, i = 0; t < duree - 0.4; t += 4 * temps, i++) {
    const notes = accords[i % accords.length]!;
    jouer(t, notes, Math.min(temps * 3.2, duree - t));
    if (t + 1.6 * temps < duree - 0.3) touche(t + 1.5 * temps, notes[4]!, 0.073, temps * 1.4);
    if (t + 2.5 * temps < duree - 0.3) touche(t + 2.5 * temps, notes[2]!, 0.09, temps);
    for (let j = 0; j < 4 && t + j * temps < duree - 0.2; j++) {
      const fort = j % 2 === 0;
      poser(t + j * temps, 0.18, (x) => fort
        ? 0.22 * Math.exp(-21 * x) * Math.sin(TAU * (63 * x + 1 - Math.exp(-50 * x)))
        : 0.055 * Math.exp(-56 * x) * (Math.sin(TAU * 392 * x) + Math.sin(TAU * 843 * x)));
    }
  }
  // Deux raccords au plus, un petit bruit de touche. La voix et le son de la pièce restent continus.
  for (const t of coupes.slice(0, 2)) {
    poser(t, 0.095, (x) => 0.12 * Math.exp(-58 * x) * (Math.sin(8200 * x) + 0.6 * Math.sin(13300 * x)));
  }
  jouer(duree, [36, 55, 59, 62, 64], carte);
  const wav = Buffer.alloc(44 + 2 * piste.length);
  wav.write("RIFF", 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(HZ, 24); wav.writeUInt32LE(2 * HZ, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(2 * piste.length, 40);
  piste.forEach((x, i) => wav.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, x))), 44 + 2 * i));
  return wav;
}
