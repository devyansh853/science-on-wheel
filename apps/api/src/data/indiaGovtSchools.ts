// Curated directory of flagship central and state government schools across India.
// Includes the 33 original Sainik Schools, 5 Rashtriya Military Schools, RIMC,
// notable Kendriya Vidyalayas / Jawahar Navodaya Vidyalayas, and renowned state government schools.
// Note: India has >1.4M schools; manual entry remains enabled for any unlisted school.

export interface GovtSchoolEntry {
  name: string;
  state: string;
  district?: string;
  category: 'Sainik School' | 'Military School' | 'Central Govt' | 'State Govt';
}

export const indiaGovtSchools: GovtSchoolEntry[] = [
  // 33 Original Sainik Schools (Ministry of Defence / Sainik Schools Society)
  { name: 'Sainik School, Korukonda', state: 'Andhra Pradesh', district: 'Vizianagaram', category: 'Sainik School' },
  { name: 'Sainik School, Kalikiri', state: 'Andhra Pradesh', district: 'Annamayya', category: 'Sainik School' },
  { name: 'Sainik School, East Siang', state: 'Arunachal Pradesh', district: 'East Siang', category: 'Sainik School' },
  { name: 'Sainik School, Goalpara', state: 'Assam', district: 'Goalpara', category: 'Sainik School' },
  { name: 'Sainik School, Nalanda', state: 'Bihar', district: 'Nalanda', category: 'Sainik School' },
  { name: 'Sainik School, Gopalganj', state: 'Bihar', district: 'Gopalganj', category: 'Sainik School' },
  { name: 'Sainik School, Ambikapur', state: 'Chhattisgarh', district: 'Surguja', category: 'Sainik School' },
  { name: 'Sainik School, Balachadi', state: 'Gujarat', district: 'Jamnagar', category: 'Sainik School' },
  { name: 'Sainik School, Kunjpura', state: 'Haryana', district: 'Karnal', category: 'Sainik School' },
  { name: 'Sainik School, Rewari', state: 'Haryana', district: 'Rewari', category: 'Sainik School' },
  { name: 'Sainik School, Sujanpur Tira', state: 'Himachal Pradesh', district: 'Hamirpur', category: 'Sainik School' },
  { name: 'Sainik School, Nagrota', state: 'Jammu and Kashmir', district: 'Jammu', category: 'Sainik School' },
  { name: 'Sainik School, Tilaiya', state: 'Jharkhand', district: 'Koderma', category: 'Sainik School' },
  { name: 'Sainik School, Vijayapura (Bijapur)', state: 'Karnataka', district: 'Vijayapura', category: 'Sainik School' },
  { name: 'Sainik School, Kodagu', state: 'Karnataka', district: 'Kodagu', category: 'Sainik School' },
  { name: 'Sainik School, Kazhakootam', state: 'Kerala', district: 'Thiruvananthapuram', category: 'Sainik School' },
  { name: 'Sainik School, Rewa', state: 'Madhya Pradesh', district: 'Rewa', category: 'Sainik School' },
  { name: 'Sainik School, Satara', state: 'Maharashtra', district: 'Satara', category: 'Sainik School' },
  { name: 'Sainik School, Chandrapur', state: 'Maharashtra', district: 'Chandrapur', category: 'Sainik School' },
  { name: 'Sainik School, Imphal', state: 'Manipur', district: 'Imphal East', category: 'Sainik School' },
  { name: 'Sainik School, Chhingchhip', state: 'Mizoram', district: 'Serchhip', category: 'Sainik School' },
  { name: 'Sainik School, Punglwa', state: 'Nagaland', district: 'Peren', category: 'Sainik School' },
  { name: 'Sainik School, Bhubaneswar', state: 'Odisha', district: 'Khordha', category: 'Sainik School' },
  { name: 'Sainik School, Sambalpur', state: 'Odisha', district: 'Sambalpur', category: 'Sainik School' },
  { name: 'Sainik School, Kapurthala', state: 'Punjab', district: 'Kapurthala', category: 'Sainik School' },
  { name: 'Sainik School, Chittorgarh', state: 'Rajasthan', district: 'Chittorgarh', category: 'Sainik School' },
  { name: 'Sainik School, Jhunjhunu', state: 'Rajasthan', district: 'Jhunjhunu', category: 'Sainik School' },
  { name: 'Sainik School, Amaravathinagar', state: 'Tamil Nadu', district: 'Tiruppur', category: 'Sainik School' },
  { name: 'Sainik School, Mainpuri', state: 'Uttar Pradesh', district: 'Mainpuri', category: 'Sainik School' },
  { name: 'Sainik School, Jhansi', state: 'Uttar Pradesh', district: 'Jhansi', category: 'Sainik School' },
  { name: 'Sainik School, Amethi', state: 'Uttar Pradesh', district: 'Amethi', category: 'Sainik School' },
  { name: 'Sainik School, Ghorakhal', state: 'Uttarakhand', district: 'Nainital', category: 'Sainik School' },
  { name: 'Sainik School, Purulia', state: 'West Bengal', district: 'Purulia', category: 'Sainik School' },

  // Rashtriya Military Schools & RIMC
  { name: 'Rashtriya Military School, Chail', state: 'Himachal Pradesh', district: 'Solan', category: 'Military School' },
  { name: 'Rashtriya Military School, Ajmer', state: 'Rajasthan', district: 'Ajmer', category: 'Military School' },
  { name: 'Rashtriya Military School, Belagavi', state: 'Karnataka', district: 'Belagavi', category: 'Military School' },
  { name: 'Rashtriya Military School, Bengaluru', state: 'Karnataka', district: 'Bengaluru Urban', category: 'Military School' },
  { name: 'Rashtriya Military School, Dholpur', state: 'Rajasthan', district: 'Dholpur', category: 'Military School' },
  { name: 'Rashtriya Indian Military College (RIMC), Dehradun', state: 'Uttarakhand', district: 'Dehradun', category: 'Military School' },

  // Prominent Central Government Schools (KVs, JNVs, AECS)
  { name: 'Kendriya Vidyalaya IIT Bombay, Powai', state: 'Maharashtra', district: 'Mumbai Suburban', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya Vayu Sena Nagar, Nagpur', state: 'Maharashtra', district: 'Nagpur', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya Ajni, Nagpur', state: 'Maharashtra', district: 'Nagpur', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya No. 1, Pune', state: 'Maharashtra', district: 'Pune', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya Pattom', state: 'Kerala', district: 'Thiruvananthapuram', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya IIT Madras', state: 'Tamil Nadu', district: 'Chennai', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya IIT Delhi', state: 'Delhi', district: 'South West Delhi', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya Andrews Ganj', state: 'Delhi', district: 'South East Delhi', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya IIT Kanpur', state: 'Uttar Pradesh', district: 'Kanpur Nagar', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya IIT Kharagpur', state: 'West Bengal', district: 'Paschim Medinipur', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya IIT Guwahati', state: 'Assam', district: 'Kamrup', category: 'Central Govt' },
  { name: 'Kendriya Vidyalaya IIT Roorkee', state: 'Uttarakhand', district: 'Haridwar', category: 'Central Govt' },
  { name: 'Jawahar Navodaya Vidyalaya, Nagpur', state: 'Maharashtra', district: 'Nagpur', category: 'Central Govt' },
  { name: 'Jawahar Navodaya Vidyalaya, Pune', state: 'Maharashtra', district: 'Pune', category: 'Central Govt' },
  { name: 'Jawahar Navodaya Vidyalaya, Bengaluru Urban', state: 'Karnataka', district: 'Bengaluru Urban', category: 'Central Govt' },
  { name: 'Jawahar Navodaya Vidyalaya, Patna', state: 'Bihar', district: 'Patna', category: 'Central Govt' },
  { name: 'Jawahar Navodaya Vidyalaya, Valasapalle', state: 'Andhra Pradesh', district: 'Annamayya', category: 'Central Govt' },
  { name: 'Atomic Energy Central School, Anushaktinagar', state: 'Maharashtra', district: 'Mumbai Suburban', category: 'Central Govt' },
  { name: 'Atomic Energy Central School, Tarapur', state: 'Maharashtra', district: 'Palghar', category: 'Central Govt' },
  { name: 'Atomic Energy Central School, Kalpakkam', state: 'Tamil Nadu', district: 'Chengalpattu', category: 'Central Govt' },
  { name: 'Atomic Energy Central School, Mysuru', state: 'Karnataka', district: 'Mysuru', category: 'Central Govt' },

  // Flagship State Government Schools
  { name: 'Elphinstone High School, Mumbai', state: 'Maharashtra', district: 'Mumbai City', category: 'State Govt' },
  { name: 'Government Vidyaniketan, Nagpur', state: 'Maharashtra', district: 'Nagpur', category: 'State Govt' },
  { name: 'Government Vidyaniketan, Aurangabad', state: 'Maharashtra', district: 'Aurangabad', category: 'State Govt' },
  { name: 'Patwardhan High School, Nagpur', state: 'Maharashtra', district: 'Nagpur', category: 'State Govt' },
  { name: 'Rajkiya Pratibha Vikas Vidyalaya, Dwarka Sector 10', state: 'Delhi', district: 'South West Delhi', category: 'State Govt' },
  { name: 'Rajkiya Pratibha Vikas Vidyalaya, Gandhi Nagar', state: 'Delhi', district: 'East Delhi', category: 'State Govt' },
  { name: 'School of Specialised Excellence (SoSE), Delhi', state: 'Delhi', category: 'State Govt' },
  { name: 'Sarvodaya Vidyalaya, Delhi', state: 'Delhi', category: 'State Govt' },
  { name: 'Netarhat Residential School, Netarhat', state: 'Jharkhand', district: 'Latehar', category: 'State Govt' },
  { name: 'Indira Gandhi Residential Girls High School, Hazaribagh', state: 'Jharkhand', district: 'Hazaribagh', category: 'State Govt' },
  { name: 'Simultala Awasiya Vidyalaya, Jamui', state: 'Bihar', district: 'Jamui', category: 'State Govt' },
  { name: 'Hindu School, Kolkata', state: 'West Bengal', district: 'Kolkata', category: 'State Govt' },
  { name: 'Hare School, Kolkata', state: 'West Bengal', district: 'Kolkata', category: 'State Govt' },
  { name: 'Jodhpur Park Boys High School, Kolkata', state: 'West Bengal', district: 'Kolkata', category: 'State Govt' },
  { name: 'Government Model Higher Secondary School, Saidapet', state: 'Tamil Nadu', district: 'Chennai', category: 'State Govt' },
  { name: 'Government Higher Secondary School, Pattom', state: 'Kerala', district: 'Thiruvananthapuram', category: 'State Govt' },
  { name: 'Government Higher Secondary School, Nadakkavu', state: 'Kerala', district: 'Kozhikode', category: 'State Govt' },
  { name: 'Government Inter College (GIC), Prayagraj', state: 'Uttar Pradesh', district: 'Prayagraj', category: 'State Govt' },
  { name: 'Government Inter College (GIC), Lucknow', state: 'Uttar Pradesh', district: 'Lucknow', category: 'State Govt' },
  { name: "Maharaja's Senior Secondary School, Jaipur", state: 'Rajasthan', district: 'Jaipur', category: 'State Govt' },
  { name: 'Government Model Senior Secondary School, Chandigarh', state: 'Chandigarh', district: 'Chandigarh', category: 'State Govt' },
  { name: 'Cotton Collegiate Government Higher Secondary School, Guwahati', state: 'Assam', district: 'Kamrup Metropolitan', category: 'State Govt' },
];

