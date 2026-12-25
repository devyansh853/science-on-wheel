import { randomInt } from 'node:crypto';
import { z } from 'zod';

export const gameDefinitions = [
  {
    slug: 'orbital-slingshot',
    title: 'Orbit & Gravity Slingshot',
    subject: 'Astronomy',
    icon: '🪐',
    description: 'Launch a satellite into stable planetary orbit using gravitational physics.',
    instructions: 'Tune orbital altitude and launch velocity. Stable circular velocity v = √(GM / r).',
    learning: 'In Newtonian gravity, orbital speed decreases with distance. Too slow causes atmospheric re-entry; too fast causes hyperbolic escape.',
    materials: ['Planetary gravity well (virtual Earth M = 5.97e24 kg)', 'Orbital thrusters and velocity vector meter', 'Telemetry tracking display'],
    setup: 'Set target altitude in kilometres, then adjust tangential injection velocity in km/s.',
    safety: 'Virtual orbital simulation. Real spacecraft require complex delta-v orbital maneuvers.',
    steps: ['Inspect target orbital radius.', 'Calculate required circular velocity using v = √(GM/r).', 'Adjust launch speed and inject into orbit.'],
    units: 'Altitude: km; Velocity: km/s; Gravity parameter: GM = 398,600 km³/s²'
  },
  {
    slug: 'atom-builder',
    title: 'Subatomic Element Synthesizer',
    subject: 'Chemistry',
    icon: '⚛️',
    description: 'Synthesize chemical elements by configuring protons, neutrons, and electron shells.',
    instructions: 'Protons set the element (Z), neutrons stabilize the isotope (A = Z + N), and electrons balance charge.',
    learning: 'The atomic number (Z) uniquely identifies an element. Electron shells fill in 2, 8, 8 order. Stable isotopes have balanced N/Z ratios.',
    materials: ['Proton injector (+1 charge, 1.007 u)', 'Neutron moderator (0 charge, 1.008 u)', 'Electron beam (-1 charge, 0.0005 u)'],
    setup: 'Review the target element symbol and mass number, then add protons, neutrons, and electrons.',
    safety: 'Digital atomic simulator. Nuclear transmutation requires particle accelerators in physical science.',
    steps: ['Set proton count to match atomic number Z.', 'Add neutrons to achieve stable mass number A.', 'Match electrons to protons for a neutral atom.'],
    units: 'Protons: Z; Neutrons: N; Electrons: e⁻; Charge: elementary charge e'
  },
  {
    slug: 'dna-synthesizer',
    title: 'DNA Codon & Protein Lab',
    subject: 'Biology',
    icon: '🧬',
    description: 'Transcribe DNA into mRNA and decode codons into functional proteins.',
    instructions: 'Complementary base pairing: T→A, A→U, C→G, G→C. Group triplets into codons to synthesize amino acids.',
    learning: 'The Central Dogma describes genetic information flow: DNA is transcribed into mRNA, then translated into polypeptide proteins by ribosomes.',
    materials: ['DNA template strand', 'RNA polymerase enzyme (virtual)', 'Ribosomal codon translator'],
    setup: 'Inspect the 6-base DNA template and select the matching complementary mRNA nucleotides in order.',
    safety: 'Virtual molecular biology lab. Molecular genetics experiments require sterile laboratory conditions.',
    steps: ['Read DNA template base by base.', 'Apply base pairing rules (T-A, A-U, C-G, G-C).', 'Verify codon triplets and express the target peptide.'],
    units: 'Nucleotides: A, U, C, G; Codons: 3-base triplets; Peptide length: amino acids'
  },
  {
    slug: 'kinetic-rollercoaster',
    title: 'Kinetic Rollercoaster & Energy Lab',
    subject: 'Physics',
    icon: '🎢',
    description: 'Master conservation of mechanical energy and loop-the-loop centrifugal forces.',
    instructions: 'Drop height h converts PE to KE. To clear a loop of radius R without falling: h ≥ 2.5R.',
    learning: 'Total mechanical energy E = mgh + ½mv² is conserved without friction. At the loop crest, centripetal acceleration must at least equal gravity (v² / R ≥ g).',
    materials: ['Coaster train (mass = 500 kg)', 'Frictionless steel track model', 'Loop-the-loop with variable radius R'],
    setup: 'Choose drop tower height and loop radius to achieve safe inversion without excessive g-forces.',
    safety: 'Illustrative physics model. Real roller coaster engineering accounts for structural load and friction.',
    steps: ['Check the loop radius R.', 'Calculate minimum required drop height h = 2.5R + safety margin.', 'Simulate the run and record energy conversion.'],
    units: 'Height: m; Radius: m; Velocity: m/s; Acceleration: g'
  },
  {
    slug: 'volcano-gas-laws',
    title: 'Magma Chamber & Gas Laws',
    subject: 'Earth Science',
    icon: '🌋',
    description: 'Regulate subterranean magma pressure using the Ideal Gas Law (PV = nRT).',
    instructions: 'Trapped volcanic gases build pressure. Open relief vents and inject coolant to reach 120 bar.',
    learning: 'Gay-Lussac and Boyle laws dictate that gas pressure increases with temperature and gas molar quantity, and decreases with chamber volume.',
    materials: ['Magma chamber reservoir (V = 500 m³)', 'Geothermal relief bypass valve', 'Deep crust coolant injection pump'],
    setup: 'Monitor initial chamber temperature and gas moles, then tune vent relief percentage and cooling.',
    safety: 'Virtual volcanology simulation. Real volcanic vents release toxic sulfur dioxide and superheated steam.',
    steps: ['Observe current magma pressure and temperature.', 'Open vent valve to release volatile gas moles.', 'Inject coolant to stabilize at target 120 bar.'],
    units: 'Pressure: bar (10⁵ Pa); Temperature: K; Volume: m³; Moles: mol'
  },
  {
    slug: 'ecosystem-balance',
    title: 'Apex Biosphere Predator-Prey Lab',
    subject: 'Ecology',
    icon: '🦁',
    description: 'Balance vegetation, herbivores, and apex predators using ecological trophic pyramids.',
    instructions: 'Maintain the 100:10:1 ecological rule (10% energy transfer) to achieve stable equilibrium.',
    learning: 'According to Lindeman’s efficiency, only ~10% of energy transfers between trophic levels. Imbalances cause overgrazing or predator starvation.',
    materials: ['Grassland primary producer biomass', 'Primary herbivore herd (deer/gazelle)', 'Apex predator pack (wolves/lions)'],
    setup: 'Review the pasture vegetation carrying capacity, then set herbivore and predator population numbers.',
    safety: 'Digital ecology model. Wildlife conservation in real ecosystems involves complex biodiversity management.',
    steps: ['Check vegetation biomass capacity.', 'Set herbivore count to consume grass sustainably.', 'Set predator count to maintain herbivore balance.'],
    units: 'Biomass: metric tons; Herbivore population: head; Predator count: individuals'
  }
] as const;

