import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';

const root = process.cwd();
const require = createRequire(import.meta.url);
const { config } = require(resolve(root, 'node_modules/dotenv'));
config({ path: resolve(root, '.env'), quiet: true });

const { PrismaClient } = require(resolve(root, 'node_modules/@prisma/client'));
const prisma = new PrismaClient({ datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL });

// Parse the 49 official Vigyan Bharati experiments and 25 quiz questions directly from apps/api/prisma/seed.ts
function loadOfficialCatalogue() {
  const src = readFileSync(resolve(root, 'apps/api/prisma/seed.ts'), 'utf8');
  const expMatch = src.match(/const experimentsData = (\[[\s\S]*?\n  \]);/);
  const quizMatch = src.match(/const quizzesData = (\[[\s\S]*?\n  \]);/);
  if (!expMatch || !quizMatch) throw new Error('Could not parse official catalogue from apps/api/prisma/seed.ts');
  const experimentsData = new Function(`return ${expMatch[1]}`)();
  const quizzesData = new Function(`return ${quizMatch[1]}`)();
  return { experimentsData, quizzesData };
}

const GAME_CATALOG = [
  { slug: 'orbital-slingshot', title: 'Orbit & Gravity Slingshot', subject: 'Astronomy', icon: '🪐', difficulty: 'Medium', xpReward: 60, description: 'Adjust launch velocity and periapsis angle to slingshot a probe around a planet using Newtonian gravity.', instructions: 'Use the interactive launch sliders to hit the target orbit zone before the timer expires.' },
  { slug: 'atom-builder', title: 'Subatomic Element Synthesizer', subject: 'Chemistry', icon: '⚛️', difficulty: 'Medium', xpReward: 60, description: 'Balance protons, neutrons, and electrons to construct stable atomic isotopes and identify elements.', instructions: 'Match the requested atomic number, mass number, and net charge.' },
  { slug: 'dna-synthesizer', title: 'DNA Codon & Protein Lab', subject: 'Biology', icon: '🧬', difficulty: 'Easy', xpReward: 60, description: 'Pair complementary nucleotides and transcribe mRNA codons to synthesize target amino acid chains.', instructions: 'Select matching base pairs (A–T, C–G) and decode the mRNA codon.' },
  { slug: 'kinetic-rollercoaster', title: 'Kinetic Rollercoaster & Energy Lab', subject: 'Physics', icon: '🎢', difficulty: 'Medium', xpReward: 60, description: 'Explore conservation of mechanical energy by trading gravitational potential energy for kinetic speed.', instructions: 'Set track drop height and friction to clear the loop safely without stalling.' },
  { slug: 'volcano-gas-laws', title: 'Magma Chamber & Gas Laws', subject: 'Earth Science', icon: '🌋', difficulty: 'Hard', xpReward: 60, description: 'Model Boyle and Charles law relationships inside a pressurized magma chamber.', instructions: 'Control temperature and volume to reach the target pressure reading.' },
  { slug: 'ecosystem-balance', title: 'Apex Biosphere Predator-Prey Lab', subject: 'Ecology', icon: '🦁', difficulty: 'Easy', xpReward: 60, description: 'Balance producers, herbivores, and apex predators to maintain a stable carrying capacity.', instructions: 'Tune starting populations so all trophic levels survive the simulation.' },
];

