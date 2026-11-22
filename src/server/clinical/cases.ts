/**
 * Seed clinical cases (fictional patients). Educational simulations, not clinical guidance.
 * No drug doses: management is judged on principles; doses follow NSTG/BNF/hospital protocol.
 */
import { acuteChestSyndrome, dka, stroke, varicealBleed } from "./cases-medicine";
import { strangulatedHernia, urinaryRetention } from "./cases-surgery";
import type { ClinicalCase } from "./types";

const appendicitis: ClinicalCase = {
  slug: "rif-pain-young-woman",
  version: 1,
  title: "Right iliac fossa pain in a young woman",
  subject: "surgery",
  topicSlug: "appendicitis",
  difficulty: 3,
  setting: "Emergency department, Nigerian teaching hospital",
  brief: "Chioma, 24, has come to the emergency department with abdominal pain. Take a focused history, examine her, request investigations, then give your diagnosis and plan.",
  patient: {
    name: "Chioma Eze",
    age: 24,
    sex: "female",
    occupation: "Final-year accounting student",
    persona: "Speaks clear Nigerian English, polite, in pain and a little anxious; answers what she is asked without volunteering much.",
    opening: "Doctor, my stomach has been paining me since yesterday.",
  },
  facts: [
    { key: "pain_onset", category: "hpc", label: "when and where the pain started", wording: "It started yesterday evening, around my belly button.", disclosure: "volunteered" },
    { key: "pain_migration", category: "hpc", label: "whether the pain has moved", wording: "This morning it moved down to the right side, here.", disclosure: "open", why: "Periumbilical pain migrating to the right iliac fossa is the classic pattern of appendicitis (visceral → parietal peritoneal pain)." },
    { key: "pain_character", category: "hpc", label: "character and aggravating factors of the pain", wording: "It's a constant pain. It's worse when I walk, move or cough.", disclosure: "open" },
    { key: "anorexia", category: "hpc", label: "appetite", wording: "I haven't wanted to eat anything since yesterday.", disclosure: "specific", why: "Anorexia is present in most patients with appendicitis; its absence makes the diagnosis less likely." },
    { key: "nausea_vomiting", category: "hpc", label: "nausea or vomiting", wording: "I've been feeling like vomiting. I vomited once this morning, after the pain started.", disclosure: "specific" },
    { key: "fever", category: "hpc", label: "fever", wording: "I've been feeling a bit hot.", disclosure: "specific" },
    { key: "bowels", category: "ros", label: "bowel habit, diarrhoea or constipation", wording: "I haven't opened my bowels today. No diarrhoea.", disclosure: "specific" },
    { key: "urinary", category: "ros", label: "urinary symptoms", wording: "No pain when I pass urine and I haven't seen blood.", disclosure: "specific", why: "Urinary symptoms point towards UTI or ureteric colic, important differentials for right-sided pain." },
    { key: "lmp", category: "ros", label: "last menstrual period", wording: "My last period was about two weeks ago. It was normal.", disclosure: "specific", redFlag: true, why: "Every woman of reproductive age with abdominal pain needs a menstrual history and pregnancy test: ectopic pregnancy is life-threatening and can mimic appendicitis." },
    { key: "sexual_activity", category: "shx", label: "sexual activity and contraception", wording: "Yes, I have a boyfriend. We don't always use protection.", disclosure: "specific", why: "Sexual history establishes pregnancy and pelvic inflammatory disease risk." },
    { key: "vaginal_symptoms", category: "ros", label: "vaginal bleeding or discharge", wording: "No bleeding and no unusual discharge.", disclosure: "specific" },
    { key: "pmh", category: "pmh", label: "past medical and surgical history", wording: "I'm normally healthy. I've never had an operation.", disclosure: "specific" },
    { key: "drugs", category: "drugs", label: "medications", wording: "I only took paracetamol last night for the pain.", disclosure: "specific" },
    { key: "allergies", category: "allergy", label: "allergies", wording: "No allergies that I know of.", disclosure: "specific", why: "Allergy status is needed before prescribing antibiotics or analgesia." },
    { key: "family_history", category: "fhx", label: "family history", wording: "Nobody in my family has had anything like this.", disclosure: "specific" },
    { key: "social_history", category: "shx", label: "occupation, smoking and alcohol", wording: "I'm a final-year student. I don't smoke or drink.", disclosure: "specific" },
    { key: "ice", category: "ice", label: "her ideas, concerns and expectations", wording: "I'm worried it's my appendix. My friend had it. I have exams next week.", disclosure: "specific" },
  ],
  exam: [
    { system: "vitals", finding: "Temperature 37.9 °C, pulse 102/min regular, BP 118/74 mmHg, respiratory rate 18/min, SpO₂ 98% on air.", abnormal: true },
    { system: "general", finding: "Young woman lying still on the couch, uncomfortable when she moves. Not pale, not jaundiced, mildly dehydrated.", abnormal: true },
    { system: "abdominal", finding: "Tenderness and guarding maximal at McBurney's point.", abnormal: true },
    { system: "abdominal", finding: "Rebound tenderness in the right iliac fossa; Rovsing's sign positive.", abnormal: true },
    { system: "abdominal", finding: "No palpable mass, no organomegaly, bowel sounds present.", abnormal: false },
    { system: "pelvic_rectal", finding: "With a chaperone: no cervical excitation, no adnexal mass felt.", abnormal: false },
  ],
  investigations: [
    { code: "urine_hcg", result: "Negative.", abnormal: false },
    { code: "fbc", result: "WBC 14.2 ×10⁹/L with neutrophilia; Hb 12.8 g/dL; platelets normal.", abnormal: true },
    { code: "crp", result: "Raised (48 mg/L).", abnormal: true },
    { code: "urinalysis", result: "Trace leucocytes; nitrite negative; no blood.", abnormal: false },
    { code: "abdo_uss", result: "Non-compressible, blind-ending tubular structure in the right iliac fossa, 9 mm in diameter, with surrounding inflammatory change. Ovaries normal. No free fluid.", abnormal: true },
  ],
  answers: {
    diagnosis: "Acute appendicitis",
    differentials: ["Ectopic pregnancy (excluded by negative pregnancy test)", "Ovarian cyst accident or torsion", "Pelvic inflammatory disease", "Mesenteric adenitis", "Right ureteric colic / UTI"],
    criticalActions: ["Pregnancy test before assuming appendicitis", "Analgesia, IV fluids and nil by mouth", "Antibiotics per hospital protocol", "Urgent surgical review for appendicectomy"],
    dangerousMisses: ["Ectopic pregnancy", "Delayed surgery leading to perforation and peritonitis"],
    idealApproach: `1. Introduce yourself, confirm identity and gain consent.
2. Characterise the pain: onset around the umbilicus, **migration to the right iliac fossa**, constant, worse on movement.
3. Ask the associated symptoms: **anorexia**, nausea and vomiting (after the pain), fever, bowel and urinary symptoms.
4. **Menstrual and sexual history in every woman of reproductive age**, then a pregnancy test.
5. Past history, drugs, **allergies**, family and social history; explore her concerns (exams next week).
6. Examine: vitals (low-grade fever, tachycardia), localised peritonism at McBurney's point, Rovsing's sign.
7. Investigate: **urine pregnancy test**, FBC and CRP, urinalysis; ultrasound in young women when the diagnosis is unclear.
8. Diagnosis: acute appendicitis. Management: nil by mouth, IV fluids, analgesia, antibiotics per protocol, **urgent surgical review for appendicectomy**. Explain clearly to the patient.`,
  },
  rubric: [
    { id: "intro", domain: "communication", text: "Introduced self and confirmed the patient", weight: 1, match: { type: "turn", turn: "introduction" } },
    { id: "consent", domain: "professionalism", text: "Gained consent", weight: 1, match: { type: "turn", turn: "consent" } },
    { id: "migration", domain: "history", text: "Asked about migration of the pain", weight: 2, match: { type: "fact", key: "pain_migration" } },
    { id: "character", domain: "history", text: "Characterised the pain", weight: 1, match: { type: "fact", key: "pain_character" } },
    { id: "anorexia", domain: "history", text: "Asked about appetite", weight: 1, match: { type: "fact", key: "anorexia" } },
    { id: "vomiting", domain: "history", text: "Asked about nausea and vomiting", weight: 1, match: { type: "fact", key: "nausea_vomiting" } },
    { id: "urinary", domain: "history", text: "Asked about urinary symptoms", weight: 1, match: { type: "fact", key: "urinary" } },
    { id: "lmp", domain: "red_flags", text: "Took a menstrual history (LMP)", weight: 2, match: { type: "fact", key: "lmp" } },
    { id: "sexual", domain: "history", text: "Asked about sexual activity and contraception", weight: 1, match: { type: "fact", key: "sexual_activity" } },
    { id: "allergies", domain: "safety", text: "Checked allergies", weight: 1, match: { type: "fact", key: "allergies" } },
    { id: "ice", domain: "communication", text: "Explored the patient's concerns", weight: 1, match: { type: "fact", key: "ice" } },
    { id: "vitals", domain: "examination", text: "Checked vital signs", weight: 1, match: { type: "exam", system: "vitals" } },
    { id: "abdo", domain: "examination", text: "Examined the abdomen", weight: 2, match: { type: "exam", system: "abdominal" } },
    { id: "hcg", domain: "safety", text: "Requested a pregnancy test", weight: 3, critical: true, match: { type: "investigation", code: "urine_hcg" } },
    { id: "fbc", domain: "investigations", text: "Requested FBC", weight: 1, match: { type: "investigation", code: "fbc" } },
    { id: "uss", domain: "investigations", text: "Requested an ultrasound", weight: 1, match: { type: "investigation", code: "abdo_uss" } },
    { id: "ddx", domain: "differential", text: "Leading diagnosis of appendicitis with a sensible differential including ectopic pregnancy", weight: 3, match: { type: "judged", criterion: "States acute appendicitis as the most likely diagnosis AND names ectopic pregnancy plus at least one other relevant differential." } },
    { id: "interpret", domain: "interpretation", text: "Interpreted the results correctly", weight: 1, match: { type: "judged", criterion: "Correctly interprets the investigation results requested (e.g. negative pregnancy test, raised inflammatory markers, ultrasound appearance)." } },
    { id: "mgmt", domain: "management", text: "Safe management plan with urgent surgical review", weight: 3, critical: true, match: { type: "judged", criterion: "Plan includes urgent surgical review/appendicectomy, and supportive care (nil by mouth, IV fluids, analgesia) and antibiotics per protocol. Doses are not required." } },
    { id: "explain", domain: "communication", text: "Explained the diagnosis and plan to the patient", weight: 1, match: { type: "judged", criterion: "In the conversation with the patient, explains the likely problem and next steps in plain language." } },
  ],
};