export const stateGovtSchoolTemplates: Record<string, string[]> = {
  Maharashtra: [
    'Zilla Parishad High School',
    'Municipal Corporation High School',
    'Government Vidyaniketan',
    'Government Secondary & Higher Secondary School',
  ],
  Delhi: [
    'Sarvodaya Vidyalaya',
    'Government Sarvodaya Bal Vidyalaya',
    'Government Sarvodaya Kanya Vidyalaya',
    'Rajkiya Pratibha Vikas Vidyalaya',
    'School of Specialised Excellence (SoSE)',
  ],
  'Uttar Pradesh': ['Government Inter College (GIC)', 'Government Girls Inter College (GGIC)', 'Rajkiya High School'],
  Rajasthan: ['Mahatma Gandhi Government School', 'Government Senior Secondary School'],
  Haryana: ['Government Model Sanskriti Senior Secondary School', 'Government Senior Secondary School'],
  Punjab: ['Government Smart Senior Secondary School', 'School of Eminence'],
  'Madhya Pradesh': ['CM Rise School', 'Government Model Higher Secondary School'],
  Chhattisgarh: ['Swami Atmanand Government English Medium School', 'Government Higher Secondary School'],
  Odisha: ['Odisha Adarsha Vidyalaya', 'Government High School'],
  Telangana: ['Telangana Model School', 'Government High School'],
  'Andhra Pradesh': ['Andhra Pradesh Model School', 'Zilla Parishad High School'],
  'Tamil Nadu': ['Government Model Higher Secondary School', 'Government Higher Secondary School'],
  Karnataka: ['Morarji Desai Residential School', 'Government High School'],
  Kerala: ['Government Model Higher Secondary School', 'Government Higher Secondary School'],
  Gujarat: ['Government Secondary & Higher Secondary School', 'Model School'],
  Assam: ['Adarsha Vidyalaya', 'Government Higher Secondary School'],
  Uttarakhand: ['Rajiv Gandhi Navodaya Vidyalaya', 'Government Inter College'],
  'West Bengal': ['Government High School', 'Government Higher Secondary School'],
};

export const commonGovtSchoolTemplates: string[] = [
  'Kendriya Vidyalaya',
  'Jawahar Navodaya Vidyalaya',
  'PM SHRI Government High School',
  'Eklavya Model Residential School',
  'Kasturba Gandhi Balika Vidyalaya',
  'Government High School',
  'Government Higher Secondary School',
  'Government Girls High School',
];

