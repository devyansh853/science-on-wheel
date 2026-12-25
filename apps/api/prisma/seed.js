const { PrismaClient, Role, EventStatus } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();
(async()=>{
  const adminPassword=await bcrypt.hash('Admin@12345',12), userPassword=await bcrypt.hash('User@12345',12);
  const admin=await prisma.user.upsert({where:{username:'admin'},update:{},create:{username:'admin',email:'admin@scienceonwheel.local',passwordHash:adminPassword,role:Role.ADMIN,name:'Science on Wheel Administrator'}});
  const user=await prisma.user.upsert({where:{username:'user'},update:{},create:{username:'user',email:'user@scienceonwheel.local',passwordHash:userPassword,role:Role.USER,name:'Demo Science User',schoolName:'Demo School',district:'Nashik',state:'Maharashtra'}});
  const experiment=await prisma.experiment.upsert({where:{id:'demo-experiment-1'},update:{},create:{id:'demo-experiment-1',name:'Simple Electric Circuit',topic:'Electricity',description:'Build a simple circuit and observe how an electrical path allows a bulb to glow.',objective:'Understand a basic closed electrical circuit.',procedure:'Connect the cell, wires, switch and bulb. Close the switch and observe the bulb.',materials:'Cell, connecting wires, switch and small bulb.',learningInfo:'Students learn about a source, conductor, control element and load in a circuit.',safety:'Handle cells and wires carefully and avoid short circuits.'}});
  await prisma.quizQuestion.upsert({where:{id:'demo-question-1'},update:{},create:{id:'demo-question-1',experimentId:experiment.id,question:'What is required for a bulb to glow in a simple circuit?',optionA:'A closed conducting path',optionB:'Only a bulb',optionC:'Only a wire',optionD:'An open switch',correctOption:0,explanation:'Current needs a complete conducting path.'}});
  const event=await prisma.event.upsert({where:{id:'demo-event-1'},update:{},create:{id:'demo-event-1',title:'Science on Wheel School Visit',schoolName:'Demo School',district:'Nashik',state:'Maharashtra',scheduledDate:new Date(Date.now()+7*86400000),expectedArrival:'10:00 AM',status:EventStatus.SCHEDULED,description:'Practical science learning visit with demonstrations and experiments.'}});
  await prisma.eventRegistration.upsert({where:{userId_eventId:{userId:user.id,eventId:event.id}},update:{},create:{userId:user.id,eventId:event.id}});
  console.log('Seeded',admin.username,user.username);
})().catch(e=>{console.error(e);process.exit(1)}).finally(()=>prisma.$disconnect());
