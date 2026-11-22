/**
 * OSCE examination stations (fictional patients). Each station has its own checklist.
 * Findings are internally consistent with one diagnosis. No drug doses.
 */
import { groinHernia, lowerLimbNeuro, thyroid } from "./stations-more";
import type { OsceStation } from "./types";

const s = (order: number, key: string, label: string, finding: string, weight = 1, critical = false) => ({ order, key, label, finding, weight, critical });

const cvs: OsceStation = {
  slug: "cardiovascular-examination",
  version: 1,
  title: "Cardiovascular examination",
  category: "examination",
  durationS: 8 * 60,
  readingS: 60,
  scenario: "Mrs Bisi Adeyemi, 34, has been referred with palpitations and exertional breathlessness.",
  task: "Examine Mrs Adeyemi's cardiovascular system. Describe each step as you do it. At the end, present your findings and answer the examiner's questions.",
  steps: [
    s(1, "hand_hygiene", "cleans hands", "Hands cleaned."),
    s(2, "intro_consent", "introduces self, confirms the patient and asks consent", "Mrs Adeyemi agrees to be examined.", 1, true),
    s(3, "position_expose", "positions the patient at 45° and exposes the chest with dignity", "Positioned at 45°, chest exposed with a chaperone present."),
    s(4, "general_inspection", "inspects the patient from the end of the bed", "Comfortable at rest, not breathless, not cyanosed. No visible scars."),
    s(5, "hands", "examines the hands for clubbing, splinter haemorrhages and capillary refill", "No clubbing or splinter haemorrhages. Capillary refill under 2 seconds."),
    s(6, "radial_pulse", "assesses the radial pulse rate and rhythm", "Rate about 96/min, irregularly irregular.", 2),
    s(7, "radiofemoral_collapsing", "checks for radio-femoral delay and a collapsing pulse", "No radio-femoral delay. No collapsing pulse."),
    s(8, "blood_pressure", "measures or asks for the blood pressure", "BP 118/70 mmHg."),
    s(9, "face_eyes_mouth", "inspects the eyes and mouth (pallor, jaundice, central cyanosis, dentition)", "No pallor or jaundice. No central cyanosis. Fair dental hygiene."),
    s(10, "jvp", "assesses the jugular venous pressure", "JVP not raised."),
    s(11, "carotid", "palpates the carotid pulse", "Carotid pulse normal in volume and character."),
    s(12, "precordium_inspection", "inspects the precordium", "No scars, visible pulsations or chest deformity."),
    s(13, "apex_beat", "palpates the apex beat", "Apex beat displaced to the 6th intercostal space, anterior axillary line; thrusting in character.", 2),
    s(14, "heaves_thrills", "palpates for heaves and thrills", "No parasternal heave. A thrill is palpable at the apex."),
    s(15, "auscultation", "auscultates the four valve areas, timing with the carotid pulse", "Soft first heart sound with a pansystolic murmur loudest at the apex. Second heart sound normal.", 3, true),
    s(16, "radiation_manoeuvres", "checks radiation to the axilla and uses the left lateral and sitting-forward manoeuvres", "The murmur radiates to the left axilla and is louder in the left lateral position. No early diastolic murmur sitting forward.", 2),
    s(17, "lung_bases", "auscultates the lung bases", "Lung bases clear."),
    s(18, "oedema", "checks for sacral and ankle oedema", "No sacral or ankle oedema."),
    s(19, "close", "thanks the patient, covers them and cleans hands", "Patient thanked and covered."),
    s(20, "further_tests", "states further examination/tests to complete (e.g. temperature, urinalysis, fundoscopy, ECG, echocardiogram)", "Noted."),
  ],
  examinerQuestions: [
    { id: "present", question: "Please present your findings.", criterion: "Reports an irregularly irregular pulse, a displaced thrusting apex and a pansystolic murmur at the apex radiating to the axilla.", weight: 3 },
    { id: "diagnosis", question: "What is your diagnosis, and the likely cause in this patient?", criterion: "Mitral regurgitation with atrial fibrillation, most likely due to rheumatic heart disease.", weight: 3 },
    { id: "investigations", question: "How would you investigate her?", criterion: "Includes ECG and echocardiography (key); may add chest X-ray and bloods.", weight: 2 },
    { id: "complications", question: "Name two important complications.", criterion: "Any two of: heart failure, stroke/systemic thromboembolism from AF, infective endocarditis, pulmonary hypertension.", weight: 2 },
  ],
  answerKey: "Irregularly irregular pulse (AF); displaced thrusting apex with apical thrill; soft S1 and pansystolic murmur at the apex radiating to the axilla, louder in the left lateral position. Diagnosis: mitral regurgitation, likely rheumatic, with atrial fibrillation.",
  idealSequence: `1. Clean hands, introduce yourself, confirm the patient, **gain consent**, position at 45° and expose with dignity.
2. General inspection from the end of the bed.
3. Hands, then **radial pulse rate and rhythm**, radio-femoral delay, collapsing pulse; blood pressure.
4. Face, eyes and mouth; **JVP**; carotid pulse.
5. Precordium: inspect, then **palpate the apex** and for heaves and thrills.
6. **Auscultate all four areas timing with the carotid**, then radiation and manoeuvres (left lateral for mitral, sitting forward in expiration for aortic).
7. Lung bases, sacral and ankle oedema.
8. Thank, cover, clean hands; state what you would do to complete (temperature, urinalysis, fundoscopy, ECG, echo).`,
};

