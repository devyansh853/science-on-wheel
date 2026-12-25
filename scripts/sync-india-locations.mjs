import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const require = createRequire(import.meta.url);
const { config } = require(resolve(root, 'node_modules/dotenv'));
config({ path: resolve(root, '.env'), quiet: true });

const { PrismaClient } = require(resolve(root, 'node_modules/@prisma/client'));
const prisma = new PrismaClient({ datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL });

const STATE_CODES = {
  'Andaman and Nicobar Islands': 'AN',
  'Andhra Pradesh': 'AP',
  'Arunachal Pradesh': 'AR',
  'Assam': 'AS',
  'Bihar': 'BR',
  'Chandigarh': 'CH',
  'Chhattisgarh': 'CG',
  'Dadra and Nagar Haveli and Daman and Diu': 'DH',
  'Delhi': 'DL',
  'Goa': 'GA',
  'Gujarat': 'GJ',
  'Haryana': 'HR',
  'Himachal Pradesh': 'HP',
  'Jammu and Kashmir': 'JK',
  'Jharkhand': 'JH',
  'Karnataka': 'KA',
  'Kerala': 'KL',
  'Ladakh': 'LA',
  'Lakshadweep': 'LD',
  'Madhya Pradesh': 'MP',
  'Maharashtra': 'MH',
  'Manipur': 'MN',
  'Meghalaya': 'ML',
  'Mizoram': 'MZ',
  'Nagaland': 'NL',
  'Odisha': 'OD',
  'Puducherry': 'PY',
  'Punjab': 'PB',
  'Rajasthan': 'RJ',
  'Sikkim': 'SK',
  'Tamil Nadu': 'TN',
  'Telangana': 'TS',
  'Tripura': 'TR',
  'Uttar Pradesh': 'UP',
  'Uttarakhand': 'UK',
  'West Bengal': 'WB',
};

const places = JSON.parse(readFileSync(resolve(root, 'apps/api/data/indiaPlaces.json'), 'utf8'));

try {
  const existingStates = await prisma.state.findMany({
    include: { Region: { include: { District: true } } },
  });
  const stateByCode = new Map(existingStates.map(s => [s.code, s]));

  let statesAdded = 0;
  let regionsAdded = 0;
  let districtsAdded = 0;

  for (const [stateName, distMap] of Object.entries(places)) {
    const code = STATE_CODES[stateName];
    if (!code) throw new Error(`Missing code for state: ${stateName}`);

    // Preserve Maharashtra (MH), its 6 divisions, and 36 official districts untouched.
    if (code === 'MH' && stateByCode.has('MH')) {
      console.log('  ✓ Preserved existing Maharashtra (MH) divisions and districts');
      continue;
    }

    let state = stateByCode.get(code);
    if (!state) {
      state = await prisma.state.create({
        data: { name: stateName, code },
        include: { Region: { include: { District: true } } },
      });
      stateByCode.set(code, state);
      statesAdded++;
    }

    let region = state.Region[0];
    if (!region) {
      region = await prisma.region.create({
        data: { stateId: state.id, name: `${stateName} Region` },
        include: { District: true },
      });
      state.Region.push(region);
      regionsAdded++;
    }

    const existingDistNames = new Set(
      state.Region.flatMap(r => r.District.map(d => d.name.toLowerCase().trim()))
    );
    const toInsert = Object.keys(distMap)
      .filter(name => !existingDistNames.has(name.toLowerCase().trim()))
      .map(name => ({ regionId: region.id, name }));

    if (toInsert.length > 0) {
      await prisma.district.createMany({ data: toInsert });
      districtsAdded += toInsert.length;
    }
  }

  const [totalStates, totalRegions, totalDistricts] = await Promise.all([
    prisma.state.count(),
    prisma.region.count(),
    prisma.district.count(),
  ]);
  console.log(`Added: states=${statesAdded}, regions=${regionsAdded}, districts=${districtsAdded}`);
  console.log(`Master DB totals: states=${totalStates}, regions=${totalRegions}, districts=${totalDistricts}`);
} finally {
  await prisma.$disconnect();
}

