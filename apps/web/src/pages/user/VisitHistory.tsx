import { useMemo, useState } from 'react';
import { PageHero, MetricStrip, Panel, EmptyState } from '../../components/Studio';
import '../../styles/operations.css';

const VISITS = [
  {
    "date": "15/08/2023 to 18/08/2023",
    "school": "Bhavans GVM, Hinganghat",
    "district": "Wardha"
  },
  {
    "date": "19/08/2023 to 21/08/2023",
    "school": "Yashwant College, Wardha",
    "district": "Wardha"
  },
  {
    "date": "22 Aug 2023",
    "school": "Waigaon",
    "district": "Wardha"
  },
  {
    "date": "23 Aug 2023",
    "school": "School of Scholors, Sawangi Meghe Wardha",
    "district": "Wardha"
  },
  {
    "date": "24 Aug 2023",
    "school": "Deepchand Chaudhari Vidyalaya, Seloo",
    "district": "Wardha"
  },
  {
    "date": "25 Aug 2023",
    "school": "Model highschool, Rohna",
    "district": "Wardha"
  },
  {
    "date": "26/08/2023 to 27/08/2023",
    "school": "Modern school, Karanja",
    "district": "Wardha"
  },
  {
    "date": "28/08/2023 to 29/08/2023",
    "school": "Lokmanya Vidyalay & Jr College, Asthi",
    "district": "Wardha"
  },
  {
    "date": "31/08/2023 to 01/09/2023",
    "school": "Gandhi vidyalaya, Arvi",
    "district": "Wardha"
  },
  {
    "date": "02 Sep 2023",
    "school": "Nagar Parishd school, Deoli",
    "district": "Wardha"
  },
  {
    "date": "03/09/2023 and 04/09/2023",
    "school": "Shivshakti Madhyamik Vidyalay, Kalamb",
    "district": "Yavatmal"
  },
  {
    "date": "05 Sep 2023",
    "school": "Markandeya Public School, Baradgaon, Ralegaon, Yavatmal",
    "district": "Yavatmal"
  },
  {
    "date": "06-09-2023 and 07/09/2023",
    "school": "Shikshan Prasarak Mandal High School and Junior College, Wani",
    "district": "Yavatmal"
  },
  {
    "date": "08-09-2023 and 09/09/2023",
    "school": "ERA English Medium School,& Gurukul Englsh Medium School, Pandharkawda",
    "district": "Yavatmal"
  },
  {
    "date": "10 Sep 2023",
    "school": "S.P.M.Boys High School,Main Road, Old Bus Stand , Near SPM Girls School, Ghatanji",
    "district": "Yavatmal"
  },
  {
    "date": "11-09-2023 to 13-09-2023",
    "school": "Vidya Prasarak Mandal's Amolakchand Mahavidyalaya ,Yavatmal",
    "district": "Yavatmal"
  },
  {
    "date": "14-09-2023 and 15-09-2023",
    "school": "THE ENGLISH HIGHSCHOOL AND JUNIOR COLLEGE, NER",
    "district": "Yavatmal"
  },
  {
    "date": "16 Sep 2023",
    "school": "Shivaji High School, MH SH 210, Darwha,",
    "district": "Yavatmal"
  },
  {
    "date": "17 Sep 2023",
    "school": "Dinbai High School,Digras",
    "district": "Yavatmal"
  },
  {
    "date": "18 Sep 2023",
    "school": "S. M. D. Bharti High school, Gandhi nagar, Arni",
    "district": "Yavatmal"
  },
  {
    "date": "19-09-2023 and 20-09-2023",
    "school": "Shri shivaji highschool & Jr. College, Mahagaon",
    "district": "Yavatmal"
  },
  {
    "date": "21-09-2023 and 22-09-2023",
    "school": "Shri Gurudeo Goroba Vidyamandir & Mahatma Jotiba Phule Highschool, Umarkhed",
    "district": "Yavatmal"
  },
  {
    "date": "23 Sep 2023",
    "school": "Gunvatrao Deshmukh High School & JR College, Pusad",
    "district": "Yavatmal"
  },
  {
    "date": "1st Dec 2023",
    "school": "Lakshmichand high school,Shelu Bazar",
    "district": "Washim"
  },
  {
    "date": "2nd Dec 2023",
    "school": "Vidya Bharti College, Karanja",
    "district": "Washim"
  },
  {
    "date": "3rd Dec 2023",
    "school": "LSPM high school,Manora",
    "district": "Washim"
  },
  {
    "date": "4th Dec 2023",
    "school": "Shri Dhanorkar Adarsh Sec & Higher Secondary School, Dhanora Khurd",
    "district": "Washim"
  },
  {
    "date": "5th Dec 2023",
    "school": "Appaswami High School, Shendurjana adhao",
    "district": "Washim"
  },
  {
    "date": "6th Dec 2023",
    "school": "Jijamata School, Ansing",
    "district": "Washim"
  },
  {
    "date": "7th Dec 2023",
    "school": "Happy Faces The Concept School, Washim",
    "district": "Washim"
  },
  {
    "date": "8th Dec 2023",
    "school": "Vidarbha Public School, Malegaon Jahangir",
    "district": "Washim"
  },
  {
    "date": "9th Dec 2023",
    "school": "Shri Shivaji High School, Rithad",
    "district": "Washim"
  },
  {
    "date": "10th Dec 2023",
    "school": "Bharat Madhyamik Shala, Risod",
    "district": "Washim"
  },
  {
    "date": "11th Dec 2023",
    "school": "Vivekanand Vidya Mandir, Hiwara Ashram",
    "district": "Buldhana"
  },
  {
    "date": "12th Dec 2023",
    "school": "Deulgaonraja Highschool and Junior College",
    "district": "Buldhana"
  },
  {
    "date": "13th Dec 2023",
    "school": "Adarsh vidyalaya chikhli",
    "district": "Buldhana"
  },
  {
    "date": "14th Dec 2023",
    "school": "Sahakar Vidya Mandir",
    "district": "Buldhana"
  },
  {
    "date": "15th Dec 2023",
    "school": "Aided Highschool",
    "district": "Buldhana"
  },
  {
    "date": "16th Dec 2023",
    "school": "L.B.Chandak Vidyalaya & Junior College",
    "district": "Buldhana"
  },
  {
    "date": "17th Dec 2023",
    "school": "The New Era High  School And Junior College",
    "district": "Buldhana"
  },
  {
    "date": "18th Dec 2023",
    "school": "Shri.  A K National High School And Junior College, Khamgaon",
    "district": "Buldhana"
  },
  {
    "date": "20th Dec 2023",
    "school": "Smt M.P. Kothari Highschool And College",
    "district": "Buldhana"
  },
  {
    "date": "21st Dec 2023",
    "school": "Shri Sant Gajanan Maharaj College of Engineering",
    "district": "Buldhana"
  },
  {
    "date": "23rd Dec 2023",
    "school": "Bhartiya Dnyanpeeth, Behind Police Station , Mehkar",
    "district": "Buldhana"
  },
  {
    "date": "24rd Dec 2023",
    "school": "Shri Jageshwar Vidyalaya Wadegaon, Tq.Balapur District Akola",
    "district": "Akola"
  },
  {
    "date": "25th Dec 2023",
    "school": "Kothari Convent Akola",
    "district": "Akola"
  },
  {
    "date": "26th Dec 2023",
    "school": "New English High School and Junior College ,Akola",
    "district": "Akola"
  },
  {
    "date": "27th Dec 2023",
    "school": "Smt. Dhanabai vidyalaya,Balapur",
    "district": "Akola"
  },
  {
    "date": "28th Dec 2023",
    "school": "Swami Vivekanand Dnyanpith and Junior college Telhara",
    "district": "Akola"
  },
  {
    "date": "29th Dec 2023",
    "school": "Sahadevrao Bhopale Vidyalaya Hivarkhed , Ya.Telhara",
    "district": "Akola"
  },
  {
    "date": "30th Dec 2023",
    "school": "Shri Shivaji high school and junior college ,Akot",
    "district": "Akola"
  },
  {
    "date": "31st Dec 2023",
    "school": "Jawahar vidyalaya & Junior College Jamathi,Bk",
    "district": "Akola"
  },
  {
    "date": "1st Jan 2024",
    "school": "Murtijapur High School ,Murtijapur",
    "district": "Akola"
  },
  {
    "date": "2nd Jan 2024",
    "school": "Babasaheb Dhabekar High School and Junior College,Barshitakli",
    "district": "Akola"
  },
  {
    "date": "3rd Jan 2024",
    "school": "Savitribai Fule Vidyalaya Patur, Akola",
    "district": "Akola"
  },
  {
    "date": "4th Jan 2024",
    "school": "Parshuram Naik Vidyalaya Borgaon, Manju.",
    "district": "Akola"
  },
  {
    "date": "05th Jan 2024",
    "school": "Ekvira school of Brilliants Daryapur",
    "district": "Amravati"
  },
  {
    "date": "06th Jan 2024",
    "school": "Sitabai Sangai High school , anjangaon surji",
    "district": "Amravati"
  },
  {
    "date": "07th Jan 2024",
    "school": "IES Girls Highschool",
    "district": "Amravati"
  },
  {
    "date": "08th Jan 2024",
    "school": "Nagar parishad vidyalaya chandur bazar",
    "district": "Amravati"
  },
  {
    "date": "09th Jan 2024",
    "school": "MANIBAI GUJARATI HIGH SCHOOL AMBAPETH, AMRAVATI",
    "district": "Amravati"
  },
  {
    "date": "10th Jan 2024",
    "school": "Rajeshwar union High school, Badnera",
    "district": "Amravati"
  },
  {
    "date": "11th Jan 2024",
    "school": "Smt. Narsamma Arts, Commerce and Science College, Kiran Nagar, Amravati",
    "district": "Amravati"
  },
  {
    "date": "12th Jan 2024",
    "school": "Dr Panjabrao Deshmukh Memorial Science Centre, Amravati",
    "district": "Amravati"
  },
  {
    "date": "13th Jan 2024",
    "school": "Z.P.Highschool chandur Railway",
    "district": "Amravati"
  },
  {
    "date": "14th Jan 2024",
    "school": "Vidyaniketan CBSE School, Dhamangaon Railway",
    "district": "Amravati"
  },
  {
    "date": "15th Jan 2024",
    "school": "Krishnabai Dandale Vidyalay",
    "district": "Amravati"
  },
  {
    "date": "16th Jan 2024",
    "school": "A.R.Patil Public School Morshi",
    "district": "Amravati"
  },
  {
    "date": "17th Jan 2024",
    "school": "New English Higher Secondary School, Warud",
    "district": "Amravati"
  },
  {
    "date": "18th Jan 2024",
    "school": "Gandhi Vidyalaya ,Kondha",
    "district": "Bhandara"
  },
  {
    "date": "19th Jan 2024",
    "school": "Wainganga Vidyalaya  Kanistha",
    "district": "Bhandara"
  },
  {
    "date": "20th Jan 2024",
    "school": "Gangaram Kanistha M V, Lakhandur",
    "district": "Bhandara"
  },
  {
    "date": "21st Jan 2024",
    "school": "Jawahar Navodaya Vidyalaya , Panchgaon Dist. Bhandara",
    "district": "Bhandara"
  },
  {
    "date": "22nd Jan 2024",
    "school": "Fr Agnel School . Tudka, Tumsar",
    "district": "Bhandara"
  },
  {
    "date": "23rd Jan 2024",
    "school": "Krishnamurari Katakwar Highschool & jr college Sakoli.",
    "district": "Bhandara"
  },
  {
    "date": "24th Jan 2024",
    "school": "Martandrao Patil Kapgate Vidyalaya & Jr.college, Jambhali sadak",
    "district": "Bhandara"
  },
  {
    "date": "25th Jan 2024",
    "school": "Dnyaneshwar Vidyalaya & Jr College Salebhata",
    "district": "Bhandara"
  },
  {
    "date": "26th Jan 2024",
    "school": "Govind Vidyalaya and Junior Science College , Palandur , Lakhani",
    "district": "Bhandara"
  },
  {
    "date": "27th Jan 2024",
    "school": "Jaycee's Convent  Bhandara",
    "district": "Bhandara"
  },
  {
    "date": "28th Jan 2024",
    "school": "Sunny's Springdale School, Bhandara",
    "district": "Bhandara"
  },
  {
    "date": "29th Jan 2024",
    "school": "Anurag Pharmacy College, Warthi, Bhandara",
    "district": "Bhandara"
  },
  {
    "date": "30th Jan 2024",
    "school": "St.peters School,Bela Bhandara",
    "district": "Bhandara"
  },
  {
    "date": "31st Jan 2024",
    "school": "Shahid Mishra Highschool and Junior College, Tirora",
    "district": "Gondia"
  },
  {
    "date": "1st Feb 2024 -2nd Feb 2024",
    "school": "Manohrabhai Patel Military School , MIET Campus, Kudwa, Gondia",
    "district": "Gondia"
  },
  {
    "date": "3rd Feb 2024",
    "school": "G.E.S. High School and Junior College, Dasgaon, Gondia",
    "district": "Gondia"
  },
  {
    "date": "4th Feb 2024",
    "school": "Government Polytechnic, fulchur, Gondia",
    "district": "Gondia"
  },
  {
    "date": "5th Feb 2024",
    "school": "Ramkrishna Vidyalay Kurhadi High School, Goregaon, Gondia",
    "district": "Gondia"
  },
  {
    "date": "6th Feb 2024",
    "school": "Shree Swami Vivekanand Public School, Amgaon",
    "district": "Gondia"
  },
  {
    "date": "7th Feb 2024",
    "school": "Government Secondary and Higher Secondary Ashram School Bijepar,Salekasa",
    "district": "Gondia"
  },
  {
    "date": "8th Feb 2024",
    "school": "Chhatrapati Shivaji High School , Arts& Junior College , Deori",
    "district": "Gondia"
  },
  {
    "date": "9th Feb 2024",
    "school": "Saraswati Vidyalaya and Arts and Science Jr.College Arjuni Mor",
    "district": "Gondia"
  },
  {
    "date": "10th Feb 2024",
    "school": "Damaji patil Lanje Secondary Ashram School Sadak/arjuni",
    "district": "Gondia"
  },
  {
    "date": "11th feb 2024",
    "school": "Government Secondary and Higher Secondary Girl's Ashram School Borgaon Bajar , Deori",
    "district": "Gondia"
  },
  {
    "date": "12th Feb 2024",
    "school": "Vidyabharati Jr Science College, Kurkheda, Gadchiroli",
    "district": "Gadchiroli"
  },
  {
    "date": "13th Feb 2024",
    "school": "Visora SRPF Camp Kurkheda Road, Wadsa, Gadchiroli",
    "district": "Gadchiroli"
  },
  {
    "date": "14th Feb 2024",
    "school": "Adarsh School, Wadsa, Gadchiroli",
    "district": "Gadchiroli"
  },
  {
    "date": "15th Feb 2024",
    "school": "Mahatma Gandhi School, Armori ,Gadchiroli",
    "district": "Gadchiroli"
  },
  {
    "date": "16th Feb 2024",
    "school": "Science and Technology Resource Centre, Gondwana University, Gadchiroli (STRC-GUG)",
    "district": "Gadchiroli"
  },
  {
    "date": "17th Feb 2024",
    "school": "Z.P. High School, Dhanora,Gadchiroli",
    "district": "Gadchiroli"
  },
  {
    "date": "18th Feb 2024",
    "school": "Government English Medium Ashram School, Gadchiroli",
    "district": "Gadchiroli"
  },
  {
    "date": "19th Feb 2024",
    "school": "Dhanora Aided Primary and Secondary Ashram School, Gadchiroli",
    "district": "Gadchiroli"
  },
  {
    "date": "20th Feb 2024",
    "school": "Ballarpur Public School, Mul",
    "district": "Chandrapur"
  },
  {
    "date": "21st Feb 2024",
    "school": "Shree Maharishi Vidya Mandir , Mauja Datala Chandrapur",
    "district": "Chandrapur"
  },
  {
    "date": "22nd Feb 2024",
    "school": "Rajiv. Gandhi College of Engineering,Research and Technology,Chandrapur",
    "district": "Chandrapur"
  },
  {
    "date": "23rd Feb 2024",
    "school": "Ballarpur Institute of Technology, Bamni,Ballarpur",
    "district": "Chandrapur"
  },
  {
    "date": "24th Feb 2024",
    "school": "Shree Shivaji Arts, Commerce & Science college, Rajura",
    "district": "Chandrapur"
  },
  {
    "date": "25th Feb 2024",
    "school": "Ambuja Vidya Niketan , Upparwahi,Korpana",
    "district": "Chandrapur"
  },
  {
    "date": "26th Feb 2024",
    "school": "YESHWANTRAO SHINDE VIDYALAYA, CHICHORDI, BHADRAWATI",
    "district": "Chandrapur"
  },
  {
    "date": "27th Feb 2024",
    "school": "Maharogi Sewa Samiti,Anand Niketan college,Anandwan, Warora",
    "district": "Chandrapur"
  },
  {
    "date": "28th Feb 2024",
    "school": "GramGeeta Mahavidyalaya , Chimur",
    "district": "Chandrapur"
  },
  {
    "date": "29th Feb 2024",
    "school": "Twinkle English medium School, Nagbheed",
    "district": "Chandrapur"
  },
  {
    "date": "01st March 2024",
    "school": "Christanand school and Jr. College Brahmapuri",
    "district": "Chandrapur"
  },
  {
    "date": "02nd March 2024",
    "school": "Devyanee International School Sindewahi Dist chandrapur",
    "district": "Chandrapur"
  },
  {
    "date": "03rd March 2024",
    "school": "Bhivapur Mahavidyalaya, Bhiwapur",
    "district": "Nagpur"
  },
  {
    "date": "04th March 2024",
    "school": "Nutan Adarsh Arts Commerce and Smt.M.H. Wegad science college Umred",
    "district": "Nagpur"
  },
  {
    "date": "05th March 2024",
    "school": "Sanskar Dnyanpeeth, Samurdrapur,Wardha",
    "district": "Nagpur"
  },
  {
    "date": "06th March 2024",
    "school": "St. John High school and Junior College of Science, Pulgaon",
    "district": "Nagpur"
  },
  {
    "date": "07th March 2024",
    "school": "Dream school & junior college, Butibori",
    "district": "Nagpur"
  },
  {
    "date": "08th March 2024",
    "school": "New English High School and Junior College, Congress  nagar,Nagpur",
    "district": "Nagpur"
  },
  {
    "date": "09th March 2024",
    "school": "Lakhotiya Bhutada High Schoo and Junior college, Kondhali",
    "district": "Nagpur"
  },
  {
    "date": "10th March 2024",
    "school": "Banarasidas Ruiya Highschool & Jr. College, Katol.",
    "district": "Nagpur"
  },
  {
    "date": "11th March 2024",
    "school": "Nagar Parishad High School & junior college, Kalmeshwar.",
    "district": "Nagpur"
  },
  {
    "date": "12th March 2024",
    "school": "Saraswat Central Public School, Saoner",
    "district": "Nagpur"
  },
  {
    "date": "13th March 2024",
    "school": "Rashtriya Adarsh Vidyalaya  &Jr.College of Arts, Navegaon Khairi",
    "district": "Nagpur"
  },
  {
    "date": "",
    "school": "Harihar Vidyalaya, Parseoni",
    "district": "Nagpur"
  },
  {
    "date": "14th March 2024",
    "school": "Swami Vivekanand Vidyalaya, Deolapar",
    "district": "Nagpur"
  },
  {
    "date": "15th March 2024",
    "school": "Tai Golwalkar Mahavidyalya, Ramtek",
    "district": "Nagpur"
  },
  {
    "date": "16th March 2024",
    "school": "G H Raisoni Public School, Sukali, Hingna, Nagpur",
    "district": "Nagpur"
  },
  {
    "date": "17th March 2024",
    "school": "Vidya Mandir High school & Junior College,Koradi",
    "district": "Nagpur"
  },
  {
    "date": "18th March 2024",
    "school": "Bhavans NTPC Vidya Mandir , Mouda",
    "district": "Nagpur"
  },
  {
    "date": "19th March 2024",
    "school": "Anjuman College of Engineering and Technology, Nagpur",
    "district": "Nagpur"
  }
] as const;