const abdomen: OsceStation = {
  slug: "abdominal-examination",
  version: 1,
  title: "Abdominal examination",
  category: "examination",
  durationS: 8 * 60,
  readingS: 60,
  scenario: "Mr Musa Ibrahim, 48, has noticed increasing abdominal swelling over two months.",
  task: "Examine Mr Ibrahim's abdomen. Describe each step as you do it. At the end, present your findings and answer the examiner's questions.",
  steps: [
    s(1, "hand_hygiene", "cleans hands", "Hands cleaned."),
    s(2, "intro_consent", "introduces self, confirms the patient and asks consent", "Mr Ibrahim agrees to be examined.", 1, true),
    s(3, "position_expose", "positions the patient flat and exposes the abdomen with dignity", "Lying flat with one pillow; abdomen exposed with a chaperone present."),
    s(4, "general_inspection", "inspects the patient from the end of the bed", "Thin man with a visibly distended abdomen. Mildly yellow sclerae visible from the end of the bed."),
    s(5, "hands", "examines the hands (clubbing, leuconychia, palmar erythema, Dupuytren's) and checks for a flap", "Leuconychia and palmar erythema. No clubbing. No asterixis."),
    s(6, "arms", "inspects the arms for bruising and scratch marks", "A few bruises on the forearms."),
    s(7, "face_eyes", "inspects the eyes and face (jaundice, pallor)", "Scleral icterus. Mild conjunctival pallor."),
    s(8, "neck_nodes", "palpates the neck for lymph nodes (including the left supraclavicular node)", "No cervical or supraclavicular lymphadenopathy."),
    s(9, "chest_signs", "inspects the chest for spider naevi and gynaecomastia", "Several spider naevi on the upper chest. Mild gynaecomastia."),
    s(10, "abdo_inspection", "inspects the abdomen", "Generalised distension with everted umbilicus. Dilated veins around the umbilicus with flow away from it."),
    s(11, "light_palpation", "performs light palpation in all regions, watching the face", "Non-tender."),
    s(12, "deep_palpation", "performs deep palpation for masses", "No discrete masses felt; examination limited by distension."),
    s(13, "liver", "palpates for the liver and percusses its span", "Liver edge not palpable; liver span reduced on percussion."),
    s(14, "spleen", "palpates for the spleen from the right iliac fossa", "Spleen palpable 4 cm below the left costal margin; notch felt.", 2, true),
    s(15, "kidneys", "ballots the kidneys", "Kidneys not ballotable."),
    s(16, "percussion_ascites", "percusses for ascites and tests for shifting dullness", "Dullness in the flanks; shifting dullness present.", 2),
    s(17, "auscultation", "auscultates for bowel sounds and bruits", "Bowel sounds present. No bruits."),
    s(18, "legs", "checks for leg oedema", "Bilateral pitting oedema to the ankles."),
    s(19, "close", "thanks the patient, covers them and cleans hands", "Patient thanked and covered."),
    s(20, "further_exam", "states further examination to complete (hernial orifices, external genitalia, digital rectal exam, urinalysis)", "Noted."),
  ],
  examinerQuestions: [
    { id: "present", question: "Please present your findings.", criterion: "Reports stigmata of chronic liver disease (jaundice, palmar erythema, leuconychia, spider naevi), splenomegaly and ascites (shifting dullness).", weight: 3 },
    { id: "diagnosis", question: "What is your diagnosis, and the most likely cause in Nigeria?", criterion: "Decompensated chronic liver disease / cirrhosis with portal hypertension; most likely chronic hepatitis B (alcohol and hepatitis C also considered).", weight: 3 },
    { id: "investigations", question: "How would you investigate him?", criterion: "Includes liver function tests and albumin, clotting (INR), FBC, HBsAg (and HCV), abdominal ultrasound, and diagnostic ascitic tap.", weight: 2 },
    { id: "complications", question: "Name two complications you would watch for.", criterion: "Any two of: variceal bleeding, spontaneous bacterial peritonitis, hepatic encephalopathy, hepatorenal syndrome, hepatocellular carcinoma.", weight: 2 },
  ],
  answerKey: "Stigmata of chronic liver disease (jaundice, leuconychia, palmar erythema, spider naevi, gynaecomastia, bruising), ascites with shifting dullness, splenomegaly, caput medusae, small liver, ankle oedema. Diagnosis: decompensated cirrhosis with portal hypertension, likely hepatitis B.",
  idealSequence: `1. Clean hands, introduce yourself, **gain consent**, position flat, expose with dignity.
2. General inspection.
3. Hands (including **asterixis**), arms, face and eyes, neck nodes (Virchow's), chest (spider naevi, gynaecomastia).
4. Abdomen: inspect, then light and deep palpation, **liver**, **spleen from the right iliac fossa**, kidneys.
5. **Percuss for ascites and test shifting dullness**; auscultate.
6. Legs for oedema.
7. Thank, cover, clean hands; complete with hernial orifices, genitalia, rectal exam and urinalysis.`,
};

