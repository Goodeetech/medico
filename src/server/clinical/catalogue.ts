/**
 * Investigations a student can request. Results always come from the case script; tests a case
 * doesn't script return the neutral default below (no invented numbers).
 */
export type CatalogueItem = { code: string; name: string; group: "Bedside" | "Blood" | "Microbiology" | "Imaging" | "Other"; normal: string };

export const INVESTIGATION_CATALOGUE: CatalogueItem[] = [
  { code: "glucose", name: "Random blood glucose (bedside)", group: "Bedside", normal: "Within normal limits." },
  { code: "urinalysis", name: "Urinalysis (dipstick)", group: "Bedside", normal: "No abnormality detected." },
  { code: "urine_hcg", name: "Urine pregnancy test", group: "Bedside", normal: "Negative." },
  { code: "malaria_rdt", name: "Malaria RDT", group: "Bedside", normal: "Negative." },
  { code: "ecg", name: "12-lead ECG", group: "Bedside", normal: "Sinus rhythm, no acute changes." },
  { code: "fbc", name: "Full blood count", group: "Blood", normal: "Within normal limits." },
  { code: "ue", name: "Urea, electrolytes & creatinine", group: "Blood", normal: "Within normal limits." },
  { code: "lft", name: "Liver function tests", group: "Blood", normal: "Within normal limits." },
  { code: "crp", name: "C-reactive protein", group: "Blood", normal: "Within normal limits." },
  { code: "malaria_film", name: "Blood film for malaria parasites", group: "Blood", normal: "No malaria parasites seen." },
  { code: "bnp", name: "BNP / NT-proBNP", group: "Blood", normal: "Within normal limits." },
  { code: "troponin", name: "Troponin", group: "Blood", normal: "Not raised." },
  { code: "lactate", name: "Serum lactate", group: "Blood", normal: "Within normal limits." },
  { code: "group_save", name: "Blood group and crossmatch", group: "Blood", normal: "Group and screen done; blood available if needed." },
  { code: "clotting", name: "Clotting screen", group: "Blood", normal: "Within normal limits." },
  { code: "blood_culture", name: "Blood culture", group: "Microbiology", normal: "Sent; result in 48–72 hours." },
  { code: "urine_mcs", name: "Urine microscopy, culture & sensitivity", group: "Microbiology", normal: "Sent; result in 48–72 hours." },
  { code: "cxr", name: "Chest X-ray", group: "Imaging", normal: "No acute abnormality." },
  { code: "axr", name: "Abdominal X-ray", group: "Imaging", normal: "No acute abnormality." },
  { code: "abdo_uss", name: "Abdominal / pelvic ultrasound", group: "Imaging", normal: "No abnormality detected." },
  { code: "echo", name: "Echocardiogram", group: "Imaging", normal: "Normal structure and function." },
  { code: "ct_abdomen", name: "CT abdomen", group: "Imaging", normal: "No acute abnormality." },
];
