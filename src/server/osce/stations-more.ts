/**
 * More OSCE examination stations (fictional patients). Each station has its own checklist;
 * findings are internally consistent with one diagnosis. No drug doses.
 */
import type { OsceStation } from "./types";

const s = (order: number, key: string, label: string, finding: string, weight = 1, critical = false) => ({ order, key, label, finding, weight, critical });

export const lowerLimbNeuro: OsceStation = {
  slug: "lower-limb-neurological-examination",
  version: 1,
  title: "Lower limb neurological examination",
  category: "examination",
  durationS: 8 * 60,
  readingS: 60,
  scenario: "Mr Yakubu Danjuma, 38, has had progressive weakness of both legs and back pain for three months.",
  task: "Examine Mr Danjuma's lower limbs neurologically. Describe each step as you do it. At the end, present your findings and answer the examiner's questions.",
  steps: [
    s(1, "hand_hygiene", "cleans hands", "Hands cleaned."),
    s(2, "intro_consent", "introduces self, confirms the patient, asks consent and about pain", "Mr Danjuma agrees; his back is painful.", 1, true),
    s(3, "position_expose", "positions the patient lying and exposes both legs fully, with dignity", "Lying supine, both legs exposed, underwear on."),
    s(4, "inspection", "inspects the legs for wasting, fasciculations, deformity and scars", "No muscle wasting or fasciculations. No deformity. No scars.", 2),
    s(5, "gait", "assesses gait (or asks whether he can walk)", "Can only stand with support; stiff, scissoring gait with short steps."),
    s(6, "tone", "assesses tone (leg roll, knee lift) and checks for ankle clonus", "Tone increased in both legs (spastic). Sustained ankle clonus bilaterally.", 2),
    s(7, "power", "tests power in hip, knee and ankle movements on both sides", "Power 3/5 throughout both legs, slightly worse distally.", 3, true),
    s(8, "reflexes", "tests knee and ankle reflexes, with reinforcement if needed", "Knee and ankle reflexes brisk bilaterally.", 2),
    s(9, "plantars", "tests the plantar responses", "Both plantar responses extensor (upgoing).", 2),
    s(10, "coordination", "tests coordination (heel–shin)", "Heel–shin test limited by weakness; no ataxia out of proportion to weakness."),
    s(11, "light_touch_pinprick", "tests light touch and pinprick by dermatome, looking for a sensory level", "Reduced light touch and pinprick below the level of the umbilicus (sensory level at T10) on both sides.", 3),
    s(12, "proprioception", "tests joint position sense at the big toe", "Joint position sense impaired at both big toes."),
    s(13, "vibration", "tests vibration sense with a 128 Hz tuning fork", "Vibration sense absent at both ankles, reduced at the knees."),
    s(14, "spine", "examines the spine for deformity and tenderness", "Angular kyphosis (gibbus) at the thoracolumbar junction, tender on percussion.", 2),
    s(15, "close", "thanks the patient, covers them and cleans hands", "Patient thanked and covered."),
    s(16, "further_tests", "states further examination to complete (upper limbs, bladder function, anal tone and perianal sensation)", "Noted."),
  ],
  examinerQuestions: [
    { id: "present", question: "Please present your findings.", criterion: "Reports a spastic paraparesis (increased tone, clonus, weakness, brisk reflexes, extensor plantars) with a sensory level at about T10 and a thoracolumbar gibbus.", weight: 3 },
    { id: "diagnosis", question: "Where is the lesion, and what is the most likely cause?", criterion: "Thoracic spinal cord compression around T10 (upper motor neurone paraparesis with a sensory level), most likely spinal tuberculosis (Pott's disease) given the gibbus and back pain.", weight: 3 },
    { id: "investigations", question: "How would you investigate him?", criterion: "MRI of the spine (key; X-ray if MRI unavailable), ESR/CRP, chest X-ray, HIV test, and tissue/microbiological confirmation (e.g. GeneXpert or biopsy).", weight: 2 },
    { id: "management", question: "Outline the principles of management.", criterion: "Anti-TB therapy (prolonged course through the TB programme), spinal stabilisation and surgical decompression for neurological deficit/instability, bladder and pressure-area care, physiotherapy and rehabilitation. Doses not required.", weight: 2 },
  ],
  answerKey: "Spastic paraparesis: increased tone with bilateral ankle clonus, power 3/5, brisk knee and ankle reflexes, extensor plantars, sensory level at T10 with impaired proprioception and vibration, and a tender thoracolumbar gibbus. Diagnosis: thoracic cord compression, most likely Pott's disease (spinal TB).",
  idealSequence: `1. Clean hands, introduce yourself, **gain consent**, ask about pain; lie the patient down and expose both legs.
2. **Inspection** (wasting, fasciculations), then **gait** if safe.
3. **Tone** (and **clonus**) → **power** (hip, knee, ankle) → **reflexes** (knee, ankle) → **plantars** → coordination.
4. **Sensation**: light touch and pinprick by dermatome (**find the level**), proprioception, vibration.
5. **Examine the spine** (gibbus, tenderness).
6. Thank, cover, clean hands; complete with upper limbs, bladder function, anal tone and perianal sensation.`,
};