const respiratory: OsceStation = {
  slug: "respiratory-examination",
  version: 1,
  title: "Respiratory examination",
  category: "examination",
  durationS: 8 * 60,
  readingS: 60,
  scenario: "Mr Chinedu Obi, 41, has had a cough, night sweats and increasing breathlessness for six weeks.",
  task: "Examine Mr Obi's respiratory system. Describe each step as you do it. At the end, present your findings and answer the examiner's questions.",
  steps: [
    s(1, "hand_hygiene", "cleans hands", "Hands cleaned."),
    s(2, "intro_consent", "introduces self, confirms the patient and asks consent", "Mr Obi agrees to be examined.", 1, true),
    s(3, "position_expose", "positions the patient at 45° and exposes the chest with dignity", "Sitting at 45°, chest exposed."),
    s(4, "general_inspection", "inspects the patient from the end of the bed (breathlessness, use of accessory muscles)", "Thin, mildly breathless at rest. Respiratory rate about 22/min. No accessory muscle use."),
    s(5, "hands", "examines the hands (clubbing, cyanosis, tar staining, flap)", "No clubbing, cyanosis or tar staining. No flap."),
    s(6, "pulse_rr", "counts the pulse and respiratory rate", "Pulse 98/min regular. Respiratory rate 22/min."),
    s(7, "face_eyes_mouth", "inspects the eyes and mouth (pallor, central cyanosis)", "Mild conjunctival pallor. No central cyanosis."),
    s(8, "trachea", "checks the position of the trachea", "Trachea slightly deviated to the left.", 2),
    s(9, "lymph_nodes", "palpates the cervical and supraclavicular lymph nodes", "Small, non-tender, matted right cervical lymph nodes."),
    s(10, "chest_inspection", "inspects the chest (shape, scars, movement)", "Reduced movement of the right hemithorax. No scars."),
    s(11, "expansion", "assesses chest expansion", "Expansion reduced on the right.", 2),
    s(12, "percussion", "percusses the chest, comparing both sides", "Stony dull percussion note over the right lower and mid zones.", 3, true),
    s(13, "auscultation", "auscultates the chest, comparing both sides", "Absent breath sounds over the right lower and mid zones. Left side normal.", 2),
    s(14, "vocal_resonance", "assesses vocal resonance or tactile fremitus", "Vocal resonance reduced over the right lower and mid zones."),
    s(15, "posterior_chest", "repeats examination on the back of the chest", "Same findings posteriorly on the right."),
    s(16, "close", "thanks the patient, covers them and cleans hands", "Patient thanked and covered."),
    s(17, "further_tests", "states further tests (e.g. peak flow, oxygen saturation, chest X-ray, sputum tests)", "Noted."),
  ],
  examinerQuestions: [
    { id: "present", question: "Please present your findings.", criterion: "Reports reduced expansion, stony dull percussion, absent breath sounds and reduced vocal resonance on the right, with tracheal deviation to the left.", weight: 3 },
    { id: "diagnosis", question: "What is your diagnosis, and the most likely cause here?", criterion: "Right pleural effusion, most likely tuberculous (given cough, night sweats, lymphadenopathy).", weight: 3 },
    { id: "investigations", question: "How would you confirm the diagnosis and cause?", criterion: "Includes chest X-ray and diagnostic pleural aspiration (protein/LDH, cell count, microscopy/AFB, TB tests such as GeneXpert/ADA, cytology), sputum for TB, and an HIV test.", weight: 2 },
    { id: "management", question: "Outline the principles of management.", criterion: "Treat the cause (anti-TB therapy via the national TB programme, confirm with tests), therapeutic aspiration if large or symptomatic, HIV testing and contact tracing. Doses not required.", weight: 2 },
  ],
  answerKey: "Right-sided reduced expansion, stony dullness, absent breath sounds and reduced vocal resonance; trachea deviated to the left; right cervical lymphadenopathy. Diagnosis: large right pleural effusion, likely tuberculous.",
  idealSequence: `1. Clean hands, introduce yourself, **gain consent**, sit at 45°, expose with dignity.
2. General inspection (rate, distress, accessory muscles).
3. Hands, pulse and respiratory rate; face, eyes and mouth.
4. **Trachea**, then lymph nodes.
5. Front of chest: inspect, **expansion**, **percussion (compare sides)**, auscultation, vocal resonance.
6. Repeat on the back.
7. Thank, cover, clean hands; complete with oxygen saturation, peak flow, chest X-ray and sputum.`,
};

export const STATIONS: OsceStation[] = [cvs, abdomen, respiratory, lowerLimbNeuro, thyroid, groinHernia];

export function getStation(slug: string): OsceStation | undefined {
  return STATIONS.find((x) => x.slug === slug);
}