const heartFailure: ClinicalCase = {
  slug: "breathless-hypertensive-man",
  version: 1,
  title: "Worsening breathlessness in a hypertensive man",
  subject: "medicine",
  topicSlug: "heart-failure",
  difficulty: 3,
  setting: "Medical emergency unit, Nigerian teaching hospital",
  brief: "Mr Adewale, 62, is short of breath. Take a focused history, examine him, request investigations, then give your diagnosis and immediate plan.",
  patient: {
    name: "Tunde Adewale",
    age: 62,
    sex: "male",
    occupation: "Retired civil servant",
    persona: "Breathless, speaks in short sentences, friendly but tired; Nigerian English.",
    opening: "Doctor… I can't breathe well. It has been getting worse.",
  },
  facts: [
    { key: "breathless_onset", category: "hpc", label: "onset and progression of breathlessness", wording: "It started about a week ago. Now even walking to the toilet makes me breathless.", disclosure: "volunteered" },
    { key: "orthopnoea", category: "hpc", label: "breathlessness lying flat / pillows", wording: "I can't lie flat any more. I sleep with three pillows.", disclosure: "specific", why: "Orthopnoea points to pulmonary venous congestion from left heart failure." },
    { key: "pnd", category: "hpc", label: "waking at night breathless", wording: "Twice this week I woke up at night gasping and had to sit by the window.", disclosure: "specific", why: "Paroxysmal nocturnal dyspnoea is a specific symptom of left heart failure." },
    { key: "ankle_swelling", category: "hpc", label: "leg or ankle swelling", wording: "My legs have been swelling, both of them.", disclosure: "open" },
    { key: "chest_pain", category: "hpc", label: "chest pain", wording: "No chest pain.", disclosure: "specific", redFlag: true, why: "Chest pain would raise acute coronary syndrome as the trigger for decompensation, which changes immediate management." },
    { key: "cough", category: "hpc", label: "cough and sputum", wording: "I cough at night, sometimes frothy, a bit pink.", disclosure: "specific" },
    { key: "fever", category: "ros", label: "fever or infection symptoms", wording: "No fever.", disclosure: "specific" },
    { key: "pmh", category: "pmh", label: "past medical history", wording: "I have high blood pressure for about ten years. No diabetes that I know of.", disclosure: "specific", why: "Hypertension is the commonest cause of heart failure in Nigeria." },
    { key: "drugs", category: "drugs", label: "medications and adherence", wording: "I stopped my BP drugs about two months ago because I felt fine. I've been taking diclofenac for my knee.", disclosure: "specific", redFlag: true, why: "Stopping antihypertensives and taking an NSAID (salt and water retention) are classic, correctable precipitants." },
    { key: "allergies", category: "allergy", label: "allergies", wording: "No allergies.", disclosure: "specific" },
    { key: "social_history", category: "shx", label: "smoking, alcohol and salt intake", wording: "I don't smoke. I take a little beer at weekends. I like my food salty.", disclosure: "specific" },
    { key: "family_history", category: "fhx", label: "family history", wording: "My father had a stroke.", disclosure: "specific" },
    { key: "ice", category: "ice", label: "his concerns", wording: "Is it my heart, doctor? Will I need to stay in hospital?", disclosure: "specific" },
  ],
  exam: [
    { system: "vitals", finding: "Pulse 108/min regular, BP 168/98 mmHg, respiratory rate 26/min, SpO₂ 91% on air, temperature 36.8 °C.", abnormal: true },
    { system: "general", finding: "Sitting upright, breathless at rest, speaking in short sentences. Not cyanosed.", abnormal: true },
    { system: "cardiovascular", finding: "JVP raised to the earlobe. Apex displaced to the 6th intercostal space, anterior axillary line. Third heart sound (S3) present.", abnormal: true },
    { system: "cardiovascular", finding: "Bilateral pitting oedema to the mid-shin.", abnormal: true },
    { system: "respiratory", finding: "Fine bibasal inspiratory crackles to the mid-zones; reduced breath sounds at both bases.", abnormal: true },
    { system: "abdominal", finding: "Tender hepatomegaly 3 cm below the costal margin.", abnormal: true },
  ],
  investigations: [
    { code: "ecg", result: "Sinus tachycardia 108/min; left ventricular hypertrophy by voltage criteria; no acute ST changes.", abnormal: true },
    { code: "cxr", result: "Cardiomegaly; upper-lobe venous diversion; Kerley B lines; small bilateral pleural effusions.", abnormal: true },
    { code: "bnp", result: "Markedly raised.", abnormal: true },
    { code: "troponin", result: "Not raised.", abnormal: false },
    { code: "ue", result: "Creatinine mildly raised; potassium normal; sodium normal.", abnormal: true },
    { code: "fbc", result: "Hb 13.1 g/dL; WBC normal.", abnormal: false },
    { code: "echo", result: "Dilated left ventricle with global hypokinesia; ejection fraction about 30%; left ventricular hypertrophy.", abnormal: true },
  ],
  answers: {
    diagnosis: "Acute decompensated heart failure with reduced ejection fraction (hypertensive heart disease), precipitated by stopping antihypertensives and NSAID use",
    differentials: ["Acute coronary syndrome as the trigger", "Pneumonia", "Pulmonary embolism", "Arrhythmia", "Renal failure with fluid overload"],
    criticalActions: ["Sit up and give oxygen (hypoxic)", "IV loop diuretic", "Look for and treat the trigger; stop the NSAID", "ECG and troponin to exclude ACS"],
    dangerousMisses: ["Acute coronary syndrome", "Missing the NSAID / non-adherence precipitant"],
    idealApproach: `1. Introduce yourself, gain consent; he is breathless, so keep questions short and prioritise.
2. Breathlessness: onset, progression, **orthopnoea**, **PND**, ankle swelling, cough (frothy pink sputum).
3. **Chest pain** (ACS trigger), fever (infection trigger), palpitations.
4. Past history (**hypertension**), **drug history and adherence** (stopped antihypertensives, **diclofenac**), allergies, salt and alcohol.
5. Examine: vitals (hypoxia, tachycardia, high BP), raised JVP, displaced apex, S3, bibasal crackles, oedema, hepatomegaly.
6. Investigate: ECG, troponin, CXR, BNP, U&E, FBC; **echo** to confirm and classify.
7. Diagnosis: acute decompensated HFrEF from hypertensive heart disease, precipitated by non-adherence and NSAID.
8. Immediate plan: sit up, **oxygen** to target saturations, **IV loop diuretic**, nitrates if BP allows, **stop the NSAID**, monitor urine output and renal function; later restart and optimise prognostic therapy. Doses per protocol.`,
  },
  rubric: [
    { id: "intro", domain: "communication", text: "Introduced self and confirmed the patient", weight: 1, match: { type: "turn", turn: "introduction" } },
    { id: "consent", domain: "professionalism", text: "Gained consent", weight: 1, match: { type: "turn", turn: "consent" } },
    { id: "orthopnoea", domain: "history", text: "Asked about orthopnoea", weight: 2, match: { type: "fact", key: "orthopnoea" } },
    { id: "pnd", domain: "history", text: "Asked about PND", weight: 1, match: { type: "fact", key: "pnd" } },
    { id: "oedema", domain: "history", text: "Asked about leg swelling", weight: 1, match: { type: "fact", key: "ankle_swelling" } },
    { id: "chestpain", domain: "red_flags", text: "Asked about chest pain", weight: 2, match: { type: "fact", key: "chest_pain" } },
    { id: "pmh", domain: "history", text: "Established hypertension", weight: 1, match: { type: "fact", key: "pmh" } },
    { id: "drugs", domain: "safety", text: "Took a drug history including adherence and NSAID", weight: 3, critical: true, match: { type: "fact", key: "drugs" } },
    { id: "vitals", domain: "examination", text: "Checked vital signs", weight: 1, match: { type: "exam", system: "vitals" } },
    { id: "cvs", domain: "examination", text: "Examined the cardiovascular system", weight: 2, match: { type: "exam", system: "cardiovascular" } },
    { id: "resp", domain: "examination", text: "Examined the chest", weight: 1, match: { type: "exam", system: "respiratory" } },
    { id: "ecg", domain: "investigations", text: "Requested an ECG", weight: 2, critical: true, match: { type: "investigation", code: "ecg" } },
    { id: "cxr", domain: "investigations", text: "Requested a chest X-ray", weight: 1, match: { type: "investigation", code: "cxr" } },
    { id: "echo", domain: "investigations", text: "Requested an echocardiogram", weight: 1, match: { type: "investigation", code: "echo" } },
    { id: "ddx", domain: "differential", text: "Diagnosis of decompensated heart failure with the trigger identified", weight: 3, match: { type: "judged", criterion: "States acute decompensated heart failure and identifies stopping antihypertensives and/or NSAID use as precipitants; considers ACS." } },
    { id: "interpret", domain: "interpretation", text: "Interpreted the results correctly", weight: 1, match: { type: "judged", criterion: "Correctly interprets the requested results (e.g. CXR congestion, LVH on ECG, reduced EF on echo, troponin not raised)." } },
    { id: "mgmt", domain: "management", text: "Safe immediate management", weight: 3, critical: true, match: { type: "judged", criterion: "Plan includes sitting up, oxygen for hypoxia, IV loop diuretic, stopping the NSAID and monitoring; does not give IV fluids. Doses are not required." } },
    { id: "explain", domain: "communication", text: "Explained the problem and plan to the patient", weight: 1, match: { type: "judged", criterion: "Explains to the patient in plain language what is wrong and what happens next." } },
  ],
};

