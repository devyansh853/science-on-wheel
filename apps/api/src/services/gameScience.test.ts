import test from 'node:test';
import assert from 'node:assert/strict';
import { createChallenge, evaluateGame, publicChallenge } from './gameScience.js';

test('orbital slingshot rewards Keplerian orbital speed and penalizes angle deviations', () => {
  const c = { radiusKm: 8000, targetVelocity: 7.06, altitudeKm: 1629 };
  assert.equal(evaluateGame('orbital-slingshot', c, { velocity: 7.06, angleDeg: 0 }).score, 100);
  assert(evaluateGame('orbital-slingshot', c, { velocity: 5.0, angleDeg: 0 }).score < 50);
  assert(evaluateGame('orbital-slingshot', c, { velocity: 7.06, angleDeg: 15 }).score < 80);
});

test('subatomic atom synthesizer calculates mass, charge and element accuracy', () => {
  const c = { name: 'Carbon-12', symbol: 'C', z: 6, n: 6, e: 6 };
  assert.equal(evaluateGame('atom-builder', c, { protons: 6, neutrons: 6, electrons: 6 }).score, 100);
  assert(evaluateGame('atom-builder', c, { protons: 7, neutrons: 6, electrons: 6 }).score < 100);
});

test('DNA codon lab enforces complementary base pairing and peptide translation', () => {
  const c = {
    dnaStrand: ['T', 'A', 'C', 'G', 'G', 'A'],
    expectedMrna: ['A', 'U', 'G', 'C', 'C', 'U'],
    targetPeptide: 'Met-Pro',
    trait: 'Bioluminescent Marine Glow'
  };
  assert.equal(evaluateGame('dna-synthesizer', c, { mrnaSequence: ['A', 'U', 'G', 'C', 'C', 'U'] }).score, 100);
  assert.equal(evaluateGame('dna-synthesizer', c, { mrnaSequence: ['A', 'A', 'A', 'A', 'A', 'A'] }).score, 17);
});

test('kinetic rollercoaster calculates loop clearance energy threshold', () => {
  const c = { loopRadius: 16, minSafeHeight: 40, targetHeight: 44.8 };
  assert.equal(evaluateGame('kinetic-rollercoaster', c, { dropHeight: 44.8 }).score, 100);
  assert.equal(evaluateGame('kinetic-rollercoaster', c, { dropHeight: 20 }).score, 25); // stall below min
});

test('volcano gas laws verifies Boyle/Gay-Lussac pressure regulation', () => {
  const c = { initialTempK: 1200, initialPressureBar: 240, targetPressureBar: 120, chamberVolumeM3: 500 };
  const res = evaluateGame('volcano-gas-laws', c, { ventOpenPercent: 60, coolantFlowPercent: 70 });
  assert(res.score >= 90);
});

test('apex ecosystem balances 10% trophic efficiency', () => {
  const c = { grassBiomassTons: 1000, targetHerbivores: 100, targetPredators: 10 };
  assert.equal(evaluateGame('ecosystem-balance', c, { herbivores: 100, predators: 10 }).score, 100);
});