export const thyroid: OsceStation = {
  slug: "thyroid-examination",
  version: 1,
  title: "Thyroid (neck) examination",
  category: "examination",
  durationS: 8 * 60,
  readingS: 60,
  scenario: "Mrs Ngozi Eze, 32, has noticed a swelling in her neck, weight loss and palpitations over four months.",
  task: "Examine Mrs Eze's neck and assess her thyroid status. Describe each step as you do it. At the end, present your findings and answer the examiner's questions.",
  steps: [
    s(1, "hand_hygiene", "cleans hands", "Hands cleaned."),
    s(2, "intro_consent", "introduces self, confirms the patient and asks consent", "Mrs Eze agrees to be examined.", 1, true),
    s(3, "position_expose", "seats the patient and exposes the neck down to the clavicles", "Seated upright, neck exposed."),
    s(4, "general_inspection", "inspects generally (body habitus, restlessness, sweating, clothing)", "Thin, restless and fidgety; lightly dressed and sweating."),
    s(5, "neck_inspection", "inspects the neck from the front for swelling, scars and veins", "Diffuse, symmetrical swelling in the front of the neck; no scars; no dilated veins.", 2),
    s(6, "swallow_test", "asks the patient to swallow water and watches the swelling", "The swelling moves up on swallowing.", 3, true),
    s(7, "tongue_protrusion", "asks the patient to protrude the tongue", "The swelling does not move with tongue protrusion."),
    s(8, "palpation_behind", "palpates the thyroid from behind, including during swallowing", "Diffusely enlarged, smooth, soft-to-firm, non-tender goitre; both lobes and isthmus; no nodules; lower border palpable.", 3),
    s(9, "lymph_nodes", "palpates the cervical lymph nodes", "No cervical lymphadenopathy."),
    s(10, "trachea", "checks the position of the trachea", "Trachea central."),
    s(11, "percussion", "percusses over the sternum for retrosternal extension", "No retrosternal dullness."),
    s(12, "auscultation", "auscultates the thyroid for a bruit", "A soft bruit is heard over both lobes.", 2),
    s(13, "hands", "examines the hands (tremor, sweating, nails, palmar erythema)", "Fine tremor of the outstretched hands; warm, moist palms; onycholysis of the ring fingers."),
    s(14, "pulse", "assesses the pulse rate and rhythm", "Pulse 112/min, regular.", 2),
    s(15, "eyes", "examines the eyes (exophthalmos, lid retraction, lid lag, eye movements)", "Bilateral exophthalmos with lid retraction and lid lag; eye movements full; no diplopia.", 2),
    s(16, "proximal_myopathy_reflexes", "tests for proximal myopathy (stand from squatting/arms) and reflexes", "Mild difficulty rising from a squat; reflexes brisk."),
    s(17, "shins", "inspects the shins for pretibial myxoedema", "No pretibial myxoedema."),
    s(18, "close", "thanks the patient and cleans hands", "Patient thanked."),
    s(19, "further_tests", "states further steps (e.g. thyroid function tests, ultrasound, ECG)", "Noted."),
  ],
  examinerQuestions: [
    { id: "present", question: "Please present your findings.", criterion: "Key: a diffuse goitre that moves with swallowing (not with tongue protrusion), at least one sign of hyperthyroidism (e.g. tremor, tachycardia, warm sweaty palms) and at least one sign of thyroid eye disease (e.g. exophthalmos, lid lag). Optional: bruit, lid retraction, proximal myopathy.", weight: 3 },
    { id: "diagnosis", question: "What is your diagnosis?", criterion: "Graves' disease: diffuse toxic goitre with Graves' ophthalmopathy (thyrotoxicosis).", weight: 3 },
    { id: "investigations", question: "How would you confirm it?", criterion: "Key: thyroid function tests (TSH and free T4/T3) and TSH-receptor antibodies. Optional: expected results (suppressed TSH, raised T4/T3), thyroid ultrasound or uptake scan, ECG.", weight: 2 },
    { id: "management", question: "What are the treatment options?", criterion: "Key: symptom control with a beta-blocker AND the definitive options: antithyroid drugs (carbimazole or propylthiouracil), radioactive iodine and thyroidectomy (naming at least two of these three). Optional: agranulocytosis/sore-throat warning, radioiodine cautions (pregnancy, active eye disease), eye care. Doses not required.", weight: 2 },
  ],
  answerKey: "Diffuse, smooth, non-tender goitre moving with swallowing but not tongue protrusion, with a bruit; fine tremor, warm moist palms, onycholysis, sinus tachycardia 112/min, brisk reflexes, mild proximal myopathy; bilateral exophthalmos with lid retraction and lid lag. Diagnosis: Graves' disease with ophthalmopathy.",
  idealSequence: `1. Clean hands, introduce yourself, **gain consent**, sit the patient up and expose the neck.
2. General inspection, then **inspect the neck**: swelling, scars, veins.
3. **Swallow test** (moves with swallowing = thyroid), then **tongue protrusion** (thyroglossal cyst moves).
4. **Palpate from behind** (size, surface, consistency, tenderness, nodules, lower border) with swallowing; lymph nodes; trachea.
5. Percuss for retrosternal extension; **auscultate for a bruit**.
6. **Thyroid status**: hands (tremor, sweating), **pulse**, **eyes** (exophthalmos, lid retraction, lid lag, movements), proximal myopathy, reflexes, shins.
7. Thank, clean hands; state further tests (TFTs, antibodies, ultrasound, ECG).`,
};

