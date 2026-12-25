import '../src/lib/environment.js';
import { Prisma, PrismaClient, Role, EventStatus } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEMO_SEED !== 'true') throw new Error('The standard seed is development-only. Set ALLOW_DEMO_SEED=true against a disposable database.');
  for (const model of Prisma.dmmf.datamodel.models) {
    const delegate = model.name[0].toLowerCase() + model.name.slice(1);
    if (await (prisma as any)[delegate].count() > 0) throw new Error('Refusing to seed a non-empty database.');
  }
  const bcrypt = await import('bcryptjs');
  const adminPassword = await bcrypt.hash(process.env.DEMO_ADMIN_PASSWORD || 'ChangeMe-Admin-Only-2026!', 12);
  const userPassword = await bcrypt.hash(process.env.DEMO_USER_PASSWORD || 'ChangeMe-User-Only-2026!', 12);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      email: 'admin@scienceonwheel.local',
      passwordHash: adminPassword,
      role: Role.ADMIN,
      name: 'Science on Wheel Administrator'
    }
  });

  const user = await prisma.user.upsert({
    where: { username: 'user' },
    update: {},
    create: {
      username: 'user',
      email: 'user@scienceonwheel.local',
      passwordHash: userPassword,
      role: Role.USER,
      name: 'Demo Science User',
      schoolName: 'Ramdeobaba High School',
      district: 'Nagpur',
      state: 'Maharashtra',
      udiseCode: '27012345678',
      schoolType: 'Government',
      board: 'State Board',
      medium: 'Marathi'
    }
  });

  // Official Vigyan Bharati Experiments List (49 Experiments across 5 Subjects)
  const experimentsData = [
    // --- CHEMISTRY ---
    {
      id: 'chem-1',
      subject: 'Chemistry',
      classRange: 'Class V to VII',
      name: 'Flame Test for Identification of Alkali Metals',
      topic: 'Alkali Metals & Emission Spectroscopy',
      description: 'Burn salts of sodium, potassium, and lithium on a platinum wire loop to observe distinct characteristic flame emission colors.',
      objective: 'Identify alkali metals based on quantum electron excitation and characteristic flame spectrum emission.',
      procedure: 'Dip platinum/nichrome wire loop in concentrated HCl, touch alkali salt sample, introduce into non-luminous Bunsen flame.',
      materials: 'Nichrome wire loop, NaCl, KCl, LiCl salts, dilute/conc. HCl, Bunsen burner, cobalt blue glass.',
      learningInfo: 'Thermally excited valence electrons release discrete photons corresponding to specific characteristic wavelengths when returning to ground state.',
      safety: 'Wear protective safety goggles; handle HCl acid and open gas flames with supervisor guidance.'
    },
    {
      id: 'chem-2',
      subject: 'Chemistry',
      classRange: 'Class V to VII',
      name: 'Potato/Lemon Battery (Electrochemical Cell)',
      topic: 'Electrochemistry & Voltaic Cells',
      description: 'Construct a simple galvanic cell using zinc and copper electrodes inserted into lemons or potatoes to light an LED or power a digital clock.',
      objective: 'Demonstrate oxidation-reduction chemical reactions converting chemical energy into electrical current.',
      procedure: 'Insert a copper strip (cathode) and zinc nail (anode) into fresh lemon fruit, connect copper wire leads to LED light terminals.',
      materials: 'Fresh lemons/potatoes, copper strips, galvanized zinc nails, insulated connecting leads, low-current LED, digital multimeter.',
      learningInfo: 'Zinc oxidizes releasing electrons (anode), which travel through external circuit wire to copper electrode where hydrogen ions reduce.',
      safety: 'Wash hands thoroughly after handling metal electrodes and electrolyte fruit juice.'
    },
    {
      id: 'chem-3',
      subject: 'Chemistry',
      classRange: 'Class V to VII',
      name: 'Detection of Food Adulteration using Iodine Test',
      topic: 'Food Chemistry & Starch Testing',
      description: 'Test various commercial food samples (milk, butter, cottage cheese, spices) for adulteration with starch using Lugol iodine reagent.',
      objective: 'Identify food adulterants and test for starch presence via iodine-amylose complex formation.',
      procedure: 'Add 2-3 drops of iodine solution to food sample extract. Appearance of blue-black color indicates starch presence.',
      materials: 'Lugol iodine reagent, test tubes, dropper, milk, starch powder, spices, butter, distilled water.',
      learningInfo: 'Iodine slips inside helical amylose coil structures in starch, forming a dark blue-black charge-transfer complex.',
      safety: 'Iodine solution stains skin and clothing; do not ingest test reagents.'
    },
    {
      id: 'chem-4',
      subject: 'Chemistry',
      classRange: 'Class V to VII',
      name: 'Preparation of Natural pH Paper using Hibiscus and Turmeric',
      topic: 'Acids, Bases & Natural Indicators',
      description: 'Extract natural pigment indicators from turmeric rhizomes and hibiscus petals to create pH test strips for testing household acids and bases.',
      objective: 'Create homemade bio-indicators and classify solutions as acidic, neutral, or basic.',
      procedure: 'Soak filter paper strips in turmeric/hibiscus alcoholic extracts, dry, and dip into vinegar, baking soda, lime juice, and soap solution.',
      materials: 'Turmeric powder, fresh red hibiscus petals, filter paper strips, ethanol/water, vinegar, soap, lemon juice, baking soda.',
      learningInfo: 'Curcumin in turmeric turns deep reddish-brown in alkali (pH > 8.5), while anthocyanin in hibiscus turns red in acid and green/blue in base.',
      safety: 'Ethanol is flammable; keep away from direct open flames during extraction.'
    },
    {
      id: 'chem-5',
      subject: 'Chemistry',
      classRange: 'Class V to VII',
      name: 'Determination of Heat Change during Preparation of a Solution',
      topic: 'Thermodynamics (Exothermic & Endothermic Heat)',
      description: 'Measure enthalpy temperature changes when dissolving ammonium chloride (endothermic) and sodium hydroxide/calcium chloride (exothermic) in water.',
      objective: 'Differentiate between endothermic heat absorption and exothermic heat liberation during solute dissolution.',
      procedure: 'Measure initial water temperature in calorimeter, add measured mass of salt, stir gently, and record final peak/trough temperature.',
      materials: 'Styrofoam cup calorimeter, digital thermometer, water, Ammonium Chloride (NH4Cl), Calcium Chloride (CaCl2), balance.',
      learningInfo: 'Lattice energy breakdown absorbs heat (endothermic), while hydration energy release liberates heat to surrounding solvent (exothermic).',
      safety: 'Handle Calcium Chloride and Ammonium Chloride with spatulas; avoid dust inhalation.'
    },
    {
      id: 'chem-6',
      subject: 'Chemistry',
      classRange: 'Class VIII to XI',
      name: 'Displacement of Metal and Study of Reactivity (Zn–Cu System)',
      topic: 'Metal Reactivity Series & Single Displacement',
      description: 'Immerse clean zinc metal strip into blue copper sulfate solution to observe reddish-copper metal deposition and solution decolorization.',
      objective: 'Verify single displacement redox reactions based on relative positions in the electrochemical activity series.',
      procedure: 'Place zinc foil into aqueous CuSO4 solution. Observe color change from blue to colorless and formation of brown copper precipitate.',
      materials: 'Copper Sulfate (CuSO4.5H2O), Zinc strip, iron nails, beaker, measuring cylinder, digital balance.',
      learningInfo: 'Zn + CuSO4 → ZnSO4 + Cu. Zinc is more electropositive than copper and loses electrons to displace Cu2+ ions from solution.',
      safety: 'Copper sulfate is toxic to aquatic organisms; dispose of chemical waste in dedicated collection vessel.'
    },
    {
      id: 'chem-7',
      subject: 'Chemistry',
      classRange: 'Class VIII to XI',
      name: 'Rainbow in a Jar (Density Column Experiment)',
      topic: 'Fluid Density & Immiscible Liquid Layers',
      description: 'Layer liquids of differing densities (honey, dish soap, water, vegetable oil, rubbing alcohol) with color dyes to build a multi-layered liquid column.',
      objective: 'Demonstrate mass density variations (g/cm³) and liquid buoyancy principles.',
      procedure: 'Carefully pour liquids down glass container wall in order of decreasing mass density.',
      materials: 'Honey, corn syrup, liquid dish soap, colored water, vegetable oil, isopropyl alcohol, tall glass cylinder.',
      learningInfo: 'Denser liquids settle at bottom while less dense liquids float on top without mixing due to surface tension and molecular polarity differences.',
      safety: 'Wipe any spilled oil or soap immediately to prevent slipping hazards.'
    },
    {
      id: 'chem-8',
      subject: 'Chemistry',
      classRange: 'Class VIII to XI',
      name: 'Electroplating of Metal (Copper Plating on Zinc)',
      topic: 'Electroplating & Electrolysis',
      description: 'Deposit a shiny protective copper metal layer onto a zinc or iron key by passing direct electric current through an acidulated copper sulfate electrolytic bath.',
      objective: 'Understand electrolytic deposition of metals for corrosion protection and decorative electroplating.',
      procedure: 'Connect copper strip to positive battery terminal (anode) and zinc metal target to negative terminal (cathode) immersed in CuSO4 solution.',
      materials: '6V DC battery, copper plate, zinc strip/iron key, Copper Sulfate solution, dilute H2SO4 acid, connecting wires.',
      learningInfo: 'Cu2+ cations migrate to cathode gaining electrons to deposit metallic Cu: Cu2+ + 2e- → Cu(s). Anode oxidizes maintaining Cu2+ concentration.',
      safety: 'Contains dilute acid electrolyte; wear rubber gloves and safety goggles.'
    },
    {
      id: 'chem-9',
      subject: 'Chemistry',
      classRange: 'Class VIII to XI',
      name: 'Preparation of Invisible Ink using Lemon Juice',
      topic: 'Thermal Oxidation & Organic Acids',
      description: 'Write secret messages on paper using lemon juice juice extract and reveal hidden brown lettering by heating gently over a light bulb or flame.',
      objective: 'Demonstrate thermal decomposition and oxidation of organic carbon compounds in weak fruit acids.',
      procedure: 'Dip cotton swab in lemon juice, write message on white paper, let dry completely, then heat paper gently over safe heat source.',
      materials: 'Fresh lemon juice, cotton swabs, white paper sheets, electric heating lamp / safe candle heat source.',
      learningInfo: 'Citric acid and sugars in lemon juice decompose and oxidize at lower temperatures than cellulose paper, turning brown carbonaceous compounds.',
      safety: 'Do not hold paper too close to open flames to avoid ignition.'
    },
    {
      id: 'chem-10',
      subject: 'Chemistry',
      classRange: 'Class VIII to XI',
      name: 'Inflation of Balloon using Acid–Base Reaction',
      topic: 'Gas Generation & Effervescence',
      description: 'React household vinegar (acetic acid) with baking soda (sodium bicarbonate) in a flask to produce carbon dioxide gas that inflates a rubber balloon.',
      objective: 'Demonstrate gas volume expansion and stoichiometric acid-carbonate effervescence.',
      procedure: 'Fill flask with vinegar, place baking soda inside balloon, stretch balloon neck over flask opening, tilt balloon to dump powder into acid.',
      materials: 'Conical flask, rubber balloons, Baking Soda (NaHCO3), Vinegar (CH3COOH), funnel.',
      learningInfo: 'CH3COOH + NaHCO3 → CH3COONa + H2O + CO2(g). Evolved CO2 gas expands rapidly filling the balloon volume.',
      safety: 'Ensure balloon is securely attached to prevent premature neck detachment.'
    },

    // --- ZOOLOGY ---
    {
      id: 'zoo-1',
      subject: 'Zoology',
      classRange: 'Class V to VII',
      name: 'Structure and Function of Animal Tissues',
      topic: 'Histology & Animal Tissue Systems',
      description: 'Observe prepared histological slides of epithelial, connective, muscular, and nervous animal tissues under light microscope.',
      objective: 'Identify structural differences between squamous, cuboidal, striated muscle, and neuron cells.',
      procedure: 'Place permanent tissue slide on microscope stage, focus under low power (10x), then switch to high power (40x) to draw cellular features.',
      materials: 'Compound microscope, prepared slides of squamous epithelium, skeletal muscle, hyaline cartilage, motor neuron.',
      learningInfo: 'Differentiates specialized animal cells: neurons transmit impulses, muscle fibers contract, epithelium provides barrier protection.',
      safety: 'Handle glass tissue slides by edges to prevent scratching optics.'
    },
    {
      id: 'zoo-2',
      subject: 'Zoology',
      classRange: 'Class V to VII',
      name: 'To detect Presence of Sugar in Soil sample',
      topic: 'Soil Microbiology & Carbohydrate Analysis',
      description: 'Extract soluble carbohydrates from organic rich soil samples and test for reducing sugars using Benedict reagent.',
      objective: 'Detect organic sugar metabolites present in fertile humus-rich soil extracts.',
      procedure: 'Mix soil with distilled water, filter supernatant extract, add Benedict solution, boil in water bath for 5 minutes, observe brick-red precipitate.',
      materials: 'Soil samples (garden soil vs sterile sand), Benedict reagent, test tubes, spirit lamp, water bath, filter paper.',
      learningInfo: 'Presence of reducing sugars indicates active decomposition of organic plant debris by soil fauna and micro-decomposers.',
      safety: 'Use test tube holder while heating liquids over spirit lamp.'
    },
    {
      id: 'zoo-3',
      subject: 'Zoology',
      classRange: 'Class V to VII',
      name: 'Microscopic Study of Fish Scales',
      topic: 'Aquatic Morphology & Integumentary System',
      description: 'Mount cycloid and ctenoid fish scales on glass slides to examine growth rings (annuli) and epidermal structures.',
      objective: 'Distinguish between cycloid and ctenoid scale types and estimate age using concentric growth lines.',
      procedure: 'Clean fish scale with mild detergent, mount in water on glass slide, place coverslip, observe under 100x magnification.',
      materials: 'Fish scales (from Rohu/Catla), glass slide, cover slip, glycerine, dissecting needle, compound microscope.',
      learningInfo: 'Fish scales are dermal origin bone plates. Concentric circuli lines reveal growth periods and seasonal environmental changes.',
      safety: 'Wash hands thoroughly after handling biological fish specimens.'
    },
    {
      id: 'zoo-4',
      subject: 'Zoology',
      classRange: 'Class V to VII',
      name: 'Study of Wings of Insect',
      topic: 'Entomology & Insect Aerodynamics',
      description: 'Examine wing venation patterns, membranous structures, and halteres of houseflies, dragonflies, and butterflies.',
      objective: 'Understand insect wing anatomy, chitinous veins, and flight adaptation mechanisms.',
      procedure: 'Mount preserved insect wing specimen under stereo dissecting microscope. Trace major longitudinal and cross veins.',
      materials: 'Preserved insect wings (butterfly, dragonfly, honeybee), dissecting microscope, hand lens, slide.',
      learningInfo: 'Insect wing venation provides structural rigidity and aerodynamic lift while reducing wing mass.',
      safety: 'Use forceps to handle delicate insect wing specimens.'
    },
    {
      id: 'zoo-5',
      subject: 'Zoology',
      classRange: 'Class V to VII',
      name: 'To Study the Inheritance of Gene with Monohybrid Cross',
      topic: 'Genetics & Mendelian Inheritance',
      description: 'Simulate genetic inheritance of dominant and recessive allele traits using colored beads or Punnett square models.',
      objective: 'Demonstrate Mendel Law of Segregation and calculate 3:1 phenotypic and 1:2:1 genotypic ratios.',
      procedure: 'Randomly draw allele beads from parental jars to represent gamete fertilization across F1 and F2 generations.',
      materials: 'Red and white beads/counters, velvet gamete bags, Punnett square chart grid.',
      learningInfo: 'Illustrates how diploid organisms inherit one allele from each parent, producing predictable phenotypic offspring frequencies.',
      safety: 'N/A'
    },
    {
      id: 'zoo-6',
      subject: 'Zoology',
      classRange: 'Class VIII to XI',
      name: 'Demonstration of Bioaccumulation and Bio-magnification in a Food Chain',
      topic: 'Ecotoxicology & Trophic Biomagnification',
      description: 'Use mathematical bead trophic chain models to show how non-biodegradable toxins (DDT/heavy metals) concentrate in top predators.',
      objective: 'Understand toxic biomagnification across aquatic food webs from phytoplankton to fish and eagles.',
      procedure: 'Simulate producer to apex predator feeding levels, calculating exponential toxin concentration increase per unit biomass.',
      materials: 'Trophic level food web chart, colored toxin simulation chips, biomass calculation worksheets.',
      learningInfo: 'Fat-soluble persistent organic pollutants resist metabolic breakdown and accumulate progressively at higher trophic levels.',
      safety: 'N/A'
    },
    {
      id: 'zoo-7',
      subject: 'Zoology',
      classRange: 'Class VIII to XI',
      name: 'Analysis of Microorganisms in Pond Water',
      topic: 'Microbiology & Freshwater Protists',
      description: 'Prepare hanging drop slides from pond water samples to observe live motile protozoa (Amoeba, Paramecium, Euglena, Vorticella).',
      objective: 'Identify free-living freshwater microscopic organisms and observe cilia/flagella movement.',
      procedure: 'Place drop of pond water on cover slip, invert over cavity slide, observe under 400x optical microscope.',
      materials: 'Pond water sample, cavity glass slides, coverslips, cotton fibers (to slow movement), compound microscope.',
      learningInfo: 'Demonstrates micro-ecosystems and diverse protozoan locomotion methods (pseudopodia, cilia, flagella).',
      safety: 'Pond water may contain pathogens; wear gloves and disinfect slides after use.'
    },
    {
      id: 'zoo-8',
      subject: 'Zoology',
      classRange: 'Class VIII to XI',
      name: 'To Study the effect of Salivary amylase on Starch',
      topic: 'Enzymatic Digestion & Enzyme Kinetics',
      description: 'Investigate human salivary amylase breakdown of starch into maltose sugar at body temperature (37°C) using iodine indicator.',
      objective: 'Demonstrate enzymatic hydrolysis of complex carbohydrates by digestive enzymes.',
      procedure: 'Mix starch solution with diluted saliva in test tubes at 37°C. Test aliquots every 2 minutes with iodine until blue color disappears.',
      materials: 'Starch solution, human saliva sample / amylase powder, iodine solution, water bath (37°C), spot plate, timer.',
      learningInfo: 'Salivary amylase cleaves alpha-1,4-glycosidic bonds in starch, converting complex polysaccharide into reducing sugars.',
      safety: 'Maintain hygienic protocols; dispose of saliva testing materials safely.'
    },
    {
      id: 'zoo-9',
      subject: 'Zoology',
      classRange: 'Class VIII to XI',
      name: 'Extraction of Raw DNA from Banana/Lemon',
      topic: 'Molecular Biology & Genomic DNA Isolation',
      description: 'Isolate genomic DNA strands from crushed banana or lemon tissue using dish detergent, salt, and cold ethanol precipitation.',
      objective: 'Extract visible spoolable DNA fibers from plant/fruit cell nuclei.',
      procedure: 'Mash banana with salt and liquid detergent solution, filter pulp, carefully layer ice-cold ethanol on top to spool white DNA threads.',
      materials: 'Fresh ripe banana, dishwashing liquid, NaCl salt, chilled 95% ethanol, coffee filter, glass stirring rod, test tube.',
      learningInfo: 'Detergent dissolves lipid cell membranes, salt neutralizes DNA phosphate backbone charges, and cold ethanol precipitates insoluble DNA.',
      safety: 'Keep ethanol away from heat sources; avoid spilling alcohol.'
    },
    {
      id: 'zoo-10',
      subject: 'Zoology',
      classRange: 'Class VIII to XI',
      name: 'To detect the Blood group with the ABO Blood group system in the given sample',
      topic: 'Serology & Antigen-Antibody Agglutination',
      description: 'Perform synthetic blood typing tests using Anti-A, Anti-B, and Anti-D (Rh) monoclonal sera to determine blood groups (A, B, AB, O).',
      objective: 'Understand ABO/Rh blood grouping antigens and agglutination reactions.',
      procedure: 'Mix synthetic blood sample drops with Anti-A, Anti-B, Anti-D reagents on white ceramic tile; observe clumping agglutination.',
      materials: 'Simulated lab blood typing kit (Anti-A, Anti-B, Anti-D sera), ceramic testing tile, mixing sticks.',
      learningInfo: 'Agglutination occurs when specific red blood cell surface antigens (A or B) bind corresponding monoclonal antibodies.',
      safety: 'Always use safe synthetic simulated blood kits for educational classroom demonstrations.'
    },

    // --- BOTANY ---
    {
      id: 'bot-1',
      subject: 'Botany',
      classRange: 'Class V to VII',
      name: 'To Study the different Types of Microscope',
      topic: 'Microscopy & Optical Magnification',
      description: 'Compare optical construction, magnification powers, and illumination pathways of simple hand lens, compound dissecting, and binocular microscopes.',
      objective: 'Understand lens optics, resolving power, and correct operation of botanical research microscopes.',
      procedure: 'Examine specimen under simple lens (5x), dissecting microscope (20x), and compound optical microscope (400x).',
      materials: 'Hand magnifying glass, dissecting microscope, compound microscope, stage micrometer slide, leaf grid.',
      learningInfo: 'Total magnification = Eyepiece lens power × Objective lens power. Resolving power distinguishes adjacent fine details.',
      safety: 'Clean glass lenses with lens paper only; avoid touching optical glass with fingers.'
    },
    {
      id: 'bot-2',
      subject: 'Botany',
      classRange: 'Class V to VII',
      name: 'To observe the parts of any five flowers.',
      topic: 'Floral Morphology & Angiosperm Anatomy',
      description: 'Dissect Hibiscus, Mustard, Rose, Datura, and Lily flowers to identify calyx (sepals), corolla (petals), androecium (stamens), and gynoecium (carpel).',
      objective: 'Identify complete vs incomplete floral whorls and plant reproductive structures.',
      procedure: 'Carefully strip floral whorls from outside inwards, mount stamen and pistil on card, and label anther, filament, stigma, style, and ovary.',
      materials: 'Fresh flowers (Hibiscus, Rose, Mustard, Lily, Datura), dissecting needle, razor blade, mounting card, hand lens.',
      learningInfo: 'Flowers represent modified shoot reproductive structures. Sepals protect bud, petals attract pollinators, stamens produce pollen, carpel holds ovules.',
      safety: 'Take care when using sharp single-edge razor blades during longitudinal flower sectioning.'
    },
    {
      id: 'bot-3',
      subject: 'Botany',
      classRange: 'Class V to VII',
      name: 'To observe and identify the different parts of a seed such as seed coat, cotyledon and embryo',
      topic: 'Seed Embryology & Monocot/Dicot Structure',
      description: 'Soak Bengal gram (dicot) and Maize (monocot) seeds to dissect and examine testa, tegmen, cotyledons, plumule, and radicle.',
      objective: 'Differentiate structural embryo components between monocotyledonous and dicotyledonous seeds.',
      procedure: 'Split soaked bean seed along raphe line. Identify two fleshy cotyledons nourishing the central embryo axis (plumule and radicle).',
      materials: 'Soaked seeds (Gram/Bean and Corn/Maize), dissecting needle, forceps, iodine stain, magnifying lens.',
      learningInfo: 'Cotyledons store food reserves for emerging embryonic shoots (plumule) and roots (radicle) prior to active photosynthesis.',
      safety: 'N/A'
    },
    {
      id: 'bot-4',
      subject: 'Botany',
      classRange: 'Class V to VII',
      name: 'To prove that only green plants carry out photosynthesis',
      topic: 'Photosynthesis & Chlorophyll Requirement',
      description: 'Perform starch iodine testing on variegated Coleus leaves to verify that starch synthesis occurs exclusively in green chlorophyll-containing regions.',
      objective: 'Demonstrate that chlorophyll is an indispensable catalyst for photosynthetic carbohydrate production.',
      procedure: 'De-starch plant in dark, expose variegated leaf to sunlight, boil in alcohol to decolorize, stain with iodine solution.',
      materials: 'Variegated Coleus/Geranium plant, ethanol, boiling water bath, iodine solution, Petri dish, beaker.',
      learningInfo: 'Only green leaf zones containing chlorophyll chloroplasts absorb solar photons to synthesize glucose stored as starch.',
      safety: 'Boil ethanol inside hot water bath; never heat alcohol directly over open flame.'
    },
    {
      id: 'bot-5',
      subject: 'Botany',
      classRange: 'Class V to VII',
      name: 'To Study Soil Profile',
      topic: 'Pedology & Soil Horizon Layers',
      description: 'Examine soil core pits to identify O (organic humus), A (topsoil), B (subsoil), C (weathered parent rock), and R (bedrock) horizons.',
      objective: 'Understand soil formation pedogenesis, organic humus content, and horizon stratification.',
      procedure: 'Collect vertical soil core sample or observe outdoor pit wall, measuring layer color, texture, and organic matter distribution.',
      materials: 'Soil core sampler, glass measuring cylinder, water, settling jar, soil horizon chart, hand lens.',
      learningInfo: 'Topsoil (A horizon) contains maximum biological activity and decomposed humus essential for plant root growth.',
      safety: 'Wash hands after handling outdoor soil samples.'
    },
    {
      id: 'bot-6',
      subject: 'Botany',
      classRange: 'Class VIII to XI',
      name: 'To Study Separation of Chlorophyll Pigments from Leaf sample',
      topic: 'Paper Chromatography & Plant Photosystems',
      description: 'Separate photosynthetic pigments (Chlorophyll a, Chlorophyll b, Xanthophyll, Carotene) from spinach leaf extract using paper chromatography.',
      objective: 'Isolate plant accessory pigments and calculate retention factor (Rf) values.',
      procedure: 'Grind spinach in acetone, spot concentrated pigment extract on Whatman chromatography paper strip, develop in petroleum ether solvent jar.',
      materials: 'Fresh spinach leaves, acetone, petroleum ether/acetone solvent mixture, Whatman No.1 paper, mortar & pestle, capillary tube, boiling tube.',
      learningInfo: 'Pigments separate based on differential solubility in mobile phase vs adsorption on cellulose stationary paper phase.',
      safety: 'Petroleum ether and acetone organic solvents are highly volatile and flammable; use under ventilated hood.'
    },
    {
      id: 'bot-7',
      subject: 'Botany',
      classRange: 'Class VIII to XI',
      name: 'To Study Bacteria by Gram Staining Technique',
      topic: 'Bacteriology & Gram Cell Wall Staining',
      description: 'Prepare bacterial smears from curd/yogurt (Lactobacillus) and perform Gram staining to classify Gram-positive (purple) vs Gram-negative (pink) cell walls.',
      objective: 'Differentiate bacterial cell wall peptidoglycan thick layer structures under oil immersion microscopy.',
      procedure: 'Smear curd drop on slide, heat fix, stain with Crystal Violet, Gram Iodine, decolorizer alcohol, and counterstain with Safranin.',
      materials: 'Curd sample, Crystal Violet, Gram Iodine, 95% Ethanol, Safranin stain, glass slide, oil immersion microscope lens.',
      learningInfo: 'Gram-positive bacteria retain crystal violet-iodine complex in thick peptidoglycan walls, while Gram-negative walls leach dye upon alcohol washing.',
      safety: 'Heat-fix slides safely over Bunsen flame; dispose of bacterial stain waste properly.'
    },
    {
      id: 'bot-8',
      subject: 'Botany',
      classRange: 'Class VIII to XI',
      name: 'To find out the water absorption capacity of different soil samples (clay, sandy & loamy)',
      topic: 'Soil Physics & Water Retention Capacity',
      description: 'Determine water holding percentage of sandy, loamy, and clay soil samples using filter paper funnels.',
      objective: 'Calculate soil porosity, percolation rate, and agricultural water retention capacity.',
      procedure: 'Pour equal 100ml water volume over 50g dry soil samples in funnels, measure unabsorbed runoff filtrate volume in measuring cylinders.',
      materials: 'Sandy, clayey, and loamy soil samples, glass funnels, filter paper, measuring cylinders, digital balance, water.',
      learningInfo: 'Clay soils hold maximum capillary water due to fine micropores, while coarse sand exhibits high percolation and low retention.',
      safety: 'N/A'
    },
    {
      id: 'bot-9',
      subject: 'Botany',
      classRange: 'Class VIII to XI',
      name: 'To detect the presence of glucose, starch, fats, and proteins in given food samples using standard biochemical tests',
      topic: 'Plant Biochemistry & Nutrient Qualitative Analysis',
      description: 'Conduct qualitative chemical indicator tests (Benedict test for glucose, Iodine for starch, Biuret for protein, Translucent spot for fats).',
      objective: 'Identify primary biomolecule nutrients present in plant seeds, grains, and fruit extracts.',
      procedure: 'Perform Benedict heating test (glucose), Iodine drop test (starch), Biuret reagent test (protein), and paper grease test (lipids).',
      materials: 'Glucose solution, starch solution, egg albumin/soy extract, vegetable oil, Benedict reagent, Biuret reagent, Iodine solution, test tubes.',
      learningInfo: 'Biuret reagent turns violet with peptide bonds; Benedict copper reagent reduces to red cuprous oxide precipitate with reducing sugars.',
      safety: 'Biuret reagent contains strong sodium hydroxide base; handle with care.'
    },

    // --- MATHEMATICS ---
    {
      id: 'math-1',
      subject: 'Mathematics',
      classRange: 'Class V to VIII',
      name: 'To understand fractions as parts of a whole and how they are represented.',
      topic: 'Fractions & Spatial Ratio Representation',
      description: 'Use circular fraction discs, paper folding grids, and fraction strips to visualize proper, improper, equivalent, and mixed fractions.',
      objective: 'Represent fractional parts of unit wholes and perform visual fraction addition/subtraction.',
      procedure: 'Fold circular paper cutouts into 2, 4, 8 equal sectors. Shade parts to verify equivalence (e.g., 2/4 = 1/2 = 4/8).',
      materials: 'Colored fraction wheels, fraction strip kits, scissors, colored pencils, grid paper.',
      learningInfo: 'Fractions represent equal partition parts of a whole quantity (a/b where b ≠ 0 represents total equal partitions).',
      safety: 'Handle blunt scissors carefully during paper cutting.'
    },
    {
      id: 'math-2',
      subject: 'Mathematics',
      classRange: 'Class V to VIII',
      name: 'To find and understand the formula for the area of a circle.',
      topic: 'Geometry & Mensuration (Area of Circle = πr²)',
      description: 'Divide a circle into 16 equal sectors and rearrange them into an approximate parallelogram to derive Area = πr².',
      objective: 'Visually derive circle area formula through limiting polygon sector transformations.',
      procedure: 'Cut circular paper into 16 radial sectors, arrange alternating sectors into a rectangular shape with height r and base length πr.',
      materials: 'Circular cardboard cutouts, scissors, glue, ruler, protractor.',
      learningInfo: 'As number of sectors approaches infinity, rearranged shape forms exact rectangle with length πr and width r, giving Area = πr × r = πr².',
      safety: 'N/A'
    },
    {
      id: 'math-3',
      subject: 'Mathematics',
      classRange: 'Class V to VIII',
      name: 'To determine the value of π by measuring and comparing the circumference and diameter of circular objects.',
      topic: 'Mathematical Constants & Pi Ratio (π ≈ 3.14159)',
      description: 'Measure circumference (C) using flexible tape and diameter (d) with callipers for various circular objects to calculate constant ratio C/d ≈ 3.14.',
      objective: 'Discover empirical constancy of Pi ratio across arbitrary scale circles.',
      procedure: 'Wrap string around circular cylinder to measure circumference C, measure diameter d, calculate C ÷ d for multiple items.',
      materials: 'Circular objects (coins, wheels, plates, cans), measuring string, vernier caliper, ruler, calculator.',
      learningInfo: 'Pi (π) is an irrational constant representing fundamental ratio of any circle circumference to its diameter (C/d = π).',
      safety: 'N/A'
    },
    {
      id: 'math-4',
      subject: 'Mathematics',
      classRange: 'Class V to VIII',
      name: 'Finding HCF using Grid Method (Paper Cutting Activity)',
      topic: 'Number Theory & Euclidean HCF Algorithm',
      description: 'Find Highest Common Factor (HCF) of two numbers by cutting grid paper rectangles into largest possible square tiles.',
      objective: 'Visualize Euclidean division algorithm for determining greatest common divisor of numbers.',
      procedure: 'Represent two numbers as rectangle dimensions (e.g. 18cm × 12cm). Cut largest square (12×12), leaving 12×6. Cut remaining into 6×6 squares. HCF = 6.',
      materials: 'Grid paper sheets, scissors, colored markers, ruler.',
      learningInfo: 'Geometrically demonstrates Euclidean subtraction algorithm where HCF(a,b) = HCF(b, a mod b).',
      safety: 'N/A'
    },
    {
      id: 'math-5',
      subject: 'Mathematics',
      classRange: 'Class V to VIII',
      name: 'Calculation of Volume of a Water Bottle using Geometric Shapes.',
      topic: '3D Solid Geometry & Composite Volume',
      description: 'Decompose a water bottle into cylinder, frustum cone, and hemisphere sections to compute total volume V = V_cylinder + V_frustum + V_hemisphere.',
      objective: 'Apply 3D solid mensuration formulas to real-world composite physical objects.',
      procedure: 'Measure radius and height of cylindrical base, conical neck, and top opening. Sum calculated component volumes and verify with water displacement cylinder.',
      materials: 'Water bottle, vernier caliper, measuring tape, 1000ml graduated water cylinder.',
      learningInfo: 'Total volume of composite irregular 3D solids equals summation of individual geometric component volumes.',
      safety: 'Wipe water spills promptly.'
    },
    {
      id: 'math-6',
      subject: 'Mathematics',
      classRange: 'Class IX to XI',
      name: 'Verification of Set Operations Using Venn Diagram.',
      topic: 'Set Theory & Boolean Logic Operations',
      description: 'Construct overlapping set circles using colored transparent sheets to verify Set Union (A ∪ B), Intersection (A ∩ B), and De Morgan Laws.',
      objective: 'Verify set identity laws and visual set membership operations.',
      procedure: 'Overlay transparent red set A and blue set B sheets. Combined purple region represents intersection A ∩ B; total covered area represents union A ∪ B.',
      materials: 'Colored transparent plastic sheets, Venn diagram wooden board, marker pens.',
      learningInfo: 'Visualizes Boolean set relationships: (A ∪ B)\' = A\' ∩ B\' and distributive set algebra.',
      safety: 'N/A'
    },
    {
      id: 'math-7',
      subject: 'Mathematics',
      classRange: 'Class IX to XI',
      name: 'Experimental Probability using Coin and Die.',
      topic: 'Probability & Law of Large Numbers',
      description: 'Perform 100 trials of simultaneous coin tosses and dice rolls to record event frequencies and compare empirical relative frequency against theoretical P(E).',
      objective: 'Demonstrate convergence of experimental empirical probability to theoretical probability via Law of Large Numbers.',
      procedure: 'Toss coin and roll 6-sided die 100 times. Record occurrence of (Heads and Even Number), plot cumulative probability graph.',
      materials: 'Fair coins, six-sided dice, probability tally sheets, graphing calculator.',
      learningInfo: 'As number of trials n → ∞, experimental relative frequency f/n converges to theoretical probability P(E).',
      safety: 'N/A'
    },
    {
      id: 'math-8',
      subject: 'Mathematics',
      classRange: 'Class IX to XI',
      name: 'How to draw Parabola.',
      topic: 'Conic Sections & Locus Definition of Parabola',
      description: 'Construct a parabola curve on paper using focus point, directrix line, and thread-square geometry (y² = 4ax).',
      objective: 'Understand parabola geometric locus definition as equidistant points from focus and directrix line.',
      procedure: 'Fix focus pin F and directrix line D. Use T-square and string of length equal to square arm to trace smooth parabolic locus points.',
      materials: 'Drawing board, T-square ruler, push pins, non-stretch string, pencil, graph paper.',
      learningInfo: 'A parabola is locus of point P such that distance to focus F equals perpendicular distance to directrix line D (PF = PD).',
      safety: 'Take care with sharp push pins.'
    },
    {
      id: 'math-9',
      subject: 'Mathematics',
      classRange: 'Class IX to XI',
      name: 'How to draw Ellipse.',
      topic: 'Conic Sections & Two-Foci Locus (x²/a² + y²/b² = 1)',
      description: 'Construct an ellipse curve using the gardener method with two fixed focus pins F1, F2 and a closed loop string of constant length 2a.',
      objective: 'Understand ellipse locus definition where sum of distances to two fixed foci remains constant (PF1 + PF2 = 2a).',
      procedure: 'Insert pins at foci F1 and F2, place loop of string around pins, taut string with pencil tip, and rotate 360° to draw smooth ellipse.',
      materials: 'Drawing board, push pins, string loop, pencil, graph paper.',
      learningInfo: 'An ellipse is locus of point P such that sum of distances from two fixed points (foci) is constant: PF1 + PF2 = 2a.',
      safety: 'Handle push pins carefully.'
    },
    {
      id: 'math-10',
      subject: 'Mathematics',
      classRange: 'Class IX to XI',
      name: 'To verify truth tables logical gates using switching circuits.',
      topic: 'Mathematical Logic & Switching Circuit Logic Gates',
      description: 'Build series (AND gate) and parallel (OR gate) electrical switch circuits with LED indicator to verify truth tables for logical operations.',
      objective: 'Connect mathematical Boolean logic truth tables with physical switching circuits.',
      procedure: 'Connect two switches A and B in series (AND gate) and parallel (OR gate). Record LED ON/OFF state for all 4 binary input combinations (00, 01, 10, 11).',
      materials: 'Logic gate trainer board / SPST switches, battery, LED bulb, breadboard, jumper wires.',
      learningInfo: 'Series switches require both closed (1 AND 1 = 1); parallel switches require at least one closed (1 OR 0 = 1).',
      safety: 'Use low-voltage DC power supply (3V-6V).'
    },

    // --- PHYSICS ---
    {
      id: 'phy-1',
      subject: 'Physics',
      classRange: 'Class V to VII',
      name: 'Study of Static Electricity Using Gold Leaf Electroscope',
      topic: 'Electrostatics & Charge Identification',
      description: 'Demonstrate electrostatic charging by friction, conduction, and induction using ebonite/glass rods and a Gold Leaf Electroscope.',
      objective: 'Detect electric charge, identify positive/negative polarity, and observe electrostatic leaf divergence repulsion.',
      procedure: 'Rub glass rod with silk (positive charge) and ebonite rod with fur (negative charge). Touch electroscope brass disc to observe gold leaf divergence.',
      materials: 'Gold Leaf Electroscope, glass rods, ebonite rods, silk cloth, wool/fur, proof plane.',
      learningInfo: 'Like charges repel causing thin gold leaves to diverge; divergence angle is proportional to quantity of electrostatic charge.',
      safety: 'Perform in dry weather for maximum electrostatic charge accumulation.'
    },
    {
      id: 'phy-2',
      subject: 'Physics',
      classRange: 'Class V to VII',
      name: 'Identification of Type of Change',
      topic: 'Physical vs Chemical Changes',
      description: 'Classify various physical changes (melting ice, dissolving salt, stretching rubber band) and chemical changes (burning magnesium ribbon, rusting iron).',
      objective: 'Distinguish reversible physical state changes from irreversible chemical reaction transformations.',
      procedure: 'Heat magnesium ribbon in tongs to observe dazzling white flame forming MgO powder; contrast with heating ice cube to melt water.',
      materials: 'Magnesium ribbon, tongs, Bunsen burner, ice cubes, salt, iron filings, sulfur powder, test tubes.',
      learningInfo: 'Physical changes alter state/form without new chemical substance formation; chemical changes rearrange chemical bonds creating new products.',
      safety: 'Do not look directly at burning magnesium ribbon without dark safety glasses.'
    },
    {
      id: 'phy-3',
      subject: 'Physics',
      classRange: 'Class V to VII',
      name: 'To study and understand the least count and units of different measuring instruments',
      topic: 'Metrology & Measuring Instruments Least Count',
      description: 'Determine the Least Count (LC) and SI units of Metre Scale, Digital Weighing Machine, Analog Clock, Voltmeter, Ammeter, and Thermometer.',
      objective: 'Calculate smallest measurable value (Least Count) across primary scientific measuring devices.',
      procedure: 'Identify smallest main scale division value and divide by total number of sub-scale divisions for each instrument.',
      materials: 'Metre scale, digital balance, analog stopwatch, laboratory voltmeter, ammeter, glass thermometer.',
      learningInfo: 'Least Count = Value of 1 Main Scale Division ÷ Total Sub-divisions. Determines measurement precision and uncertainty.',
      safety: 'Handle glass laboratory thermometers with care.'
    },
    {
      id: 'phy-4',
      subject: 'Physics',
      classRange: 'Class V to VII',
      name: 'To Determine the Focal Length of a Convex Lens',
      topic: 'Geometrical Optics & Convex Lens Focal Length',
      description: 'Form a sharp inverted real image of a distant tree/building on an optical screen to measure principal focal length f of a converging convex lens.',
      objective: 'Determine focal length of converging convex lens using distant object optical bench method.',
      procedure: 'Mount convex lens on optical bench stand, face towards distant window object, move screen until sharpest image forms, measure lens-to-screen distance.',
      materials: 'Optical bench, convex lens (f ≈ 15cm), lens holder, white screen, metre scale.',
      learningInfo: 'Light rays from infinitely distant object arrive parallel to principal axis and converge at focal point F, so image distance v = f.',
      safety: 'Never focus direct sunlight onto skin or flammable paper screen.'
    },
    {
      id: 'phy-5',
      subject: 'Physics',
      classRange: 'Class V to VII',
      name: 'To Determine the Focal Length of a Concave Mirror',
      topic: 'Geometrical Optics & Concave Mirror Reflection',
      description: 'Reflect light from a distant object using a spherical concave mirror onto a white screen to measure its focal length f.',
      objective: 'Determine principal focal length of converging concave spherical mirror.',
      procedure: 'Mount concave mirror facing distant illuminated window, adjust screen in front of mirror until clear inverted image forms, measure mirror-screen distance.',
      materials: 'Concave mirror, mirror stand, optical screen, metre scale.',
      learningInfo: 'Parallel incident rays reflect through focal point F. Measured focal length f = R/2 where R is radius of curvature.',
      safety: 'Avoid direct eye exposure to bright reflected light.'
    },
    {
      id: 'phy-6',
      subject: 'Physics',
      classRange: 'Class VIII to XI',
      name: 'To study Archimedes’ Principle',
      topic: 'Fluid Mechanics & Buoyancy Upthrust',
      description: 'Measure weight loss of a solid body immersed in water using a spring balance and verify that apparent loss in weight equals weight of displaced liquid.',
      objective: 'Verify Archimedes Principle: Upthrust = Weight of displaced fluid.',
      procedure: 'Weigh metal cylinder in air (W1), immerse completely in water eureka overflow beaker, measure weight in water (W2) and weight of collected overflow water (w). Verify W1 - W2 = w.',
      materials: 'Spring balance, heavy metal cylinder, Eureka overflow beaker, measuring cylinder, water.',
      learningInfo: 'Fluid exerts upward buoyant force equal to weight of fluid displaced by submerged body volume.',
      safety: 'Place setup on tray to catch water overflows.'
    },
    {
      id: 'phy-7',
      subject: 'Physics',
      classRange: 'Class VIII to XI',
      name: 'Vernier Calliper and Screw Gauge',
      topic: 'Precision Measurement Metrology',
      description: 'Measure internal/external diameters and depth of a beaker using Vernier Calliper, and wire thickness using Micrometer Screw Gauge with zero error corrections.',
      objective: 'Master high-precision dimensional measurements using vernier and screw scales.',
      procedure: 'Determine LC of Vernier Calliper (0.01 cm) and Screw Gauge (0.001 cm). Record main scale and vernier/circular scale readings with zero error correction.',
      materials: 'Vernier Calliper, Micrometer Screw Gauge, metal sphere, thin copper wire, glass beaker.',
      learningInfo: 'Vernier LC = 1 MSD - 1 VSD. Screw Gauge LC = Pitch ÷ Total circular scale divisions. Eliminates systematic zero errors.',
      safety: 'Do not overtighten screw gauge ratchet to protect fine threads.'
    },
    {
      id: 'phy-8',
      subject: 'Physics',
      classRange: 'Class VIII to XI',
      name: 'Study of Motion of a roller on inclined plane and to calculate force Components',
      topic: 'Classical Mechanics & Force Vectors on Inclined Plane',
      description: 'Roll a heavy cylindrical roller down an inclined wooden track at different angles θ to measure acceleration and resolve force components (mg sin θ and mg cos θ).',
      objective: 'Resolve weight force vector into parallel and normal components on an inclined plane.',
      procedure: 'Set track angle θ using protractor, release roller from top distance s, record travel time t with digital stopwatch, calculate acceleration a = 2s/t² and verify a = g sin θ.',
      materials: 'Inclined plane apparatus with pulley, cylindrical roller, photogate/stopwatch, angle protractor, weight pan.',
      learningInfo: 'Net accelerating force down incline F = mg sin θ - f_friction. Normal reaction force N = mg cos θ.',
      safety: 'Place padded catch box at bottom of incline track to stop heavy rolling cylinder.'
    },
    {
      id: 'phy-9',
      subject: 'Physics',
      classRange: 'Class VIII to XI',
      name: 'To determine the velocity of Sound in air',
      topic: 'Acoustics & Resonance Tube Speed of Sound',
      description: 'Determine velocity of sound in air at room temperature using a resonance tube apparatus and tuning forks of known frequency f.',
      objective: 'Calculate sound velocity using acoustic standing wave quarter-wavelength resonance.',
      procedure: 'Excite tuning fork of frequency f over open end of water-filled tube. Adjust water level to find first resonance length l1 and second resonance l2. Calculate v = 2f(l2 - l1).',
      materials: 'Resonance tube apparatus, set of tuning forks (256Hz, 512Hz), rubber pad, water reservoir, thermometer.',
      learningInfo: 'First resonance occurs at l1 + e = λ/4 and second at l2 + e = 3λ/4. Wavelength λ = 2(l2 - l1), so v = f × λ.',
      safety: 'Do not strike tuning fork directly against glass resonance tube.'
    },
    {
      id: 'phy-10',
      subject: 'Physics',
      classRange: 'Class VIII to XI',
      name: 'To determine the distance between nodes and anti nodes in a standing sound',
      topic: 'Wave Motion & Standing Wave Nodes/Antinodes',
      description: 'Set up standing sound wave patterns in a Kundt tube or sonometer wire to measure spatial distances between consecutive displacement nodes and antinodes.',
      objective: 'Demonstrate standing wave interference patterns and verify node-to-node distance = λ/2.',
      procedure: 'Excite standing wave in sonometer wire using AC electromagnet or tuning fork. Adjust bridge distance until sharp standing wave loops form; measure distance between consecutive nodes.',
      materials: 'Sonometer apparatus, tuning forks, paper riders, slotted weights, metre scale.',
      learningInfo: 'Standing waves form by superposition of identical counter-propagating waves. Distance between adjacent nodes (or antinodes) is λ/2; distance between node and antinode is λ/4.',
      safety: 'Ensure sonometer tension weights are suspended securely.'
    }
  ];

  for (const exp of experimentsData) {
    await prisma.experiment.upsert({
      where: { id: exp.id },
      update: exp,
      create: exp
    });
  }

  // Official Vigyan Bharati Quiz Question Bank (5 Quizzes per Subject = 25 Quizzes Total)
  const quizzesData = [
    // --- CHEMISTRY QUIZZES ---
    {
      id: 'q-chem-1',
      subject: 'Chemistry',
      experimentId: 'chem-1',
      question: 'In a flame test, what characteristic flame color is emitted by Sodium (Na) salts?',
      optionA: 'Crimson Red',
      optionB: 'Persistent Golden Yellow',
      optionC: 'Lilac Violet',
      optionD: 'Apple Green',
      correctOption: 1,
      explanation: 'Sodium compounds emit an intense, characteristic persistent golden-yellow flame due to electron excitation at 589 nm wavelength.'
    },
    {
      id: 'q-chem-2',
      subject: 'Chemistry',
      experimentId: 'chem-2',
      question: 'In a lemon electrochemical cell, which metal acts as the negative anode that undergoes oxidation?',
      optionA: 'Copper strip',
      optionB: 'Galvanized Zinc nail',
      optionC: 'Silver wire',
      optionD: 'Carbon rod',
      correctOption: 1,
      explanation: 'Zinc has a higher oxidation potential than copper, losing electrons at the anode: Zn → Zn²⁺ + 2e⁻.'
    },
    {
      id: 'q-chem-3',
      subject: 'Chemistry',
      experimentId: 'chem-3',
      question: 'What color change indicates the presence of starch adulteration when Lugol iodine reagent is added?',
      optionA: 'Brick Red',
      optionB: 'Milky White',
      optionC: 'Dark Blue-Black',
      optionD: 'Bright Green',
      correctOption: 2,
      explanation: 'Iodine molecules insert into the helical structure of amylose starch, forming a dark blue-black complex.'
    },
    {
      id: 'q-chem-4',
      subject: 'Chemistry',
      experimentId: 'chem-4',
      question: 'What color does a natural turmeric indicator strip turn when dipped into a basic solution like soap water?',
      optionA: 'Stays bright yellow',
      optionB: 'Deep Reddish-Brown',
      optionC: 'Colorless',
      optionD: 'Deep Violet',
      correctOption: 1,
      explanation: 'Curcumin in turmeric undergoes structural color change from yellow to deep reddish-brown at pH values above 8.5.'
    },
    {
      id: 'q-chem-5',
      subject: 'Chemistry',
      experimentId: 'chem-6',
      question: 'When a zinc strip is dipped into blue copper sulfate solution, why does the blue color fade?',
      optionA: 'Zinc absorbs the blue light',
      optionB: 'Zinc displaces Cu²⁺ ions forming colorless ZnSO₄',
      optionC: 'Copper sulfate evaporates',
      optionD: 'Water turns into gas',
      correctOption: 1,
      explanation: 'Zinc is more reactive than copper; it loses electrons to reduce Cu²⁺ (blue) into solid Cu metal, leaving colorless ZnSO₄.'
    },

    // --- ZOOLOGY QUIZZES ---
    {
      id: 'q-zoo-1',
      subject: 'Zoology',
      experimentId: 'zoo-1',
      question: 'Which type of animal tissue provides protective lining and covering for organs?',
      optionA: 'Connective Tissue',
      optionB: 'Epithelial Tissue',
      optionC: 'Muscular Tissue',
      optionD: 'Nervous Tissue',
      correctOption: 1,
      explanation: 'Epithelial tissue forms continuous cellular sheets that cover body surfaces and line internal organs and cavities.'
    },
    {
      id: 'q-zoo-2',
      subject: 'Zoology',
      experimentId: 'zoo-3',
      question: 'What are the concentric growth rings on fish scales called that help determine fish age?',
      optionA: 'Villi',
      optionB: 'Circuli (Annuli)',
      optionC: 'Cilia',
      optionD: 'Stomata',
      correctOption: 1,
      explanation: 'Circuli are concentric bony growth rings formed on fish scales; widely spaced in summer and closely spaced in winter.'
    },
    {
      id: 'q-zoo-3',
      subject: 'Zoology',
      experimentId: 'zoo-6',
      question: 'Why do persistent toxic pollutants like DDT bio-magnify to highest concentrations in top predators?',
      optionA: 'Top predators produce toxins naturally',
      optionB: 'Toxins are fat-soluble and accumulate progressively up trophic levels',
      optionC: 'Water contains more toxins at the top',
      optionD: 'Plants absorb all toxins',
      correctOption: 1,
      explanation: 'Fat-soluble non-biodegradable chemicals cannot be excreted easily and concentrate exponentially at higher trophic levels.'
    },
    {
      id: 'q-zoo-4',
      subject: 'Zoology',
      experimentId: 'zoo-8',
      question: 'What substrate does the digestive enzyme salivary amylase break down in the human mouth?',
      optionA: 'Proteins into amino acids',
      optionB: 'Starch into maltose sugars',
      optionC: 'Fats into fatty acids',
      optionD: 'DNA into nucleotides',
      correctOption: 1,
      explanation: 'Salivary amylase (ptyalin) hydrolyzes dietary starch polysaccharides into maltose disaccharides.'
    },
    {
      id: 'q-zoo-5',
      subject: 'Zoology',
      experimentId: 'zoo-9',
      question: 'What is the role of liquid detergent during raw DNA extraction from fruits?',
      optionA: 'It colors the DNA white',
      optionB: 'It breaks down lipid cell and nuclear membranes',
      optionC: 'It freezes the DNA',
      optionD: 'It cuts DNA into small pieces',
      correctOption: 1,
      explanation: 'Detergents solubilize lipid bilayer cell and nuclear membranes, releasing genomic DNA into solution.'
    },

    // --- BOTANY QUIZZES ---
    {
      id: 'q-bot-1',
      subject: 'Botany',
      experimentId: 'bot-1',
      question: 'How is the total magnification of a compound microscope calculated?',
      optionA: 'Eyepiece lens power + Objective lens power',
      optionB: 'Eyepiece lens power × Objective lens power',
      optionC: 'Objective lens power ÷ Eyepiece lens power',
      optionD: 'Focal length × Light intensity',
      correctOption: 1,
      explanation: 'Total magnification equals the product of the ocular eyepiece magnification and the objective lens magnification.'
    },
    {
      id: 'q-bot-2',
      subject: 'Botany',
      experimentId: 'bot-2',
      question: 'Which flower part constitutes the male reproductive whorl (Androecium)?',
      optionA: 'Petals and Sepals',
      optionB: 'Stigmas and Styles',
      optionC: 'Stamens (Anther and Filament)',
      optionD: 'Ovary and Ovules',
      correctOption: 2,
      explanation: 'The androecium is composed of stamens, each consisting of a pollen-producing anther supported by a filament.'
    },
    {
      id: 'q-bot-3',
      subject: 'Botany',
      experimentId: 'bot-3',
      question: 'In a germinating seed embryo, which part develops into the future root system?',
      optionA: 'Plumule',
      optionB: 'Radicle',
      optionC: 'Cotyledon',
      optionD: 'Testa',
      correctOption: 1,
      explanation: 'The radicle is the embryonic root that emerges first during seed germination to anchor in soil.'
    },
    {
      id: 'q-bot-4',
      subject: 'Botany',
      experimentId: 'bot-6',
      question: 'In paper chromatography of leaf extracts, which pigment travels fastest and furthest near the top solvent front?',
      optionA: 'Chlorophyll b (Olive Green)',
      optionB: 'Chlorophyll a (Blue Green)',
      optionC: 'Carotene (Yellow-Orange)',
      optionD: 'Xanthophyll (Yellow)',
      correctOption: 2,
      explanation: 'Carotene is highly non-polar and soluble in the hydrocarbon mobile solvent, traveling fastest near the solvent front.'
    },
    {
      id: 'q-bot-5',
      subject: 'Botany',
      experimentId: 'bot-7',
      question: 'What color do Gram-positive bacteria retain after Gram staining due to their thick peptidoglycan cell wall?',
      optionA: 'Pink / Red',
      optionB: 'Deep Crystal Violet / Purple',
      optionC: 'Bright Yellow',
      optionD: 'Colorless',
      correctOption: 1,
      explanation: 'Gram-positive bacteria retain the primary Crystal Violet-Iodine complex, appearing purple under oil immersion microscopy.'
    },

    // --- MATHEMATICS QUIZZES ---
    {
      id: 'q-math-1',
      subject: 'Mathematics',
      experimentId: 'math-2',
      question: 'What is the formula for the area of a circle with radius r?',
      optionA: '2πr',
      optionB: 'πr²',
      optionC: 'πd²',
      optionD: '4/3 πr³',
      correctOption: 1,
      explanation: 'The area of a circle is calculated using Area = πr², where r is the radius.'
    },
    {
      id: 'q-math-2',
      subject: 'Mathematics',
      experimentId: 'math-3',
      question: 'What is the constant numerical value obtained by dividing the circumference of any circle by its diameter?',
      optionA: '1.414 (√2)',
      optionB: '2.718 (e)',
      optionC: '3.14159 (π)',
      optionD: '1.618 (Golden Ratio)',
      correctOption: 2,
      explanation: 'Pi (π) is the fundamental mathematical ratio of a circle circumference to its diameter (C/d = π ≈ 3.14159).'
    },
    {
      id: 'q-math-3',
      subject: 'Mathematics',
      experimentId: 'math-4',
      question: 'What is the Highest Common Factor (HCF) of 18 and 12 calculated via Euclidean square tile division?',
      optionA: '2',
      optionB: '3',
      optionC: '6',
      optionD: '12',
      correctOption: 2,
      explanation: '18 mod 12 = 6, and 12 mod 6 = 0. Therefore, the largest common square grid tile size (HCF) is 6.'
    },
    {
      id: 'q-math-4',
      subject: 'Mathematics',
      experimentId: 'math-8',
      question: 'By definition, a parabola is the locus of points equidistant from which two geometric elements?',
      optionA: 'Two fixed center points',
      optionB: 'A fixed focus point and a directrix line',
      optionC: 'Two parallel lines',
      optionD: 'A circle and a square',
      correctOption: 1,
      explanation: 'A parabola is defined as the set of all points P such that distance to focus F equals perpendicular distance to directrix line D.'
    },
    {
      id: 'q-math-5',
      subject: 'Mathematics',
      experimentId: 'math-10',
      question: 'In Boolean logic, which logic gate output is 1 (ON) ONLY when BOTH inputs A AND B are 1 (ON)?',
      optionA: 'OR Gate',
      optionB: 'AND Gate',
      optionC: 'NOT Gate',
      optionD: 'XOR Gate',
      correctOption: 1,
      explanation: 'An AND gate represented by series switches conducts current only when both switches A AND B are closed (1 AND 1 = 1).'
    },

    // --- PHYSICS QUIZZES ---
    {
      id: 'q-phy-1',
      subject: 'Physics',
      experimentId: 'phy-1',
      question: 'In a Gold Leaf Electroscope, why do the gold leaves diverge when a charged rod touches the brass disc?',
      optionA: 'Gravity pulls them apart',
      optionB: 'Like charges accumulate on both leaves causing electrostatic repulsion',
      optionC: 'Air currents push them',
      optionD: 'The leaves melt due to heat',
      correctOption: 1,
      explanation: 'Charge transfers to both gold leaves; like charges repel each other, causing the lightweight gold leaves to diverge.'
    },
    {
      id: 'q-phy-2',
      subject: 'Physics',
      experimentId: 'phy-4',
      question: 'Light rays from a very distant object arrive parallel to the principal axis of a convex lens. Where does the sharp image form?',
      optionA: 'At the optical center',
      optionB: 'At the principal focus (F)',
      optionC: 'At twice the focal length (2F)',
      optionD: 'At infinity',
      correctOption: 1,
      explanation: 'Parallel incident rays striking a converging convex lens focus at its principal focal point F, so image distance v = f.'
    },
    {
      id: 'q-phy-3',
      subject: 'Physics',
      experimentId: 'phy-6',
      question: 'According to Archimedes’ Principle, what is the magnitude of the buoyant upthrust force acting on a submerged object?',
      optionA: 'Equal to total mass of object',
      optionB: 'Equal to weight of fluid displaced by submerged object',
      optionC: 'Equal to atmospheric pressure',
      optionD: 'Zero in water',
      correctOption: 1,
      explanation: 'Archimedes Principle states that buoyant force equals the weight of the fluid displaced by the submerged body volume.'
    },
    {
      id: 'q-phy-4',
      subject: 'Physics',
      experimentId: 'phy-7',
      question: 'If a Vernier Calliper has 1 Main Scale Division = 1 mm and 10 Vernier Divisions = 9 Main Scale Divisions, what is its Least Count?',
      optionA: '0.1 cm (1 mm)',
      optionB: '0.01 cm (0.1 mm)',
      optionC: '0.001 cm',
      optionD: '0.5 mm',
      correctOption: 1,
      explanation: 'Least Count = 1 MSD - 1 VSD = 1 mm - 0.9 mm = 0.1 mm = 0.01 cm.'
    },
    {
      id: 'q-phy-5',
      subject: 'Physics',
      experimentId: 'phy-10',
      question: 'In a standing wave pattern, what is the spatial distance between two consecutive displacement nodes?',
      optionA: 'Wavelength (λ)',
      optionB: 'Half Wavelength (λ / 2)',
      optionC: 'Quarter Wavelength (λ / 4)',
      optionD: 'Double Wavelength (2λ)',
      correctOption: 1,
      explanation: 'In standing waves, adjacent zero-displacement nodes (or maximum-displacement antinodes) are separated by λ/2.'
    }
  ];

  for (const q of quizzesData) {
    await prisma.quizQuestion.upsert({
      where: { id: q.id },
      update: q,
      create: q
    });
  }

  const event = await prisma.event.upsert({
    where: { id: 'demo-event-1' },
    update: {},
    create: {
      id: 'demo-event-1',
      title: 'Vijnan Bharati Science on Wheel School Visit',
      schoolName: 'Ramdeobaba High School',
      district: 'Nagpur',
      state: 'Maharashtra',
      scheduledDate: new Date(Date.now() + 7 * 86400000),
      expectedArrival: '10:00 AM',
      status: EventStatus.SCHEDULED,
      description: 'Official Science on Wheel mobile lab visit with live physics, chemistry, botany, zoology & math experiments.'
    }
  });

  await prisma.eventRegistration.upsert({
    where: { userId_eventId: { userId: user.id, eventId: event.id } },
    update: {},
    create: { userId: user.id, eventId: event.id }
  });

  console.log(`Successfully seeded ${experimentsData.length} experiments and ${quizzesData.length} subject quizzes.`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
}).finally(() => prisma.$disconnect());
