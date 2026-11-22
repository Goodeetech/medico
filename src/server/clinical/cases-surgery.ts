/**
 * Surgery clerking cases (fictional patients). Educational simulations, not clinical guidance.
 * No drug doses: management is judged on principles; doses follow NSTG/BNF/hospital protocol.
 */
import type { ClinicalCase } from "./types";

export const strangulatedHernia: ClinicalCase = {
  slug: "groin-swelling-vomiting",
  version: 1,
  title: "Painful groin swelling with vomiting and distension",
  subject: "surgery",
  topicSlug: "intestinal-obstruction",
  difficulty: 3,
  setting: "Surgical emergency unit, Nigerian teaching hospital",
  brief: "Mr Sule, 52, has abdominal pain and vomiting. Take a focused history, examine him, investigate, then give your diagnosis and plan.",
  patient: {
    name: "Ibrahim Sule",
    age: 52,
    sex: "male",
    occupation: "Farmer",
    persona: "In obvious pain, restless; answers what is asked but is shy about his groin. Nigerian English with some Hausa phrases.",
    opening: "Doctor, my belly is paining me and I've been vomiting since yesterday.",
  },
  facts: [
    { key: "pain", category: "hpc", label: "abdominal pain: site, character and timing", wording: "The pain started yesterday morning around my navel. It comes and goes like cramps, very strong.", disclosure: "volunteered" },
    { key: "vomiting", category: "hpc", label: "vomiting: frequency and content", wording: "I've vomited many times. At first it was food, now it's green and smells bad.", disclosure: "open" },
    { key: "bowels_flatus", category: "hpc", label: "bowel opening and passing wind", wording: "I haven't opened my bowels or passed wind since yesterday.", disclosure: "specific", why: "Absolute constipation (no stool or flatus) indicates complete intestinal obstruction." },
    { key: "distension", category: "hpc", label: "abdominal swelling", wording: "My belly has been swelling up since last night.", disclosure: "specific" },
    { key: "groin_swelling", category: "hpc", label: "any swelling in the groin or scrotum", wording: "There's a swelling in my right groin. It has been there for about six years; it used to go back when I lay down. Since yesterday it's painful and won't go back.", disclosure: "specific", redFlag: true, why: "An irreducible, painful hernia is the commonest cause of intestinal obstruction in Nigerian adults; every patient with obstruction needs the hernial orifices examined." },
    { key: "previous_surgery", category: "pmh", label: "previous abdominal operations", wording: "I've never had an operation.", disclosure: "specific", why: "Adhesions from previous surgery are the other common cause of small bowel obstruction." },
    { key: "risk_factors", category: "shx", label: "heavy lifting, chronic cough or straining to pass urine", wording: "I carry heavy bags of grain. I sometimes strain when passing urine.", disclosure: "specific" },
    { key: "urine_output", category: "ros", label: "urine output", wording: "I've passed very little urine today.", disclosure: "specific" },
    { key: "pmh", category: "pmh", label: "medical history, diabetes and blood pressure", wording: "I'm not sick of anything else. No diabetes.", disclosure: "specific" },
    { key: "drugs_allergies", category: "allergy", label: "medicines and allergies", wording: "I took some herbs for the pain. No allergies.", disclosure: "specific" },
    { key: "ice", category: "ice", label: "his concerns", wording: "Will they cut me? Who will tend my farm?", disclosure: "specific" },
  ],
  exam: [
    { system: "vitals", finding: "Pulse 112/min, BP 104/66 mmHg, respiratory rate 22/min, SpO₂ 97% on air, temperature 37.8 °C.", abnormal: true },
    { system: "general", finding: "Restless, in pain, dehydrated (dry tongue, sunken eyes). Not pale, not jaundiced.", abnormal: true },
    { system: "abdominal", finding: "Distended, tympanic, high-pitched tinkling bowel sounds, mild generalised tenderness without peritonism. No scars.", abnormal: true },
    { system: "abdominal", finding: "Right groin: tense, tender, irreducible swelling above and medial to the pubic tubercle, extending into the scrotum; no cough impulse; overlying skin red and warm. Left groin normal.", abnormal: true },
    { system: "pelvic_rectal", finding: "Rectal examination: empty rectum, no masses.", abnormal: true },
  ],
  examDefaults: { other: "Testes palpable separately from the swelling." },
  investigations: [
    { code: "axr", result: "Multiple dilated central small-bowel loops with valvulae conniventes; no gas in the colon.", abnormal: true },
    { code: "fbc", result: "WBC 16.2 ×10⁹/L (neutrophilia); Hb 15.8 g/dL (haemoconcentration).", abnormal: true },
    { code: "ue", result: "Urea and creatinine raised (pre-renal); potassium 3.1 mmol/L (low); sodium 133 mmol/L.", abnormal: true },
    { code: "lactate", result: "Raised (3.9 mmol/L).", abnormal: true },
    { code: "glucose", result: "6.1 mmol/L.", abnormal: false },
    { code: "group_save", result: "Group and save done; blood available if needed.", abnormal: false },
    { code: "ecg", result: "Sinus tachycardia; otherwise normal.", abnormal: true },
  ],
  answers: {
    diagnosis: "Acute small-bowel obstruction from a strangulated right inguinal (inguinoscrotal) hernia",
    differentials: ["Adhesive small-bowel obstruction (no previous surgery)", "Obstructed femoral hernia", "Torsion of the testis / hydrocele (testis separate)", "Inguinal lymphadenitis or abscess"],
    criticalActions: ["Examine the hernial orifices in every case of obstruction", "Resuscitate: IV fluids, correct potassium, urinary catheter and fluid chart", "Nasogastric decompression and nil by mouth", "Analgesia and antibiotics", "Consent and emergency surgery (hernia repair ± bowel resection); do not force reduction of a strangulated hernia"],
    dangerousMisses: ["Missing the hernia by not examining the groins", "Delaying surgery for strangulation (bowel ischaemia, perforation)", "Forceful reduction (taxis) of a strangulated hernia"],
    idealApproach: `1. Introduce yourself, gain consent; he is in pain, so give analgesia early.
2. Obstruction features: **colicky pain, vomiting (bilious → faeculent), distension, absolute constipation**.
3. Cause: **groin swelling** (long-standing, previously reducible, now painful and irreducible), previous surgery (adhesions); risk factors (lifting, straining).
4. Severity: urine output, fever; medical history, drugs, allergies.
5. Examine: vitals (tachycardia, fever), dehydration, distended tympanic abdomen with tinkling bowel sounds, **hernial orifices** (tense, tender, irreducible, red: strangulation), scrotum, rectal exam.
6. Investigate: **abdominal X-ray**, FBC, **U&E (potassium)**, lactate, group and save, ECG.
7. Diagnosis: **small-bowel obstruction from a strangulated right inguinoscrotal hernia**.
8. Plan: **IV fluids and electrolyte correction, NG tube ("drip and suck"), catheter**, analgesia, antibiotics, consent and **emergency herniotomy/herniorrhaphy with bowel resection if non-viable**. Doses per protocol.`,
  },
  rubric: [
    { id: "intro", domain: "communication", text: "Introduced self", weight: 1, match: { type: "turn", turn: "introduction" } },
    { id: "consent", domain: "professionalism", text: "Gained consent", weight: 1, match: { type: "turn", turn: "consent" } },
    { id: "vomit", domain: "history", text: "Characterised the vomiting", weight: 1, match: { type: "fact", key: "vomiting" } },
    { id: "bowels", domain: "history", text: "Asked about bowel opening and flatus", weight: 2, match: { type: "fact", key: "bowels_flatus" } },
    { id: "distension", domain: "history", text: "Asked about distension", weight: 1, match: { type: "fact", key: "distension" } },
    { id: "groin", domain: "red_flags", text: "Asked about a groin swelling", weight: 2, match: { type: "fact", key: "groin_swelling" } },
    { id: "surgery", domain: "history", text: "Asked about previous abdominal surgery", weight: 1, match: { type: "fact", key: "previous_surgery" } },
    { id: "allergies", domain: "safety", text: "Asked about drugs and allergies", weight: 1, match: { type: "fact", key: "drugs_allergies" } },
    { id: "vitals", domain: "examination", text: "Checked vital signs", weight: 1, match: { type: "exam", system: "vitals" } },
    { id: "abdo", domain: "examination", text: "Examined the abdomen and hernial orifices", weight: 3, critical: true, match: { type: "exam", system: "abdominal" } },
    { id: "pr", domain: "examination", text: "Performed a rectal examination", weight: 1, match: { type: "exam", system: "pelvic_rectal" } },
    { id: "axr", domain: "investigations", text: "Requested an abdominal X-ray", weight: 2, match: { type: "investigation", code: "axr" } },
    { id: "ue", domain: "safety", text: "Checked U&E (potassium, renal function)", weight: 2, match: { type: "investigation", code: "ue" } },
    { id: "fbc", domain: "investigations", text: "Requested FBC", weight: 1, match: { type: "investigation", code: "fbc" } },
    { id: "ddx", domain: "differential", text: "Obstruction from a strangulated inguinal hernia", weight: 3, match: { type: "judged", criterion: "Diagnoses small-bowel obstruction caused by a strangulated (or obstructed/irreducible) right inguinal hernia, and considers adhesions or a femoral hernia." } },
    { id: "interpret", domain: "interpretation", text: "Interpreted the results correctly", weight: 1, match: { type: "judged", criterion: "Interprets the X-ray as small-bowel obstruction and notes the leucocytosis, raised lactate, low potassium and pre-renal picture." } },
    { id: "mgmt", domain: "management", text: "Resuscitation and emergency surgery", weight: 3, critical: true, match: { type: "judged", criterion: "Plan includes IV fluids with electrolyte correction, nasogastric decompression, catheter/fluid balance, analgesia, antibiotics AND emergency surgery (hernia repair ± bowel resection); does not attempt forceful reduction." } },
    { id: "explain", domain: "communication", text: "Explained the need for an operation", weight: 1, match: { type: "judged", criterion: "Explains in plain language that the hernia has trapped bowel and needs an urgent operation, and responds to his concerns." } },
  ],
};