export const groinHernia: OsceStation = {
  slug: "groin-hernia-examination",
  version: 1,
  title: "Groin (hernia) examination",
  category: "examination",
  durationS: 8 * 60,
  readingS: 60,
  scenario: "Mr Tunde Bakare, 45, a bricklayer, has noticed a swelling in his right groin for one year that goes away when he lies down.",
  task: "Examine Mr Bakare's groin. Describe each step as you do it. At the end, present your findings and answer the examiner's questions.",
  steps: [
    s(1, "hand_hygiene", "cleans hands", "Hands cleaned."),
    s(2, "intro_consent", "introduces self, confirms the patient, asks consent and offers a chaperone", "Mr Bakare agrees; a chaperone is present.", 1, true),
    s(3, "expose_standing", "exposes from umbilicus to knees and examines with the patient standing", "Standing, exposed from umbilicus to knees with dignity."),
    s(4, "inspect_both", "inspects both groins and the scrotum", "Right groin swelling about 5 cm extending towards the top of the scrotum; left groin normal; no scars.", 2),
    s(5, "cough_impulse", "asks the patient to cough and looks for an expansile impulse", "The swelling enlarges with a visible expansile cough impulse.", 2),
    s(6, "pubic_tubercle", "palpates the swelling and defines its relation to the pubic tubercle", "The swelling lies above and medial to the pubic tubercle (inguinal, not femoral).", 3, true),
    s(7, "get_above", "checks whether you can get above the swelling", "Cannot get above it (arises from the groin, not the scrotum).", 1),
    s(8, "palpate_characteristics", "palpates the swelling for size, consistency, tenderness and temperature", "Soft, non-tender, not warm; palpable cough impulse.", 1),
    s(9, "reduce", "asks the patient to reduce the swelling (or reduces it gently lying down)", "Lying down, the swelling reduces easily upwards and laterally.", 2),
    s(10, "deep_ring_occlusion", "occludes the deep ring at the midpoint of the inguinal ligament and asks the patient to cough", "With pressure over the deep ring, the hernia does not reappear on coughing; it reappears when pressure is released.", 3, true),
    s(11, "scrotum_testes", "examines the scrotum and both testes", "Both testes normal and palpable separately from the swelling."),
    s(12, "opposite_side", "examines the opposite groin", "No hernia on the left."),
    s(13, "abdomen_causes", "examines the abdomen and asks about causes of raised intra-abdominal pressure", "Abdomen soft, no masses; he reports heavy lifting and occasional constipation.", 1),
    s(14, "close", "thanks the patient, allows him to dress and cleans hands", "Patient thanked and dressed."),
    s(15, "further", "states further assessment (e.g. assess fitness for surgery; ultrasound only if diagnosis uncertain)", "Noted."),
  ],
  examinerQuestions: [
    { id: "present", question: "Please present your findings.", criterion: "Reports a reducible right groin swelling above and medial to the pubic tubercle with a cough impulse, controlled by deep-ring occlusion, extending towards the scrotum, testes normal.", weight: 3 },
    { id: "diagnosis", question: "What is your diagnosis, and how do you distinguish direct from indirect clinically?", criterion: "Right indirect inguinal hernia, reducible and uncomplicated. Indirect hernias are controlled by deep-ring occlusion, reduce upward and laterally and descend into the scrotum; direct hernias are not controlled by deep-ring pressure and bulge forward medially. Femoral hernias are below and lateral to the pubic tubercle.", weight: 3 },
    { id: "complications", question: "What complications can occur?", criterion: "Irreducibility (incarceration), intestinal obstruction, strangulation (ischaemia of contents).", weight: 2 },
    { id: "management", question: "How would you manage him?", criterion: "Elective repair (e.g. Lichtenstein tension-free mesh repair, or herniorrhaphy where mesh is unavailable), addressing risk factors (heavy lifting, constipation); urgent surgery if it becomes irreducible, painful or obstructed.", weight: 2 },
  ],
  answerKey: "Right groin swelling above and medial to the pubic tubercle with an expansile cough impulse, extending towards the scrotum, cannot get above it, reducible upward and laterally, controlled by deep-ring occlusion; testes normal; left side normal. Diagnosis: reducible, uncomplicated right indirect inguinal hernia.",
  idealSequence: `1. Clean hands, introduce yourself, **gain consent and offer a chaperone**; expose umbilicus to knees and **examine standing**.
2. **Inspect both groins and the scrotum**; ask him to **cough** (expansile impulse).
3. Palpate: **relation to the pubic tubercle** (above-medial = inguinal; below-lateral = femoral), can you get above it, characteristics.
4. **Reduce** it (lying down), then **occlude the deep ring** and ask him to cough (controlled = indirect).
5. Examine the **scrotum and testes** and the **opposite side**; abdomen and causes of raised pressure.
6. Thank, let him dress, clean hands; state further assessment.`,
};