export const isPlayable = (slug: string) => gameDefinitions.some(g => g.slug === slug);

export type Challenge = Record<string, any>;

export function createChallenge(slug: string): Challenge {
  const pick = <T>(xs: T[]) => xs[randomInt(xs.length)];
  switch (slug) {
    case 'orbital-slingshot': {
      const radiusKm = pick([7000, 8000, 9500, 11000]); // distance from Earth's center
      const targetVelocity = Math.round(Math.sqrt(398600 / radiusKm) * 100) / 100;
      return { radiusKm, targetVelocity, altitudeKm: radiusKm - 6371 };
    }
    case 'atom-builder': {
      const elements = [
        { name: 'Helium-4', symbol: 'He', z: 2, n: 2, e: 2 },
        { name: 'Carbon-12', symbol: 'C', z: 6, n: 6, e: 6 },
        { name: 'Oxygen-16', symbol: 'O', z: 8, n: 8, e: 8 },
        { name: 'Neon-20', symbol: 'Ne', z: 10, n: 10, e: 10 },
        { name: 'Sodium-23', symbol: 'Na', z: 11, n: 12, e: 11 },
        { name: 'Chlorine-35', symbol: 'Cl', z: 17, n: 18, e: 17 }
      ];
      return pick(elements);
    }
    case 'dna-synthesizer': {
      const challenges = [
        {
          dnaStrand: ['T', 'A', 'C', 'G', 'G', 'A'],
          expectedMrna: ['A', 'U', 'G', 'C', 'C', 'U'],
          targetPeptide: 'Met-Pro (Start + Proline)',
          trait: 'Bioluminescent Marine Glow'
        },
        {
          dnaStrand: ['T', 'A', 'C', 'A', 'A', 'A'],
          expectedMrna: ['A', 'U', 'G', 'U', 'U', 'U'],
          targetPeptide: 'Met-Phe (Start + Phenylalanine)',
          trait: 'Deep Sea Thermal Resistance'
        },
        {
          dnaStrand: ['T', 'A', 'C', 'C', 'G', 'A'],
          expectedMrna: ['A', 'U', 'G', 'G', 'C', 'U'],
          targetPeptide: 'Met-Ala (Start + Alanine)',
          trait: 'Fast Photosynthesis Pigment'
        },
        {
          dnaStrand: ['T', 'A', 'C', 'C', 'T', 'G'],
          expectedMrna: ['A', 'U', 'G', 'G', 'A', 'C'],
          targetPeptide: 'Met-Asp (Start + Aspartate)',
          trait: 'Ultra-Tough Spider Silk Fiber'
        }
      ];
      return pick(challenges);
    }
    case 'kinetic-rollercoaster': {
      const loopRadius = pick([12, 16, 20, 24]);
      const minSafeHeight = Math.round(2.5 * loopRadius * 10) / 10;
      const targetHeight = Math.round(2.8 * loopRadius * 10) / 10;
      return { loopRadius, minSafeHeight, targetHeight };
    }
    case 'volcano-gas-laws': {
      const initialTempK = pick([1100, 1200, 1300, 1400]);
      const initialPressureBar = pick([240, 270, 300, 330]);
      const targetPressureBar = 120; // safe geothermal pressure
      return { initialTempK, initialPressureBar, targetPressureBar, chamberVolumeM3: 500 };
    }
    case 'ecosystem-balance': {
      const grassBiomassTons = pick([1000, 1500, 2000, 2500]);
      const targetHerbivores = Math.round(grassBiomassTons / 10);
      const targetPredators = Math.round(targetHerbivores / 10);
      return { grassBiomassTons, targetHerbivores, targetPredators };
    }
    default:
      throw new Error(`Unsupported game: ${slug}`);
  }
}