export const urinaryRetention: ClinicalCase = {
  slug: "cannot-pass-urine-elderly-man",
  version: 1,
  title: "An older man who cannot pass urine",
  subject: "surgery",
  topicSlug: "urinary-retention",
  difficulty: 2,
  setting: "Surgical emergency unit, Nigerian teaching hospital",
  brief: "Mr Etim, 71, has not passed urine since last night and is in pain. Take a focused history, examine him, investigate, then give your diagnosis and plan.",
  patient: {
    name: "Okon Etim",
    age: 71,
    sex: "male",
    occupation: "Retired secondary-school teacher",
    persona: "Very uncomfortable, restless, articulate; a little embarrassed. Nigerian English.",
    opening: "Doctor, please help me. I can't pass urine since last night and my lower belly is paining me.",
  },
  facts: [
    { key: "retention", category: "hpc", label: "when he last passed urine and the pain", wording: "The last time I passed urine was about 12 hours ago, just a few drops. Now nothing comes, and it's very painful here (points below the navel).", disclosure: "volunteered" },
    { key: "luts", category: "hpc", label: "urinary symptoms over the past months or years", wording: "For about two years I wait before it starts, the stream is weak and it dribbles at the end. I wake up four times at night to urinate.", disclosure: "open", why: "Long-standing voiding and storage symptoms point to benign prostatic enlargement as the underlying cause." },
    { key: "precipitant_drugs", category: "drugs", label: "new medicines, especially cold or cough remedies", wording: "Two days ago I started a catarrh medicine from the chemist, the one that makes you sleepy.", disclosure: "specific", redFlag: true, why: "Decongestants (sympathomimetics) and sedating antihistamines (anticholinergic) are classic precipitants of acute retention." },
    { key: "constipation", category: "ros", label: "bowel habit and constipation", wording: "I haven't opened my bowels for four days.", disclosure: "specific", why: "Constipation is a common, easily corrected precipitant." },
    { key: "haematuria_fever", category: "ros", label: "blood in urine, burning or fever", wording: "No blood that I've seen, no burning, no fever.", disclosure: "specific" },
    { key: "cancer_red_flags", category: "ros", label: "weight loss, bone pain or back pain", wording: "No weight loss and no bone or back pain.", disclosure: "specific", redFlag: true, why: "Weight loss and bone pain raise the possibility of prostate cancer with metastases." },
    { key: "neuro", category: "ros", label: "leg weakness, numbness or bowel control", wording: "My legs are fine. No numbness. I've had no accidents with my bowels.", disclosure: "specific", redFlag: true, why: "Spinal cord or cauda equina compression can present with urinary retention and must be excluded." },
    { key: "pmh", category: "pmh", label: "medical history and previous episodes", wording: "I have mild high blood pressure. This has never happened before.", disclosure: "specific" },
    { key: "regular_drugs", category: "drugs", label: "regular medicines and allergies", wording: "I take one tablet for BP, amlodipine. No allergies.", disclosure: "specific" },
    { key: "ice", category: "ice", label: "his concerns", wording: "Is it cancer of the prostate? My brother died of it.", disclosure: "specific" },
  ],
  exam: [
    { system: "vitals", finding: "Pulse 96/min, BP 158/90 mmHg (in pain), respiratory rate 18/min, temperature 36.8 °C.", abnormal: true },
    { system: "general", finding: "Restless and distressed. Not pale. Not dehydrated.", abnormal: true },
    { system: "abdominal", finding: "Smooth, tender, dull suprapubic mass rising almost to the umbilicus; cannot get below it; pressing increases the urge to void (distended bladder). Kidneys not ballotable.", abnormal: true },
    { system: "pelvic_rectal", finding: "Digital rectal examination: smooth, firm, symmetrically enlarged prostate with the median sulcus preserved; no nodules; normal anal tone. Loaded rectum.", abnormal: true },
    { system: "neurological", finding: "Lower-limb power, reflexes and sensation normal; perianal sensation intact.", abnormal: false },
  ],
  investigations: [
    { code: "abdo_uss", result: "Distended bladder, estimated volume about 950 mL. Prostate enlarged (about 60 mL), smooth. No hydronephrosis.", abnormal: true },
    { code: "ue", result: "Urea and creatinine within normal limits.", abnormal: false },
    { code: "urinalysis", result: "(Catheter specimen) Trace blood; leucocytes and nitrite negative.", abnormal: false },
    { code: "fbc", result: "Within normal limits.", abnormal: false },
    { code: "glucose", result: "6.0 mmol/L.", abnormal: false },
    { code: "urine_mcs", result: "Sent; result in 48–72 hours.", abnormal: false },
    { code: "psa", result: "Mildly raised. Retention and catheterisation raise PSA; repeat after recovery if indicated.", abnormal: true },
  ],
  answers: {
    diagnosis: "Acute urinary retention due to benign prostatic enlargement, precipitated by a decongestant/antihistamine cold remedy and constipation",
    differentials: ["Prostate cancer", "Urethral stricture", "Spinal cord or cauda equina compression", "Clot retention (no haematuria)"],
    criticalActions: ["Urethral catheterisation to relieve retention; record the residual volume", "Stop the precipitating cold remedy; treat constipation", "Check renal function and monitor for post-obstructive diuresis if large residual or renal impairment", "Start an alpha-blocker before a trial without catheter; urology follow-up"],
    dangerousMisses: ["Missing cord/cauda equina compression", "Missing chronic high-pressure retention with renal failure", "Interpreting PSA taken during retention as cancer"],
    idealApproach: `1. Introduce yourself, gain consent; he is in pain, so relieve him promptly.
2. Retention: when he last voided, pain.
3. **Background LUTS**: hesitancy, poor stream, terminal dribbling, frequency, **nocturia**.
4. **Precipitants**: **cold remedy (decongestant/antihistamine)**, **constipation**, alcohol, surgery or immobility.
5. Red flags: haematuria and infection; **weight loss, bone pain** (cancer); **leg weakness, numbness, bowel control** (cord compression).
6. Examine: vitals, **palpable, dull, tender bladder**, **DRE** (smooth, symmetrical, median sulcus preserved), **neurological exam** including perianal sensation and anal tone.
7. Investigate: **bladder scan/ultrasound**, **U&E**, urinalysis and culture; PSA only after counselling and ideally after recovery.
8. Diagnosis: **acute urinary retention from BPH**, precipitated by the cold remedy and constipation.
9. Plan: **urethral catheter** (suprapubic if urethral fails), record residual, stop the precipitant, laxatives, **alpha-blocker** then trial without catheter, urology review. Doses per protocol.`,
  },
  rubric: [
    { id: "intro", domain: "communication", text: "Introduced self", weight: 1, match: { type: "turn", turn: "introduction" } },
    { id: "consent", domain: "professionalism", text: "Gained consent", weight: 1, match: { type: "turn", turn: "consent" } },
    { id: "luts", domain: "history", text: "Asked about long-standing urinary symptoms", weight: 2, match: { type: "fact", key: "luts" } },
    { id: "drugs", domain: "red_flags", text: "Identified the new cold remedy", weight: 3, critical: true, match: { type: "fact", key: "precipitant_drugs" } },
    { id: "constipation", domain: "history", text: "Asked about constipation", weight: 1, match: { type: "fact", key: "constipation" } },
    { id: "haematuria", domain: "history", text: "Asked about haematuria and infection", weight: 1, match: { type: "fact", key: "haematuria_fever" } },
    { id: "cancer", domain: "red_flags", text: "Asked about weight loss and bone pain", weight: 1, match: { type: "fact", key: "cancer_red_flags" } },
    { id: "neuro_hx", domain: "red_flags", text: "Asked about leg symptoms and bowel control", weight: 2, match: { type: "fact", key: "neuro" } },
    { id: "allergies", domain: "safety", text: "Asked about regular drugs and allergies", weight: 1, match: { type: "fact", key: "regular_drugs" } },
    { id: "abdo", domain: "examination", text: "Examined the abdomen (palpable bladder)", weight: 2, match: { type: "exam", system: "abdominal" } },
    { id: "dre", domain: "examination", text: "Performed a digital rectal examination", weight: 3, critical: true, match: { type: "exam", system: "pelvic_rectal" } },
    { id: "neuro_exam", domain: "examination", text: "Performed a lower-limb neurological examination", weight: 1, match: { type: "exam", system: "neurological" } },
    { id: "uss", domain: "investigations", text: "Confirmed the residual volume (bladder ultrasound)", weight: 1, match: { type: "investigation", code: "abdo_uss" } },
    { id: "ue", domain: "safety", text: "Checked renal function", weight: 2, match: { type: "investigation", code: "ue" } },
    { id: "ddx", domain: "differential", text: "Acute retention from BPH with precipitants", weight: 3, match: { type: "judged", criterion: "Diagnoses acute urinary retention due to benign prostatic enlargement and names the cold remedy and/or constipation as precipitants; considers prostate cancer and cord compression." } },
    { id: "interpret", domain: "interpretation", text: "Interpreted the results correctly", weight: 1, match: { type: "judged", criterion: "Notes the large residual volume, normal renal function and no hydronephrosis, and that PSA is unreliable during retention." } },
    { id: "mgmt", domain: "management", text: "Catheterisation and definitive plan", weight: 3, critical: true, match: { type: "judged", criterion: "Plan includes urgent urethral catheterisation, stopping the precipitating medicine, treating constipation, an alpha-blocker with a later trial without catheter, and urology follow-up. Doses are not required." } },
    { id: "explain", domain: "communication", text: "Explained and addressed the cancer worry", weight: 1, match: { type: "judged", criterion: "Explains in plain language what has happened and responds honestly to his fear of prostate cancer (examination feels benign; further tests later)." } },
  ],
};