const GENERAL_SCIENCE_QUIZZES = [
  ['Physics', 'Which force keeps planets in orbit around the Sun?', ['Magnetic force', 'Gravity', 'Friction', 'Buoyant force'], 1, 'Gravity provides the centripetal pull that keeps planets in orbit.'],
  ['Physics', 'What is the SI unit of electric current?', ['Volt', 'Ohm', 'Ampere', 'Watt'], 2, 'Electric current is measured in amperes (A).'],
  ['Chemistry', 'What is the pH of a neutral solution at room temperature?', ['0', '5', '7', '14'], 2, 'A neutral solution has equal H⁺ and OH⁻ concentrations, giving pH 7.'],
  ['Chemistry', 'Which gas is released when an acid reacts with a carbonate?', ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'], 1, 'Acid-carbonate reactions release carbon dioxide gas.'],
  ['Zoology', 'Which organ pumps blood through the human body?', ['Lung', 'Kidney', 'Heart', 'Liver'], 2, 'The heart is a muscular pump that circulates blood.'],
  ['Zoology', 'What is the basic structural unit of all living organisms?', ['Tissue', 'Cell', 'Organ', 'Nucleus'], 1, 'The cell is the smallest unit capable of carrying out life processes.'],
  ['Botany', 'Which pigment gives most green plants their colour?', ['Haemoglobin', 'Chlorophyll', 'Melanin', 'Keratin'], 1, 'Chlorophyll absorbs light energy for photosynthesis.'],
  ['Botany', 'Where does most photosynthesis take place in a plant cell?', ['Mitochondria', 'Ribosome', 'Chloroplast', 'Vacuole'], 2, 'Chloroplasts contain chlorophyll and are the main site of photosynthesis.'],
  ['Mathematics', 'What is the value of π approximately?', ['2.14', '3.14', '4.14', '1.34'], 1, 'The ratio of a circle’s circumference to its diameter is approximately 3.14.'],
  ['Mathematics', 'What is the probability of getting heads when a fair coin is tossed once?', ['0', '1/4', '1/2', '1'], 2, 'There are two equally likely outcomes, so the probability is 1/2.'],
];

const SCHOOLS_DATA = [
  { key: 'udise:27090100101', udiseCode: '27090100101', name: 'Government Vidyaniketan, Nagpur', district: 'Nagpur', city: 'Nagpur', pin: '440001', type: 'Government', board: 'State Board', medium: 'Marathi', students: 420, lab: false, priority: 'HIGH_OUTREACH', score: 84, lat: 21.1458, lng: 79.0882 },
  { key: 'udise:27250100202', udiseCode: '27250100202', name: 'Zilla Parishad High School, Pune', district: 'Pune', city: 'Pune', pin: '411001', type: 'Government', board: 'State Board', medium: 'Marathi', students: 510, lab: false, priority: 'HIGH_OUTREACH', score: 81, lat: 18.5204, lng: 73.8567 },
  { key: 'udise:27200100303', udiseCode: '27200100303', name: 'Kendriya Vidyalaya, Nashik', district: 'Nashik', city: 'Nashik', pin: '422001', type: 'Government', board: 'CBSE', medium: 'English', students: 680, lab: true, priority: 'STANDARD', score: 52, lat: 19.9975, lng: 73.7898 },
  { key: 'udise:27230100404', udiseCode: '27230100404', name: 'Elphinstone High School, Mumbai', district: 'Mumbai City', city: 'Mumbai', pin: '400001', type: 'Government', board: 'State Board', medium: 'English', students: 740, lab: true, priority: 'MEDIUM_PRIORITY', score: 63, lat: 18.9296, lng: 72.8317 },
  { key: 'udise:27080100505', udiseCode: '27080100505', name: 'Jawahar Navodaya Vidyalaya, Wardha', district: 'Wardha', city: 'Wardha', pin: '442001', type: 'Government', board: 'CBSE', medium: 'English', students: 460, lab: false, priority: 'HIGH_OUTREACH', score: 78, lat: 20.7453, lng: 78.6022 },
  { key: 'udise:27070100606', udiseCode: '27070100606', name: 'Sainik School, Chandrapur', district: 'Chandrapur', city: 'Chandrapur', pin: '442401', type: 'Government', board: 'CBSE', medium: 'English', students: 540, lab: true, priority: 'MEDIUM_PRIORITY', score: 65, lat: 19.9615, lng: 79.2961 },
];

async function main() {
  console.log('Seeding Science On Wheels - Master database...');
  const { experimentsData, quizzesData } = loadOfficialCatalogue();

  // Fetch existing Master Roles & Districts (NEVER overwrite them)
  const roles = await prisma.role.findMany();
  const roleMap = new Map(roles.map(r => [r.name, r.id]));
  const districts = await prisma.district.findMany();
  const districtMap = new Map(districts.map(d => [d.name.toLowerCase(), d]));

  if (!roleMap.has('SUPER_ADMIN') || !districtMap.has('nagpur')) {
    throw new Error('Expected pre-seeded Master Role and District records not found.');
  }

  // 1. Seed 49 official Vigyan Bharati Experiments
  for (const exp of experimentsData) {
    await prisma.experiment.upsert({
      where: { id: exp.id },
      update: {
        title: exp.name,
        subject: exp.subject,
        topic: exp.topic,
        targetGradeRange: exp.classRange || null,
        description: exp.description,
        objective: exp.objective,
        procedure: exp.procedure,
        materials: exp.materials,
        learningInfo: exp.learningInfo,
        safetyInstructions: exp.safety || 'Follow teacher supervision and laboratory safety guidelines.',
        durationMinutes: 25,
        riskLevel: exp.subject === 'Chemistry' ? 'MEDIUM' : 'LOW',
        isActive: true,
      },
      create: {
        id: exp.id,
        title: exp.name,
        subject: exp.subject,
        topic: exp.topic,
        targetGradeRange: exp.classRange || null,
        description: exp.description,
        objective: exp.objective,
        procedure: exp.procedure,
        materials: exp.materials,
        learningInfo: exp.learningInfo,
        safetyInstructions: exp.safety || 'Follow teacher supervision and laboratory safety guidelines.',
        durationMinutes: 25,
        riskLevel: exp.subject === 'Chemistry' ? 'MEDIUM' : 'LOW',
        isActive: true,
      },
    });
  }
  console.log(`  ✓ Experiments: ${experimentsData.length} official Vigyan Bharati practicals`);

  // 2. Seed 6 Game Experiments + 6 Interactive Games
  for (const g of GAME_CATALOG) {
    const expId = `game-experiment-${g.slug}`;
    await prisma.experiment.upsert({
      where: { id: expId },
      update: { title: g.title, subject: g.subject, isActive: true },
      create: {
        id: expId,
        title: g.title,
        subject: g.subject,
        topic: g.title,
        description: g.description,
        objective: `Investigate ${g.title.toLowerCase()} and explain the observed outcome.`,
        procedure: g.instructions,
        materials: 'Browser-based interactive lab model; no physical materials required.',
        learningInfo: g.description,
        safetyInstructions: 'Digital activity only. Physical laboratory activities require teacher supervision.',
        durationMinutes: 10,
        riskLevel: 'LOW',
        isActive: true,
      },
    });
    await prisma.game.upsert({
      where: { slug: g.slug },
      update: { title: g.title, subject: g.subject, experimentId: expId, isActive: true },
      create: {
        id: `game-${g.slug}`,
        slug: g.slug,
        title: g.title,
        subject: g.subject,
        icon: g.icon,
        difficulty: g.difficulty,
        description: g.description,
        instructions: g.instructions,
        xpReward: g.xpReward,
        maxScore: 100,
        experimentId: expId,
        defaultLinkInitialized: true,
        isActive: true,
      },
    });
  }
  const games = await prisma.game.findMany();
  console.log(`  ✓ Games: ${games.length} interactive labs linked to experiments`);

  // 3. Seed Quizzes & QuizQuestions (25 experiment-linked + 10 general science)
  const expSubjects = ['Physics', 'Chemistry', 'Zoology', 'Botany', 'Mathematics'];
  const quizIdsBySubject = new Map();
  for (const subj of expSubjects) {
    const repExp = experimentsData.find(e => e.subject === subj);
    const quizId = `quiz-official-${subj.toLowerCase()}`;
    await prisma.quiz.upsert({
      where: { id: quizId },
      update: {},
      create: {
        id: quizId,
        experimentId: repExp.id,
        title: `${subj} Concept Check`,
        totalMarks: 5,
      },
    });
    quizIdsBySubject.set(subj, quizId);
  }
  for (const q of quizzesData) {
    await prisma.quizQuestion.upsert({
      where: { id: q.id },
      update: {
        quizId: quizIdsBySubject.get(q.subject) || null,
        subject: q.subject,
        experimentId: q.experimentId,
        questionText: q.question,
        options: [q.optionA, q.optionB, q.optionC, q.optionD],
        correctOption: q.correctOption,
        explanation: q.explanation,
      },
      create: {
        id: q.id,
        quizId: quizIdsBySubject.get(q.subject) || null,
        subject: q.subject,
        experimentId: q.experimentId,
        questionText: q.question,
        options: [q.optionA, q.optionB, q.optionC, q.optionD],
        correctOption: q.correctOption,
        explanation: q.explanation,
      },
    });
  }
  for (let i = 0; i < GENERAL_SCIENCE_QUIZZES.length; i++) {
    const [subject, questionText, options, correctOption, explanation] = GENERAL_SCIENCE_QUIZZES[i];
    await prisma.quizQuestion.upsert({
      where: { id: `q-gen-${i + 1}` },
      update: {},
      create: { id: `q-gen-${i + 1}`, subject, questionText, options, correctOption, explanation },
    });
  }
  console.log(`  ✓ Quizzes: ${expSubjects.length} subject quizzes, ${quizzesData.length + GENERAL_SCIENCE_QUIZZES.length} questions`);

  // 4. Seed 6 Maharashtra Schools linked to Master Region & District IDs
  const schools = [];
  for (const s of SCHOOLS_DATA) {
    const dist = districtMap.get(s.district.toLowerCase());
    const existing = await prisma.school.findFirst({ where: { OR: [{ udiseCode: s.udiseCode }, { identityKey: s.key }] } });
    const row = existing
      ? await prisma.school.update({
          where: { id: existing.id },
          data: {
            name: s.name, schoolType: s.type, board: s.board, medium: s.medium,
            cityVillage: s.city, pinCode: s.pin, districtId: dist?.id || null, regionId: dist?.regionId || null,
            latitude: s.lat, longitude: s.lng, locationVerified: true, totalStudents: s.students,
            hasScienceLab: s.lab, hasElectricity: true, hasInternet: true,
            priorityScore: s.score, priorityCategory: s.priority,
          },
        })
      : await prisma.school.create({
          data: {
            identityKey: s.key, udiseCode: s.udiseCode, name: s.name, schoolType: s.type,
            board: s.board, medium: s.medium, cityVillage: s.city, pinCode: s.pin,
            address: `${s.name}, ${s.city}, Maharashtra - ${s.pin}`,
            districtId: dist?.id || null, regionId: dist?.regionId || null,
            latitude: s.lat, longitude: s.lng, locationSource: 'VERIFIED', locationVerified: true,
            totalStudents: s.students, hasScienceLab: s.lab, hasElectricity: true, hasInternet: true,
            priorityScore: s.score, priorityCategory: s.priority,
          },
        });
    schools.push(row);
  }
  console.log(`  ✓ Schools: ${schools.length} Maharashtra government schools linked to Regions & Districts`);

  // 5. Seed Users (Admin, Regional Admin, Science Communicator, 6 School Teachers, 3 Students)
  const adminPassHash = await bcrypt.hash('Admin@2026!', 10);
  const demoPassHash = await bcrypt.hash('ScienceDemo2026!', 10);
  const nagpurDist = districtMap.get('nagpur');

  async function upsertUser(data) {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) return existing;
    return prisma.user.create({ data });
  }

  const superAdmin = await upsertUser({
    username: 'admin', email: 'admin@scienceonwheel.local', passwordHash: adminPassHash,
    name: 'Science on Wheel Super Admin', roleId: roleMap.get('SUPER_ADMIN'),
    accountType: 'SCHOOL', status: 'ACTIVE', schoolId: schools[0].id,
    regionId: nagpurDist?.regionId, districtId: nagpurDist?.id,
  });
  const demoAdmin = await upsertUser({
    username: 'demo-1', email: 'demo-1@science.local', passwordHash: demoPassHash,
    name: 'Demo Coordinator 1 (Admin)', roleId: roleMap.get('SUPER_ADMIN'),
    accountType: 'SCHOOL', status: 'ACTIVE', schoolId: schools[0].id,
    regionId: nagpurDist?.regionId, districtId: nagpurDist?.id,
  });
  const regionalAdmin = await upsertUser({
    username: 'regional-nagpur', email: 'regional.nagpur@science.local', passwordHash: demoPassHash,
    name: 'Nagpur Division Admin', roleId: roleMap.get('REGIONAL_ADMIN'),
    accountType: 'SCHOOL', status: 'ACTIVE', regionId: nagpurDist?.regionId, districtId: nagpurDist?.id,
  });
  const communicator = await upsertUser({
    username: 'communicator-1', email: 'communicator-1@science.local', passwordHash: demoPassHash,
    name: 'Field Science Communicator 1', roleId: roleMap.get('SCIENCE_COMMUNICATOR'),
    accountType: 'SCHOOL', status: 'ACTIVE', regionId: nagpurDist?.regionId, districtId: nagpurDist?.id,
  });

  const schoolUsers = [];
  for (let i = 0; i < schools.length; i++) {
    const u = await upsertUser({
      username: `demo-${i + 2}`,
      email: `demo-${i + 2}@science.local`,
      passwordHash: demoPassHash,
      name: `School Coordinator — ${schools[i].cityVillage}`,
      roleId: roleMap.get('TEACHER'),
      accountType: 'SCHOOL',
      status: 'ACTIVE',
      schoolId: schools[i].id,
      regionId: schools[i].regionId,
      districtId: schools[i].districtId,
    });
    schoolUsers.push(u);
  }

  const studentUsers = [];
  for (let i = 0; i < 3; i++) {
    const u = await upsertUser({
      username: `student-demo-${i + 1}`,
      email: `student-demo-${i + 1}@science.local`,
      passwordHash: demoPassHash,
      name: `Demo Student ${i + 1}`,
      roleId: roleMap.get('STUDENT'),
      accountType: 'STUDENT',
      status: 'ACTIVE',
      schoolId: schools[i].id,
      regionId: schools[i].regionId,
      districtId: schools[i].districtId,
    });
    studentUsers.push(u);
  }
  console.log(`  ✓ Users: 2 SUPER_ADMIN, 1 REGIONAL_ADMIN, 1 SCIENCE_COMMUNICATOR, ${schoolUsers.length} SCHOOL/TEACHER, ${studentUsers.length} STUDENT`);

  // 6. Seed 1 Mobile Lab Bus & 1 Active Route in Nagpur Division
  const bus = await prisma.bus.upsert({
    where: { registrationNumber: 'MH-31-SW-1001' },
    update: {},
    create: {
      busCode: 'SOW-VAN-01',
      registrationNumber: 'MH-31-SW-1001',
      regionId: nagpurDist.regionId,
      driverId: communicator.id,
      seatingCapacity: 6,
      status: 'AVAILABLE',
      currentLat: 21.1458,
      currentLng: 79.0882,
      insuranceExpiry: new Date('2027-12-31T00:00:00.000Z'),
      fitnessExpiry: new Date('2027-12-31T00:00:00.000Z'),
    },
  });
  await prisma.route.upsert({
    where: { routeCode: 'NGP-DEMO-01' },
    update: {},
    create: {
      routeCode: 'NGP-DEMO-01',
      routeName: 'Nagpur Division Science Circuit',
      regionId: nagpurDist.regionId,
      status: 'ACTIVE',
      startLocation: 'Nagpur Hub',
      endLocation: 'Chandrapur Hub',
      totalDistanceKm: 185,
      durationMinutes: 240,
      optimizationScore: 88,
    },
  });

  // 7. Seed Students (18) & Teachers (6)
  const existingStudents = await prisma.student.count();
  let students = await prisma.student.findMany({ include: { School: true } });
  if (existingStudents === 0) {
    for (let i = 0; i < 18; i++) {
      const si = i % schools.length;
      const linkedUser = i < 3 ? studentUsers[i] : null;
      await prisma.student.create({
        data: {
          ownerId: schoolUsers[si].id,
          userId: linkedUser?.id || null,
          schoolId: schools[si].id,
          name: linkedUser ? linkedUser.name : `Learner ${i + 1} (${schools[si].cityVillage})`,
          grade: `Class ${6 + (i % 5)}`,
          section: ['A', 'B', 'C'][i % 3],
          rollNumber: `SOW-${String(i + 1).padStart(3, '0')}`,
          totalXp: 40 + (i % 5) * 35,
          level: 1 + Math.floor((40 + (i % 5) * 35) / 100),
          isActive: true,
        },
      });
    }
    students = await prisma.student.findMany({ include: { School: true } });
  }

  const existingTeachers = await prisma.teacher.count();
  let teachers = await prisma.teacher.findMany({ include: { School: true } });
  if (existingTeachers === 0) {
    const subjects = ['Physics', 'Chemistry', 'Botany', 'Zoology', 'Mathematics', 'Physics'];
    for (let i = 0; i < schools.length; i++) {
      await prisma.teacher.create({
        data: {
          ownerId: schoolUsers[i].id,
          userId: schoolUsers[i].id,
          schoolId: schools[i].id,
          name: `Prof. Coordinator ${i + 1} (${schools[i].cityVillage})`,
          subjectTaught: subjects[i],
          isActive: true,
        },
      });
    }
    teachers = await prisma.teacher.findMany({ include: { School: true } });
  }
  console.log(`  ✓ Roster: ${students.length} students, ${teachers.length} teachers`);

  // 8. Seed Events (only if empty)
  let events = await prisma.event.findMany({ include: { School: true } });
  if (events.length === 0) {
    const now = Date.now();
    for (let i = 0; i < 12; i++) {
      const si = i % schools.length;
      const isCompleted = i < 8;
      const isScheduled = i >= 8 && i < 10;
      const dayOffset = isCompleted ? -(8 - i) : (i - 7) * 2;
      const eventDate = new Date(now + dayOffset * 86400000);
      const ev = await prisma.event.create({
        data: {
          eventCode: `SOW-MH-${String(i + 1).padStart(3, '0')}`,
          title: `Science on Wheel Visit — ${schools[si].name}`,
          schoolId: schools[si].id,
          busId: bus.id,
          eventDate,
          startTime: '10:00 AM',
          endTime: '02:00 PM',
          expectedStudentCount: 60 + i * 5,
          status: isCompleted ? 'COMPLETED' : isScheduled ? 'SCHEDULED' : 'REQUESTED',
          experimentsFinalized: isCompleted,
          learningMaterialsReady: isCompleted,
          readinessPercentage: isCompleted ? 100 : isScheduled ? 50 : 0,
          description: `Mobile science laboratory demonstration at ${schools[si].name}.`,
          createdAt: eventDate,
        },
      });

      await prisma.eventRegistration.create({
        data: { userId: schoolUsers[si].id, eventId: ev.id, status: isCompleted || isScheduled ? 'APPROVED' : 'PENDING', notes: 'Initial school visit registration.' },
      });

      if (isCompleted) {
        const exp = experimentsData[i % experimentsData.length];
        await prisma.programExperiment.create({
          data: { eventId: ev.id, experimentId: exp.id, sequence: 1, objectives: exp.objective, durationMinutes: 30, targetGrade: exp.classRange || 'Class VI to VIII', facilitatorId: communicator.id },
        });
        await prisma.readinessCheck.createMany({
          data: [
            { eventId: ev.id, category: 'SAFETY', label: 'Safety review', completed: true, evidence: 'All safety kits verified on van.', reviewedById: superAdmin.id },
            { eventId: ev.id, category: 'MATERIALS', label: 'Materials checklist', completed: true, evidence: 'All lab materials packed and inspected.', reviewedById: superAdmin.id },
          ],
        });
        const schoolStudents = students.filter(s => s.schoolId === schools[si].id);
        const schoolTeacher = teachers.find(t => t.schoolId === schools[si].id);
        for (const stu of schoolStudents) {
          await prisma.attendance.create({ data: { eventId: ev.id, studentId: stu.id, isPresent: true, recordedById: communicator.id, createdAt: eventDate } });
        }
        if (schoolTeacher) {
          await prisma.attendance.create({ data: { eventId: ev.id, teacherId: schoolTeacher.id, isPresent: true, recordedById: communicator.id, createdAt: eventDate } });
        }
        const sess = await prisma.experimentSession.create({
          data: {
            eventId: ev.id, experimentId: exp.id, conductedById: communicator.id,
            studentsParticipated: schoolStudents.length, durationMinutes: 35, effectiveness: 4 + (i % 2),
            notes: 'High student curiosity and active hands-on participation.', createdAt: eventDate,
          },
        });
        for (const stu of schoolStudents) {
          await prisma.sessionParticipant.create({ data: { sessionId: sess.id, studentId: stu.id } });
        }
        await prisma.classroomLog.create({
          data: { eventId: ev.id, authorId: communicator.id, category: 'OBSERVATION', notes: 'Students completed observation worksheets successfully.', createdAt: eventDate },
        });
      }
    }
    events = await prisma.event.findMany({ include: { School: true }, orderBy: { eventDate: 'asc' } });
  }
  console.log(`  ✓ Events: ${events.length} (with attendance, readiness checks, sessions & logs)`);

  // 9. Seed LearningResources, Assignments, Submissions, Feedback, GameScores, QuizAttempts, Certificates
  if ((await prisma.learningResource.count()) === 0) {
    const resList = [];
    for (let i = 0; i < 6; i++) {
      resList.push(await prisma.learningResource.create({
        data: {
          authorId: superAdmin.id,
          title: `Science Practical Worksheet ${i + 1}`,
          resourceType: i % 2 === 0 ? 'WORKSHEET' : 'TEXT',
          subject: ['Physics', 'Chemistry', 'Botany', 'Zoology', 'Mathematics', 'Physics'][i],
          targetGrade: `Class ${6 + (i % 4)}`,
          body: 'Follow the guided observation table and discuss your findings with your teacher.',
          safetyLevel: 'SUPERVISED',
          isPublished: true,
        },
      }));
    }
    const completedEvents = events.filter(e => e.status === 'COMPLETED');
    for (let i = 0; i < completedEvents.length; i++) {
      const ev = completedEvents[i];
      const assignment = await prisma.learningAssignment.create({
        data: {
          createdById: superAdmin.id, eventId: ev.id, resourceId: resList[i % resList.length].id,
          schoolId: ev.schoolId, title: `${i % 2 ? 'POST' : 'PRE'} Visit Reflection ${i + 1}`,
          instructions: 'Write one key observation and one follow-up question.', phase: i % 2 ? 'POST' : 'PRE',
          maxScore: 10, isPublished: true,
        },
      });
      const stu = students.find(s => s.schoolId === ev.schoolId);
      if (stu) {
        await prisma.assignmentSubmission.create({
          data: { assignmentId: assignment.id, studentId: stu.id, response: 'Observed the reaction clearly and recorded measurements.', score: 7 + (i % 4), review: 'Well explained observation!', reviewedById: superAdmin.id, reviewedAt: new Date() },
        });
      }
    }
  }

  if ((await prisma.feedback.count()) === 0) {
    const completedEvents = events.filter(e => e.status === 'COMPLETED');
    for (let i = 0; i < 12; i++) {
      const ev = completedEvents[i % completedEvents.length];
      const role = ['STUDENT', 'TEACHER', 'SCIENCE_COMMUNICATOR'][i % 3];
      await prisma.feedback.create({
        data: {
          userId: schoolUsers[i % schoolUsers.length].id,
          eventId: ev.id,
          schoolId: ev.schoolId,
          userRole: role,
          rating: 4 + (i % 2),
          comments: 'Engaging mobile science lab session with clear hands-on demonstrations.',
          responses: {
            respondentRole: role === 'SCIENCE_COMMUNICATOR' ? 'STAFF' : role,
            gamesRating: 4 + (i % 2),
            quizRating: 4,
            experimentRating: 5,
            experimentOrgRating: 4,
            staffStudentRating: 5,
          },
          createdAt: ev.eventDate || new Date(),
        },
      });
    }
  }

  if ((await prisma.gameScore.count()) === 0) {
    const allPlayers = [...schoolUsers, ...studentUsers];
    for (let i = 0; i < 18; i++) {
      const g = games[i % games.length];
      const evDate = events[i % 8]?.eventDate || new Date();
      await prisma.gameScore.create({
        data: {
          userId: allPlayers[i % allPlayers.length].id,
          gameId: g.id,
          score: 70 + (i % 28),
          xpEarned: 42 + (i % 18),
          timeSpentSec: 85 + i * 7,
          createdAt: evDate,
        },
      });
    }
  }

  if ((await prisma.quizAttempt.count()) === 0) {
    const allPlayers = [...schoolUsers, ...studentUsers];
    for (let i = 0; i < 12; i++) {
      const score = 6 + (i % 5);
      const evDate = events[i % 8]?.eventDate || new Date();
      await prisma.quizAttempt.create({
        data: {
          userId: allPlayers[i % allPlayers.length].id,
          score,
          maxScore: 10,
          accuracy: score * 10,
          createdAt: evDate,
        },
      });
    }
  }

  // 10. Seed 2 valid issued Certificates
  if ((await prisma.certificate.count()) === 0) {
    const completedEvents = events.filter(e => e.status === 'COMPLETED');
    for (let i = 0; i < Math.min(2, completedEvents.length); i++) {
      const ev = completedEvents[i];
      const stu = students.find(s => s.schoolId === ev.schoolId);
      if (stu) {
        await prisma.certificate.create({
          data: {
            publicCode: randomUUID(),
            studentId: stu.id,
            eventId: ev.id,
            title: `[TOP_STUDENT] Certificate of Excellence — Science On Wheels`,
            issuedById: superAdmin.id,
            issuedAt: ev.eventDate || new Date(),
          },
        });
      }
    }
  }

  // 11. Set analytics.startedAt in SystemConfig
  await prisma.systemConfig.upsert({
    where: { key: 'analytics.startedAt' },
    create: { key: 'analytics.startedAt', value: new Date(Date.now() - 8 * 86400000).toISOString(), description: 'Analytics tracking start date' },
    update: {},
  });

  console.log('✓ Core Master seed complete!');
}

main()
  .catch(e => { console.error('SEED ERROR:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());