const severeMalaria: ClinicalCase = {
  slug: "fever-and-drowsiness",
  version: 1,
  title: "Fever and drowsiness in a young man",
  subject: "medicine",
  topicSlug: "severe-malaria",
  difficulty: 4,
  setting: "Medical emergency unit, Nigerian teaching hospital",
  brief: "Emeka, 28, has had a fever for four days and is now drowsy. His brother is with him. Take a history, examine him, investigate, and give your diagnosis and immediate plan.",
  patient: {
    name: "Emeka Okafor",
    age: 28,
    sex: "male",
    occupation: "Motorcycle mechanic",
    persona: "Drowsy and slow to answer; gives short answers. His brother fills in details when Emeka can't. Nigerian English.",
    opening: "My body is hot… I'm very weak. (His brother: \"Doctor, he has been sick for four days.\")",
  },
  facts: [
    { key: "fever_duration", category: "hpc", label: "duration and pattern of fever", wording: "Fever for four days, with chills and shaking.", disclosure: "volunteered" },
    { key: "headache", category: "hpc", label: "headache", wording: "My head is paining me.", disclosure: "open" },
    { key: "vomiting", category: "hpc", label: "vomiting and ability to take oral fluids or drugs", wording: "(Brother) He has been vomiting since yesterday. He can't keep anything down, even the drugs.", disclosure: "specific", redFlag: true, why: "Inability to tolerate oral medication means oral antimalarials will fail: he needs parenteral treatment." },
    { key: "confusion", category: "hpc", label: "change in alertness or behaviour", wording: "(Brother) Since this morning he is sleeping too much and not making sense sometimes.", disclosure: "specific", redFlag: true, why: "Impaired consciousness is a criterion for severe malaria and needs urgent parenteral treatment and glucose check." },
    { key: "urine_colour", category: "ros", label: "urine colour and amount", wording: "(Brother) His urine is dark, like Coca-Cola, and not much.", disclosure: "specific", redFlag: true, why: "Dark urine and reduced output suggest haemoglobinuria and acute kidney injury: severe malaria features." },
    { key: "yellow_eyes", category: "ros", label: "yellow eyes", wording: "(Brother) His eyes have been looking yellow since yesterday.", disclosure: "specific" },
    { key: "seizures", category: "ros", label: "convulsions", wording: "(Brother) No, he hasn't jerked or had a fit.", disclosure: "specific" },
    { key: "neck_stiffness_photophobia", category: "ros", label: "neck stiffness or light sensitivity", wording: "No, the light is fine. My neck is fine.", disclosure: "specific", why: "Meningitis is an important differential in a febrile, drowsy patient." },
    { key: "drugs", category: "drugs", label: "treatment already taken", wording: "(Brother) He bought malaria drugs from the chemist two days ago, but he kept vomiting them.", disclosure: "specific" },
    { key: "allergies", category: "allergy", label: "allergies", wording: "(Brother) No allergies that we know.", disclosure: "specific" },
    { key: "pmh", category: "pmh", label: "past medical history including sickle cell and HIV status", wording: "(Brother) He's normally strong. Not sickle cell. He tested HIV negative last year.", disclosure: "specific" },
    { key: "travel_mosquito", category: "shx", label: "mosquito net use and recent travel", wording: "(Brother) He doesn't sleep under a net. He went to the village last week.", disclosure: "specific" },
    { key: "social_history", category: "shx", label: "alcohol and other history", wording: "(Brother) He drinks sometimes, not much.", disclosure: "specific" },
  ],
  exam: [
    { system: "vitals", finding: "Temperature 39.6 °C, pulse 118/min, BP 100/64 mmHg, respiratory rate 24/min, SpO₂ 96% on air. GCS 13/15 (E3 V4 M6).", abnormal: true },
    { system: "general", finding: "Drowsy, rousable. Jaundiced sclerae. Pale conjunctivae. Mildly dehydrated.", abnormal: true },
    { system: "neurological", finding: "Confused but follows commands. No neck stiffness; Kernig's sign negative. No focal neurological deficit. Pupils equal and reactive.", abnormal: true },
    { system: "abdominal", finding: "Splenomegaly 3 cm below the costal margin; mild tender hepatomegaly.", abnormal: true },
    { system: "cardiovascular", finding: "Tachycardic; heart sounds normal; no murmur.", abnormal: false },
    { system: "respiratory", finding: "Tachypnoeic; chest clear.", abnormal: true },
  ],
  investigations: [
    { code: "glucose", result: "2.8 mmol/L (low).", abnormal: true },
    { code: "malaria_rdt", result: "Positive (P. falciparum).", abnormal: true },
    { code: "malaria_film", result: "Plasmodium falciparum seen; parasitaemia 6%.", abnormal: true },
    { code: "fbc", result: "Hb 8.4 g/dL; platelets 58 ×10⁹/L; WBC normal.", abnormal: true },
    { code: "ue", result: "Creatinine raised (about 190 µmol/L); potassium high-normal.", abnormal: true },
    { code: "lft", result: "Bilirubin raised; transaminases mildly raised.", abnormal: true },
    { code: "lactate", result: "Raised (4.6 mmol/L).", abnormal: true },
    { code: "blood_culture", result: "Sent; result pending.", abnormal: false },
  ],
  answers: {
    diagnosis: "Severe falciparum malaria (impaired consciousness, hypoglycaemia, jaundice, acute kidney injury, hyperlactataemia, inability to take oral treatment)",
    differentials: ["Bacterial meningitis / sepsis", "Viral haemorrhagic fever (e.g. Lassa)", "Typhoid fever", "Viral hepatitis"],
    criticalActions: ["Check blood glucose and correct hypoglycaemia", "Start parenteral (IV) artesunate promptly", "Fluids with careful monitoring, urine output and renal function", "Consider meningitis/sepsis and cover if not excluded"],
    dangerousMisses: ["Hypoglycaemia", "Delaying parenteral antimalarial treatment", "Bacterial meningitis"],
    idealApproach: `1. Introduce yourself to Emeka and his brother; gain consent; use the brother as a collateral historian.
2. Fever: duration, chills; then the **danger signs**: vomiting / unable to take drugs, **altered consciousness**, convulsions, **dark urine and reduced output**, jaundice.
3. Exclude alternatives: neck stiffness and photophobia (meningitis), travel and contacts (Lassa), drug treatment so far.
4. Examine: vitals and **GCS**, jaundice, pallor, splenomegaly, meningism, hydration.
5. Investigate: **bedside glucose immediately**, malaria RDT and film, FBC, U&E, LFT, lactate, blood culture.
6. Diagnosis: **severe falciparum malaria**.
7. Plan: correct hypoglycaemia, **IV artesunate** as first-line (WHO), careful fluids, monitor glucose, GCS, urine output and renal function, treat other complications and switch to a full oral ACT course when able. Doses per protocol.`,
  },
  rubric: [
    { id: "intro", domain: "communication", text: "Introduced self", weight: 1, match: { type: "turn", turn: "introduction" } },
    { id: "consent", domain: "professionalism", text: "Gained consent", weight: 1, match: { type: "turn", turn: "consent" } },
    { id: "confusion", domain: "red_flags", text: "Asked about altered consciousness", weight: 2, match: { type: "fact", key: "confusion" } },
    { id: "vomiting", domain: "red_flags", text: "Asked about vomiting / ability to take drugs", weight: 2, match: { type: "fact", key: "vomiting" } },
    { id: "urine", domain: "red_flags", text: "Asked about urine colour and output", weight: 2, match: { type: "fact", key: "urine_colour" } },
    { id: "meningism", domain: "history", text: "Asked about neck stiffness / photophobia", weight: 1, match: { type: "fact", key: "neck_stiffness_photophobia" } },
    { id: "drugs", domain: "history", text: "Asked about treatment already taken", weight: 1, match: { type: "fact", key: "drugs" } },
    { id: "allergies", domain: "safety", text: "Checked allergies", weight: 1, match: { type: "fact", key: "allergies" } },
    { id: "vitals", domain: "examination", text: "Checked vital signs and GCS", weight: 2, match: { type: "exam", system: "vitals" } },
    { id: "neuro", domain: "examination", text: "Examined for meningism and focal signs", weight: 1, match: { type: "exam", system: "neurological" } },
    { id: "abdo", domain: "examination", text: "Examined the abdomen (spleen, liver)", weight: 1, match: { type: "exam", system: "abdominal" } },
    { id: "glucose", domain: "safety", text: "Checked blood glucose", weight: 3, critical: true, match: { type: "investigation", code: "glucose" } },
    { id: "parasite", domain: "investigations", text: "Confirmed malaria (RDT or film)", weight: 2, match: { type: "investigation", code: "malaria_film" } },
    { id: "ue", domain: "investigations", text: "Checked renal function", weight: 1, match: { type: "investigation", code: "ue" } },
    { id: "ddx", domain: "differential", text: "Diagnosis of severe malaria with relevant differentials", weight: 3, match: { type: "judged", criterion: "Diagnoses severe (complicated) falciparum malaria, citing severity features, and considers meningitis/sepsis." } },
    { id: "interpret", domain: "interpretation", text: "Interpreted the results correctly", weight: 1, match: { type: "judged", criterion: "Recognises hypoglycaemia, high parasitaemia, anaemia/thrombocytopenia, renal impairment and raised lactate as significant." } },
    { id: "mgmt", domain: "management", text: "Parenteral artesunate and correction of hypoglycaemia", weight: 3, critical: true, match: { type: "judged", criterion: "Plan includes correcting hypoglycaemia and starting parenteral (IV/IM) artesunate promptly, with monitoring. Doses are not required." } },
    { id: "explain", domain: "communication", text: "Explained the situation to the patient/relative", weight: 1, match: { type: "judged", criterion: "Explains the diagnosis and plan to the patient or his brother in plain language." } },
  ],
};

export const CASES: ClinicalCase[] = [
  appendicitis,
  heartFailure,
  severeMalaria,
  dka,
  stroke,
  varicealBleed,
  acuteChestSyndrome,
  strangulatedHernia,
  urinaryRetention,
];

export function getCase(slug: string): ClinicalCase | undefined {
  return CASES.find((c) => c.slug === slug);
}