export function publicChallenge(c: Challenge) {
  // Strip hidden cheat keys if any
  const { expectedMrna, ...rest } = c;
  return rest;
}

const num = (min: number, max: number) => z.number().finite().min(min).max(max);

export function evaluateGame(slug: string, c: Challenge, input: unknown) {
  let score = 0;
  let explanation = '';
  const proximity = (actual: number, target: number, toleranceRange = 0.5) => {
    const errorRatio = Math.abs(actual - target) / (target * toleranceRange);
    return Math.max(0, Math.min(100, Math.round(100 * (1 - errorRatio))));
  };

  switch (slug) {
    case 'orbital-slingshot': {
      const a = z.object({ velocity: num(1, 15), angleDeg: num(-45, 45) }).strict().parse(input);
      const velScore = proximity(a.velocity, c.targetVelocity, 0.25);
      const anglePenalty = Math.min(40, Math.abs(a.angleDeg) * 2);
      score = Math.max(0, Math.min(100, Math.round(velScore - anglePenalty)));
      const orbitalSpeed = Math.sqrt(398600 / c.radiusKm);
      explanation = `Orbital radius r = ${c.radiusKm} km requires v = √(GM/r) = ${orbitalSpeed.toFixed(2)} km/s at 0° tangential injection. Your injection: ${a.velocity.toFixed(2)} km/s at ${a.angleDeg.toFixed(1)}°.`;
      break;
    }
    case 'atom-builder': {
      const a = z.object({ protons: z.number().int().min(1).max(30), neutrons: z.number().int().min(0).max(40), electrons: z.number().int().min(0).max(30) }).strict().parse(input);
      let pScore = a.protons === c.z ? 40 : Math.max(0, 40 - Math.abs(a.protons - c.z) * 15);
      let nScore = a.neutrons === c.n ? 30 : Math.max(0, 30 - Math.abs(a.neutrons - c.n) * 10);
      let eScore = a.electrons === c.e ? 30 : Math.max(0, 30 - Math.abs(a.electrons - c.e) * 10);
      score = pScore + nScore + eScore;
      const charge = a.protons - a.electrons;
      const mass = a.protons + a.neutrons;
      explanation = `Target: ${c.name} (${c.symbol}) with Z=${c.z}, N=${c.n}, e⁻=${c.e}. You configured: Z=${a.protons}, N=${a.neutrons}, e⁻=${a.electrons} (Mass ${mass}, Charge ${charge >= 0 ? '+' : ''}${charge}).`;
      break;
    }
    case 'dna-synthesizer': {
      const a = z.object({ mrnaSequence: z.array(z.string()).length(6) }).strict().parse(input);
      let matched = 0;
      for (let i = 0; i < 6; i++) {
        if (a.mrnaSequence[i] === c.expectedMrna[i]) matched++;
      }
      score = Math.round((matched / 6) * 100);
      explanation = `DNA: [${c.dnaStrand.join('-')}] transcribes to mRNA: [${c.expectedMrna.join('-')}]. Expressed trait: ${c.targetPeptide} (${c.trait}). You submitted: [${a.mrnaSequence.join('-')}].`;
      break;
    }
    case 'kinetic-rollercoaster': {
      const a = z.object({ dropHeight: num(10, 120) }).strict().parse(input);
      // Min safe height is 2.5R. Best height is ~2.8R. Above 4R is dangerous g-force.
      if (a.dropHeight < c.minSafeHeight) {
        score = Math.max(10, Math.round((a.dropHeight / c.minSafeHeight) * 50));
        explanation = `Drop height ${a.dropHeight.toFixed(1)} m was below the critical loop threshold (2.5R = ${c.minSafeHeight.toFixed(1)} m). The coaster stalled at loop crest and fell!`;
      } else if (a.dropHeight > c.loopRadius * 4.2) {
        score = 40;
        explanation = `Drop height ${a.dropHeight.toFixed(1)} m created extreme g-forces at loop bottom exceeding human tolerance (>6G)! Target was ~${c.targetHeight} m.`;
      } else {
        score = proximity(a.dropHeight, c.targetHeight, 0.4);
        explanation = `Loop radius R = ${c.loopRadius} m cleared cleanly! Normal force at loop crest maintained contact. Mechanical energy E = mgh converted smoothly to loop kinetic energy.`;
      }
      break;
    }
    case 'volcano-gas-laws': {
      const a = z.object({ ventOpenPercent: num(0, 100), coolantFlowPercent: num(0, 100) }).strict().parse(input);
      // Vent releases gas moles (drops pressure proportionally)
      // Coolant lowers temperature (drops pressure by T_new/T_old)
      const ventFactor = 1 - (a.ventOpenPercent * 0.5) / 100; // max 50% pressure drop via venting
      const tempFactor = 1 - (a.coolantFlowPercent * 0.4) / 100; // max 40% pressure drop via cooling
      const calculatedPressure = c.initialPressureBar * ventFactor * tempFactor;
      score = proximity(calculatedPressure, c.targetPressureBar, 0.35);
      explanation = `Initial pressure ${c.initialPressureBar} bar at ${c.initialTempK} K. With ${a.ventOpenPercent}% vent bypass and ${a.coolantFlowPercent}% coolant, chamber reached ${calculatedPressure.toFixed(1)} bar (Target: ${c.targetPressureBar} bar). PV = nRT verified.`;
      break;
    }
    case 'ecosystem-balance': {
      const a = z.object({ herbivores: z.number().int().min(1).max(500), predators: z.number().int().min(0).max(100) }).strict().parse(input);
      const hScore = proximity(a.herbivores, c.targetHerbivores, 0.4);
      const pScore = proximity(a.predators, c.targetPredators, 0.5);
      score = Math.round((hScore + pScore) / 2);
      explanation = `With ${c.grassBiomassTons} tons vegetation, 10% trophic efficiency sustains ~${c.targetHerbivores} herbivores and ~${c.targetPredators} apex predators. Your biosphere: ${a.herbivores} herbivores, ${a.predators} predators.`;
      break;
    }
    default:
      throw new Error(`Unsupported game: ${slug}`);
  }

  return { score, explanation };
}