export default function VisitHistory(){
 const [q,setQ]=useState(''); const [district,setDistrict]=useState('ALL');
 const districts=useMemo(()=>['ALL',...Array.from(new Set(VISITS.map(v=>v.district)))],[ ]);
 const filtered=useMemo(()=>VISITS.filter(v=>(district==='ALL'||v.district===district)&&(!q||v.school.toLowerCase().includes(q.toLowerCase())||v.district.toLowerCase().includes(q.toLowerCase())||v.date.toLowerCase().includes(q.toLowerCase()))),[q,district]);
  return <div className="ops-page"><PageHero eyebrow="FIELD NOTES · VISIT ARCHIVE" title="A journey through our schools." description="Explore the supplied 2023–2024 field-visit list. Original school names, dates, and districts are preserved in this historical archive." accent="rose" />
  <MetricStrip items={[{label:'Archive entries',value:VISITS.length,detail:'From the supplied field-visit list'},{label:'Districts represented',value:districts.length-1},{label:'Matching records',value:filtered.length,detail:'Based on your current filters'}]} />
  <Panel title="Explore the field record" subtitle="This historical list is separate from your current event registrations."><div className="ops-toolbar"><label>Search the archive<input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="School, district or original date…"/></label><label>District<select value={district} onChange={e=>setDistrict(e.target.value)}>{districts.map(d=><option key={d} value={d}>{d==='ALL'?'All districts':d}</option>)}</select></label><button onClick={()=>{setQ('');setDistrict('ALL');}}>Reset filters</button></div></Panel>
  <div className="ops-archive" aria-live="polite">{filtered.map((v,i)=><article className="ops-archive-row" key={`${v.school}-${i}`}><div className="ops-archive-date"><span className="ops-kicker">RECORDED DATE</span><strong>{v.date||'Date not recorded'}</strong></div><div><span className="ops-badge">{v.district}</span><h3>{v.school}</h3></div><span className="ops-muted">Field record ↗</span></article>)}</div>
  {!filtered.length&&<EmptyState title="No visits match these filters" description="Try a different school name, date, or district." action={<button onClick={()=>{setQ('');setDistrict('ALL');}}>Clear filters</button>} />}
  </div> }
