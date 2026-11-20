/**
 * SAMPLE lessons (status ai_draft): written to prove the learning loop end to end before AI
 * generation and source grounding exist. They contain no drug doses, page numbers or citations
 * and are shown with an "AI-drafted, not source-checked" label until reviewed against references.
 */
import type { ContentLesson } from "./types";

export const SAMPLE_LESSONS: ContentLesson[] = [
  /* ───────────────────────── Community Medicine: Screening ───────────────────────── */
  {
    topicSlug: "screening",
    intro: "Screening finds disease in people who feel well, so you can act before it harms them. Here's how to judge whether a screening test is any good.",
    sections: [
      {
        kind: "definition",
        title: "What screening is (and isn't)",
        body: `**Screening** is the systematic application of a test to people who have **no symptoms** of a disease, to sort them into those who probably have it and those who probably don't.

A positive screening test is **not a diagnosis**. People who screen positive need a **diagnostic test** to confirm or exclude the disease.

### When is screening worth doing? (Wilson & Jungner)
- The condition is an **important health problem**
- Its **natural history** is understood, with a recognisable **latent or early symptomatic stage**
- There is an **acceptable, effective treatment**, and treating early is better than treating late
- A **suitable test** exists: acceptable to the population, reasonably cheap and valid
- Facilities exist for **diagnosis and treatment** of those who screen positive
- Screening is a **continuing process**, not a one-off`,
        checkpoint: [
          {
            tier: 1,
            stem: "A woman with no symptoms has a positive cervical screening test. What is the correct next step?",
            options: [
              { text: "Confirm with a diagnostic test before labelling her as having disease", correct: true, rationale: "Screening only sorts people by probability; a positive result must be confirmed diagnostically." },
              { text: "Tell her she has cervical cancer", rationale: "A screening test is not a diagnosis. Many screen-positives do not have the disease." },
              { text: "Repeat the same screening test in 10 years", rationale: "A positive result needs prompt diagnostic follow-up, not routine rescreening." },
              { text: "No action: screening results are only for statistics", rationale: "Screening exists to lead to diagnosis and treatment for individuals." },
            ],
            explanation: "Screening separates apparently well people into 'probably has it' and 'probably doesn't'. Only a diagnostic test establishes disease.",
          },
          {
            tier: 2,
            stem: "Why is a recognisable latent (pre-symptomatic) stage essential before screening for a disease?",
            options: [
              { text: "Without it there is no window in which detection is earlier than the patient would present anyway", correct: true, rationale: "Screening only helps if it detects disease earlier than symptoms would, at a stage where treatment changes the outcome." },
              { text: "Because latent diseases are always infectious", rationale: "Latency is about the natural history, not infectivity." },
              { text: "So that the test can be cheaper", rationale: "Cost is a separate criterion; the latent stage is about timing." },
              { text: "Because only latent diseases have treatments", rationale: "Many symptomatic diseases have treatments; the point is earlier detection." },
            ],
            explanation: "The whole value of screening is finding disease earlier than it would otherwise present, at a point where earlier treatment improves outcome. No detectable pre-symptomatic stage means no benefit.",
          },
          {
            tier: 2,
            stem: "A disease is common and serious, and a cheap accurate test exists, but early treatment gives the same outcome as late treatment. Should a screening programme be started?",
            options: [
              { text: "No: early detection must lead to better outcomes, otherwise screening only adds cost, anxiety and overdiagnosis", correct: true, rationale: "If earlier treatment isn't better, screening only lengthens the time people know they are ill." },
              { text: "Yes: any serious common disease should be screened for", rationale: "Being serious and common is not enough; earlier treatment must improve outcomes." },
              { text: "Yes, if the test is cheap", rationale: "Cost alone doesn't justify screening without health benefit." },
              { text: "Only in hospitals", rationale: "The setting doesn't fix the lack of benefit from early treatment." },
            ],
            explanation: "Wilson and Jungner require effective treatment where early treatment beats late treatment. Without that, screening causes harm (anxiety, overdiagnosis) for no gain.",
          },
        ],
      },
      {
        kind: "validity",
        title: "Validity: sensitivity and specificity",
        body: `Compare the screening test with a **gold standard** in a 2×2 table:

- **True positives (a)**: disease present, test positive
- **False positives (b)**: no disease, test positive
- **False negatives (c)**: disease present, test negative
- **True negatives (d)**: no disease, test negative

**Sensitivity** = a / (a + c): the proportion of people **with** the disease whom the test correctly picks up.
**Specificity** = d / (b + d): the proportion of people **without** the disease whom the test correctly clears.

### How to remember which matters when
- A highly **sensitive** test rarely misses disease, so a **negative** result helps **rule out** ("SnNout").
- A highly **specific** test rarely flags healthy people, so a **positive** result helps **rule in** ("SpPin").
- Screening programmes usually favour **high sensitivity** (don't miss cases), accepting more false positives that the diagnostic test then sorts out.

Sensitivity and specificity are properties of the **test**. They do not change with how common the disease is.`,
        checkpoint: [
          {
            tier: 1,
            stem: "Of 100 people who truly have a disease, a test is positive in 90. What is the test's sensitivity?",
            options: [
              { text: "90%", correct: true, rationale: "Sensitivity = true positives ÷ all with disease = 90 ÷ 100." },
              { text: "10%", rationale: "10% is the false-negative proportion (1 − sensitivity)." },
              { text: "It can't be calculated without the number of healthy people", rationale: "Sensitivity uses only people who have the disease." },
              { text: "It depends on the prevalence", rationale: "Sensitivity does not depend on prevalence." },
            ],
            explanation: "Sensitivity is calculated only within the diseased group: a / (a + c).",
          },
          {
            tier: 2,
            stem: "Why do screening programmes usually prefer a highly sensitive test, even if it produces more false positives?",
            options: [
              { text: "Missing a case is costly, and false positives are sorted out by the confirmatory diagnostic test", correct: true, rationale: "A sensitive first-line test misses few cases; specificity is then provided by the diagnostic step." },
              { text: "Sensitive tests are always cheaper", rationale: "Cost isn't what defines sensitivity." },
              { text: "False positives do no harm", rationale: "They do cause harm (anxiety, unnecessary tests), which is why confirmation matters." },
              { text: "Specificity is irrelevant in screening", rationale: "It matters, but the main aim at the screening step is not to miss cases." },
            ],
            explanation: "Screening is a sieve: catch nearly everyone with disease first (high sensitivity), then confirm with a more specific diagnostic test.",
          },
          {
            tier: 2,
            stem: "A test has 99% specificity. A patient tests positive. Which statement best explains why this is useful?",
            options: [
              { text: "Very few people without the disease test positive, so a positive result helps rule the disease in", correct: true, rationale: "SpPin: high specificity means few false positives, so a positive is meaningful." },
              { text: "It means 99% of positive results are true positives", rationale: "That is the positive predictive value, which also depends on prevalence." },
              { text: "A negative result rules the disease out", rationale: "Ruling out depends on high sensitivity (SnNout)." },
              { text: "Specificity tells you how many cases the test misses", rationale: "Missed cases relate to sensitivity." },
            ],
            explanation: "Specificity is about the disease-free group. When it is high, false positives are rare, so a positive result points towards disease. Don't confuse it with PPV.",
          },
        ],
      },
      {
        kind: "predictive-values",
        title: "Predictive values and why prevalence matters",
        body: `Patients and clinicians want to know: **given this result, how likely is disease?**

- **Positive predictive value (PPV)** = a / (a + b): of those who test positive, the proportion who truly have the disease.
- **Negative predictive value (NPV)** = d / (c + d): of those who test negative, the proportion who are truly disease-free.

### The key exam point
Predictive values **depend on prevalence**. With the same test:
- In a **low-prevalence** population (e.g. screening the general public), **PPV falls**: most positives are false positives.
- In a **high-prevalence** group (e.g. a referral clinic), **PPV rises**.

That is why screening is often targeted at **high-risk groups**: it raises the PPV and makes the programme more efficient.`,
        checkpoint: [
          {
            tier: 1,
            stem: "Which measure changes when the same test is used in a population with a lower prevalence of disease?",
            options: [
              { text: "Positive predictive value", correct: true, rationale: "PPV falls as prevalence falls." },
              { text: "Sensitivity", rationale: "Sensitivity is a property of the test and doesn't change with prevalence." },
              { text: "Specificity", rationale: "Specificity is a property of the test and doesn't change with prevalence." },
              { text: "None of them", rationale: "Predictive values do change with prevalence." },
            ],
            explanation: "Sensitivity and specificity stay fixed; predictive values move with prevalence.",
          },
          {
            tier: 2,
            stem: "Why does PPV fall when a test is used to screen a low-prevalence population?",
            options: [
              { text: "There are so many healthy people that even a small false-positive rate produces more false positives than true positives", correct: true, rationale: "False positives come from the large healthy group, true positives from the small diseased group." },
              { text: "The test becomes less sensitive in healthy people", rationale: "Sensitivity doesn't change; it's the mix of people that changes." },
              { text: "Laboratories make more errors with more samples", rationale: "Lab error isn't the mechanism." },
              { text: "Low prevalence makes the disease milder", rationale: "Prevalence doesn't change severity." },
            ],
            explanation: "PPV = true positives ÷ all positives. When disease is rare, the false positives from the huge healthy group swamp the few true positives.",
          },
          {
            tier: 3,
            stem: "A state plans hepatitis B screening. Which strategy will give the highest positive predictive value with the same test?",
            options: [
              { text: "Target groups with higher prevalence, such as antenatal attendees or household contacts of known carriers", correct: true, rationale: "Higher prevalence raises PPV for the same test." },
              { text: "Screen everyone at random", rationale: "Random population screening has the lowest prevalence, so the lowest PPV." },
              { text: "Use the same test twice in low-risk adults", rationale: "Repeating a test doesn't change the prevalence of the screened group." },
              { text: "Screen only people who have already been vaccinated", rationale: "This group has a lower prevalence, which lowers PPV." },
            ],
            explanation: "Targeting high-risk groups raises prevalence in the screened population, which raises PPV and makes the programme more efficient.",
          },
        ],
      },
      {
        kind: "pitfalls",
        title: "Biases that make screening look better than it is",
        body: `When judging whether screening **saves lives**, watch for three classic biases:

- **Lead-time bias**: screening diagnoses disease earlier, so survival *measured from diagnosis* looks longer even if the person dies at the same time.
- **Length-time bias**: slow-growing disease spends longer in the detectable pre-symptomatic phase, so screening preferentially finds the **less aggressive** cases, which do well anyway.
- **Overdiagnosis**: screening finds disease that would **never** have caused harm in the person's lifetime, exposing them to unnecessary treatment.

### The fair test
The way to know if screening works is a **randomised controlled trial** comparing **mortality** (deaths per population) in screened and unscreened groups, not survival time after diagnosis.`,
        checkpoint: [
          {
            tier: 1,
            stem: "Screening detects a cancer 2 years earlier, but the patient dies on the same day they would have without screening. Survival from diagnosis appears 2 years longer. This is:",
            options: [
              { text: "Lead-time bias", correct: true, rationale: "Earlier diagnosis inflates survival-from-diagnosis without changing the time of death." },
              { text: "Length-time bias", rationale: "Length-time bias is about preferentially detecting slow-growing disease." },
              { text: "Overdiagnosis", rationale: "Overdiagnosis is detecting disease that would never cause harm." },
              { text: "Selection bias in the laboratory", rationale: "This isn't a laboratory issue." },
            ],
            explanation: "Lead time is the interval by which screening moves diagnosis earlier. It lengthens apparent survival without benefit.",
          },
          {
            tier: 2,
            stem: "Why is comparing mortality rates between screened and unscreened groups better than comparing survival after diagnosis?",
            options: [
              { text: "Mortality isn't inflated by earlier diagnosis or by detecting slow-growing cases, so it shows the real effect", correct: true, rationale: "Lead-time and length-time bias distort survival-from-diagnosis, not population mortality." },
              { text: "Mortality data are cheaper to collect", rationale: "Cost isn't the reason; bias is." },
              { text: "Survival can't be measured in screened people", rationale: "It can, but it is biased." },
              { text: "Mortality includes all diseases", rationale: "Disease-specific mortality is usually what's compared." },
            ],
            explanation: "Population mortality in an RCT is immune to the biases that make survival-from-diagnosis look better after screening.",
          },
          {
            tier: 2,
            stem: "Why does screening tend to detect slower-growing tumours more often than aggressive ones?",
            options: [
              { text: "Slow tumours spend longer in the detectable pre-symptomatic phase, so a periodic screen is more likely to catch them", correct: true, rationale: "This is length-time bias." },
              { text: "Aggressive tumours are invisible to all tests", rationale: "They are detectable, but they move quickly to symptoms between screens." },
              { text: "Slow tumours are more common in screened people", rationale: "It's about the detection window, not who gets screened." },
              { text: "Screening tests are designed to ignore aggressive tumours", rationale: "No test is designed that way." },
            ],
            explanation: "Length-time bias: a long pre-symptomatic window means more chances to be caught by a screen, so screen-detected cases skew towards better prognosis.",
          },
        ],
      },
    ],
    flashcards: [
      { front: "Sensitivity formula", back: "True positives ÷ (true positives + false negatives): a / (a + c)" },
      { front: "Specificity formula", back: "True negatives ÷ (true negatives + false positives): d / (b + d)" },
      { front: "SnNout and SpPin", back: "High Sensitivity: a Negative rules OUT. High Specificity: a Positive rules IN." },
      { front: "What happens to PPV when prevalence falls?", back: "PPV falls (and NPV rises); sensitivity and specificity don't change." },
      { front: "Lead-time bias", back: "Earlier diagnosis lengthens survival-from-diagnosis without delaying death." },
    ],
    boss: [
      {
        tier: 3,
        stem: "A new rapid test for a disease has sensitivity 95% and specificity 90%. It is used to screen 10,000 adults where prevalence is 1%. Roughly how many of the positive results are true positives?",
        options: [
          { text: "About 1 in 11 (≈ 95 true positives vs ≈ 990 false positives)", correct: true, rationale: "100 diseased × 95% = 95 TP; 9,900 healthy × 10% = 990 FP. PPV ≈ 95 ÷ 1,085 ≈ 9%." },
          { text: "About 95%", rationale: "That is the sensitivity, not the PPV." },
          { text: "About 90%", rationale: "That is the specificity, not the PPV." },
          { text: "About half", rationale: "Work through the 2×2 table: false positives far outnumber true positives." },
        ],
        explanation: "At 1% prevalence, false positives from the large healthy group dominate. This is why low-prevalence screening needs confirmatory testing.",
        difficulty: 4,
      },
    ],
  },

  /* ───────────────────────── Medicine: Heart failure ───────────────────────── */
  {
    topicSlug: "heart-failure",
    intro: "Heart failure is a syndrome, not a single disease: the heart can't pump enough to meet the body's needs at normal filling pressures. Let's build it from mechanism to management.",
    sections: [
      {
        kind: "definition",
        title: "Definition and classification",
        body: `**Heart failure** is a clinical syndrome of symptoms (breathlessness, fatigue, ankle swelling) and signs (raised JVP, crackles, oedema) caused by a structural or functional cardiac abnormality, resulting in reduced cardiac output and/or raised intracardiac pressures.

### By ejection fraction (EF)
- **HFrEF** (reduced): EF **≤ 40%**
- **HFmrEF** (mildly reduced): EF **41–49%**
- **HFpEF** (preserved): EF **≥ 50%**, with evidence of raised filling pressures or structural change

### By symptoms: NYHA class
- **I**: no limitation of ordinary activity
- **II**: slight limitation; ordinary activity causes symptoms
- **III**: marked limitation; less than ordinary activity causes symptoms
- **IV**: symptoms at rest`,
        checkpoint: [
          {
            tier: 1,
            stem: "An echocardiogram shows an ejection fraction of 35% in a breathless patient with oedema. This is:",
            options: [
              { text: "Heart failure with reduced ejection fraction (HFrEF)", correct: true, rationale: "EF ≤ 40% defines HFrEF." },
              { text: "Heart failure with preserved ejection fraction", rationale: "HFpEF requires EF ≥ 50%." },
              { text: "Heart failure with mildly reduced ejection fraction", rationale: "HFmrEF is EF 41–49%." },
              { text: "Not heart failure, because EF is above 30%", rationale: "There is no 30% threshold for the diagnosis." },
            ],
            explanation: "HFrEF ≤ 40%, HFmrEF 41–49%, HFpEF ≥ 50%. The class guides which treatments are proven to improve survival.",
          },
          {
            tier: 2,
            stem: "Why can a patient have heart failure with a normal (preserved) ejection fraction?",
            options: [
              { text: "A stiff ventricle fills poorly, so filling pressures rise and back up into the lungs even though it empties normally", correct: true, rationale: "HFpEF is largely a problem of relaxation and filling (diastolic dysfunction)." },
              { text: "Ejection fraction measurements are always wrong in heart failure", rationale: "EF is valid; the problem in HFpEF lies in filling." },
              { text: "Because the right ventricle is always the cause", rationale: "HFpEF is usually a left-ventricular filling problem." },
              { text: "Because the patient is not really in heart failure", rationale: "HFpEF is genuine heart failure with real symptoms and outcomes." },
            ],
            explanation: "Ejection fraction measures emptying. In HFpEF the ventricle empties well but relaxes and fills poorly, so pressures rise, causing congestion.",
          },
          {
            tier: 1,
            stem: "A patient becomes breathless walking to the toilet but is comfortable at rest. NYHA class?",
            options: [
              { text: "Class III", correct: true, rationale: "Less than ordinary activity causes symptoms, with comfort at rest." },
              { text: "Class I", rationale: "Class I has no limitation." },
              { text: "Class II", rationale: "Class II is symptoms with ordinary activity only." },
              { text: "Class IV", rationale: "Class IV includes symptoms at rest." },
            ],
            explanation: "NYHA III = marked limitation: symptoms with less-than-ordinary activity, but comfortable at rest.",
          },
        ],
      },
      {
        kind: "pathophysiology",
        title: "Why it gets worse: neurohormonal activation",
        body: `When cardiac output falls, the body "thinks" it is losing blood volume and switches on compensations that help in the short term but **harm the heart in the long term**:

- **Sympathetic activation**: faster heart rate and vasoconstriction; long term this is toxic to myocytes and raises afterload.
- **Renin–angiotensin–aldosterone system (RAAS)**: angiotensin II constricts vessels; aldosterone retains salt and water, worsening congestion and driving **fibrosis**.
- **Remodelling**: the ventricle dilates and changes shape, which reduces efficiency further.

This is a **vicious cycle**, and it explains the treatment: the drugs that **prolong life in HFrEF** are those that **block these systems** (RAAS blockade, beta-blockers, mineralocorticoid receptor antagonists), plus SGLT2 inhibitors.

**Natriuretic peptides** (BNP, NT-proBNP) are released when the ventricles are stretched, which is why they are useful in diagnosis.`,
        checkpoint: [
          {
            tier: 2,
            stem: "Why does activation of the renin–angiotensin–aldosterone system worsen heart failure over time?",
            options: [
              { text: "It retains salt and water and constricts vessels, increasing congestion and afterload, and promotes myocardial fibrosis", correct: true, rationale: "Short-term compensation becomes long-term harm." },
              { text: "It directly lowers blood pressure, starving the heart", rationale: "RAAS raises, not lowers, vascular tone." },
              { text: "It causes the kidneys to lose too much sodium", rationale: "Aldosterone retains sodium." },
              { text: "It has no role; heart failure is purely mechanical", rationale: "Neurohormonal activation is central to progression." },
            ],
            explanation: "RAAS activation increases preload (fluid retention) and afterload (vasoconstriction) and drives remodelling, which is why blocking it improves survival in HFrEF.",
          },
          {
            tier: 1,
            stem: "BNP is released mainly in response to:",
            options: [
              { text: "Stretch of the ventricular wall", correct: true, rationale: "Raised wall stress releases natriuretic peptides." },
              { text: "Low blood glucose", rationale: "Unrelated to glucose." },
              { text: "Kidney infection", rationale: "Not the trigger, although renal impairment can raise levels." },
              { text: "Liver damage", rationale: "Not the trigger." },
            ],
            explanation: "Natriuretic peptides rise with ventricular stretch. A normal level makes heart failure unlikely.",
          },
          {
            tier: 2,
            stem: "Why do beta-blockers improve survival in HFrEF even though they reduce heart rate and contractility in the short term?",
            options: [
              { text: "They block chronic sympathetic over-activation, which is toxic to myocytes and drives remodelling", correct: true, rationale: "Long-term benefit comes from protecting the myocardium from catecholamine toxicity." },
              { text: "They increase contractility immediately", rationale: "Beta-blockers reduce contractility initially, which is why they're started low and increased slowly." },
              { text: "They are diuretics", rationale: "They don't remove fluid." },
              { text: "They are only used for arrhythmias", rationale: "They are a core prognostic therapy in HFrEF." },
            ],
            explanation: "This is a classic exam 'why': chronic sympathetic drive harms the failing heart, and blocking it reverses remodelling and improves survival.",
          },
        ],
      },
      {
        kind: "presentation",
        title: "Causes and clinical presentation",
        body: `### Common causes (think locally)
- **Hypertension**: the leading cause of heart failure in sub-Saharan Africa, including Nigeria
- **Rheumatic heart disease** (valve disease), especially in younger patients
- **Cardiomyopathies**, including **peripartum cardiomyopathy**
- **Ischaemic heart disease** (increasingly common)
- **Endomyocardial fibrosis**, pericardial disease, anaemia and thyrotoxicosis as contributors

### Symptoms
- **Breathlessness** on exertion, **orthopnoea** (breathless lying flat) and **paroxysmal nocturnal dyspnoea** (waking breathless)
- Fatigue, reduced exercise tolerance, ankle swelling

### Signs
- **Raised JVP**, displaced apex beat, **third heart sound (S3)**
- Bibasal **crackles**, pleural effusions
- **Pitting oedema** of ankles or sacrum, hepatomegaly, ascites`,
        checkpoint: [
          {
            tier: 1,
            stem: "In Nigeria, the most common underlying cause of heart failure in adults is:",
            options: [
              { text: "Hypertension", correct: true, rationale: "Hypertensive heart disease is the leading cause in sub-Saharan Africa." },
              { text: "Ischaemic heart disease", rationale: "Rising, but not the leading cause in this setting." },
              { text: "Congenital heart disease", rationale: "An important but less common cause in adults." },
              { text: "Thyrotoxicosis", rationale: "A contributor, not the commonest cause." },
            ],
            explanation: "Poorly controlled hypertension is the commonest cause locally, which is why BP control is heart-failure prevention.",
          },
          {
            tier: 2,
            stem: "Why does lying flat (orthopnoea) make a patient with left heart failure more breathless?",
            options: [
              { text: "Lying flat returns more venous blood to the heart, raising pulmonary venous pressure in a ventricle that can't handle the extra load", correct: true, rationale: "Increased preload goes straight into pulmonary congestion." },
              { text: "The diaphragm is paralysed when lying down", rationale: "The diaphragm works, though abdominal contents shift slightly." },
              { text: "Oxygen levels in room air fall at night", rationale: "Room-air oxygen doesn't change." },
              { text: "Patients are anxious at night", rationale: "Anxiety isn't the mechanism." },
            ],
            explanation: "Supine posture increases venous return (preload). A failing left ventricle can't pump it on, so pulmonary capillary pressure rises and fluid enters the lungs.",
          },
          {
            tier: 3,
            stem: "A 32-year-old woman, 3 weeks after delivery, presents with breathlessness, orthopnoea, a raised JVP and bibasal crackles. No previous heart disease. The most likely diagnosis to consider first is:",
            options: [
              { text: "Peripartum cardiomyopathy", correct: true, rationale: "New heart failure in late pregnancy or the months after delivery, with no other cause." },
              { text: "Asthma", rationale: "Raised JVP and crackles point to cardiac congestion, not asthma." },
              { text: "Anaemia alone", rationale: "Anaemia can worsen symptoms but doesn't explain these congestive signs alone." },
              { text: "Pneumonia", rationale: "Orthopnoea and raised JVP indicate heart failure." },
            ],
            explanation: "Peripartum cardiomyopathy is an important cause in Nigeria: new LV systolic dysfunction towards the end of pregnancy or in the months after delivery. Confirm with echocardiography.",
          },
        ],
      },
      {
        kind: "investigations",
        title: "Investigations",
        body: `- **Natriuretic peptide (BNP / NT-proBNP)**: a **normal** level makes heart failure **unlikely** (good rule-out test).
- **ECG**: rarely normal in heart failure; look for LVH, previous infarction, arrhythmias such as AF.
- **Chest X-ray** (ABCDE of heart failure): **A**lveolar oedema (bat's wings), Kerley **B** lines, **C**ardiomegaly, **D**ilated upper-lobe vessels, pleural **E**ffusions.
- **Echocardiography**: the **key** test. It confirms the diagnosis, measures EF and shows the cause (valves, wall motion, pericardium).
- **Bloods**: FBC (anaemia), urea and electrolytes (baseline before treatment), thyroid function, glucose and lipids.`,
        checkpoint: [
          {
            tier: 1,
            stem: "Which investigation confirms heart failure and measures the ejection fraction?",
            options: [
              { text: "Echocardiography", correct: true, rationale: "Echo is the key test for structure, function and EF." },
              { text: "Chest X-ray", rationale: "It supports the diagnosis but can't measure EF." },
              { text: "ECG", rationale: "Useful, but it can't measure EF." },
              { text: "Full blood count", rationale: "Looks for anaemia as a contributor, not the diagnosis itself." },
            ],
            explanation: "Echo is central: it confirms the diagnosis, classifies by EF and often reveals the cause.",
          },
          {
            tier: 2,
            stem: "Why is a normal natriuretic peptide level useful when assessing a breathless patient?",
            options: [
              { text: "Ventricular stretch raises it, so a normal level makes heart failure unlikely: a good rule-out test", correct: true, rationale: "High sensitivity means a normal value effectively excludes HF." },
              { text: "A normal level confirms the patient has heart failure", rationale: "A normal level argues against heart failure." },
              { text: "It measures the ejection fraction", rationale: "Natriuretic peptides don't measure EF." },
              { text: "It is only useful in children", rationale: "It's used in adults routinely." },
            ],
            explanation: "Natriuretic peptides are sensitive: when normal, look for another cause of breathlessness.",
          },
          {
            tier: 1,
            stem: "Kerley B lines on a chest X-ray represent:",
            options: [
              { text: "Fluid in the interlobular septa (interstitial oedema)", correct: true, rationale: "Short horizontal lines at the lung periphery." },
              { text: "Collapsed lung", rationale: "Not a feature of collapse." },
              { text: "Calcified lymph nodes", rationale: "Not lymph nodes." },
              { text: "Normal blood vessels", rationale: "They indicate interstitial oedema." },
            ],
            explanation: "Kerley B lines are thickened interlobular septa from interstitial oedema: part of the ABCDE of heart failure on CXR.",
          },
        ],
      },
      {
        kind: "management",
        title: "Management principles",
        body: `### Acute pulmonary oedema (an emergency)
- **Sit the patient up**; give **oxygen if hypoxic**
- **IV loop diuretic** to offload fluid
- **Nitrates** if blood pressure allows, to reduce preload
- Treat the **trigger** (e.g. uncontrolled hypertension, arrhythmia, infection, ischaemia) and monitor urine output, electrolytes and renal function

### Chronic HFrEF: two different jobs
- **Symptom relief**: **loop diuretics** relieve congestion but have **not** been shown to prolong life.
- **Prognosis ("the pillars")**: drugs that **improve survival** in HFrEF are RAAS blockade (ACE inhibitor, ARB or ARNI), an evidence-based **beta-blocker**, a **mineralocorticoid receptor antagonist** and an **SGLT2 inhibitor**. Each is started low and titrated, with monitoring of **potassium and renal function**.

### Always
- Treat the cause (control BP, assess valves), stop drugs that worsen HF (e.g. NSAIDs), counsel on salt and fluid, daily weights, and vaccinations.

*Doses are deliberately not given here. Use the Nigerian Standard Treatment Guidelines, the BNF or your hospital protocol.*`,
        checkpoint: [
          {
            tier: 2,
            stem: "Why are loop diuretics essential in congested heart failure even though they don't improve survival?",
            options: [
              { text: "They remove excess fluid, relieving breathlessness and oedema, but they don't reverse the neurohormonal process that drives progression", correct: true, rationale: "Symptom relief versus prognosis is a classic exam distinction." },
              { text: "They are the main drug that prolongs life in HFrEF", rationale: "Prognostic benefit comes from the pillars, not loop diuretics." },
              { text: "They block the RAAS", rationale: "Loop diuretics actually activate the RAAS." },
              { text: "They are only used in HFpEF", rationale: "They're used for congestion in any type of heart failure." },
            ],
            explanation: "Loop diuretics treat congestion (symptoms). The drugs that block neurohormonal activation are the ones that improve survival.",
          },
          {
            tier: 3,
            stem: "A man with known HFrEF arrives severely breathless, sitting forward, with crackles to the mid-zones, SpO₂ 86% and BP 170/100. Which first steps are most appropriate?",
            options: [
              { text: "Sit him up, give oxygen, give an IV loop diuretic and consider nitrates since BP is high; look for the trigger", correct: true, rationale: "This is acute pulmonary oedema with hypoxia and hypertension." },
              { text: "Lie him flat and give IV fluids", rationale: "Lying flat and fluids worsen pulmonary oedema." },
              { text: "Start a beta-blocker at a high dose immediately", rationale: "Beta-blockers aren't started in acute decompensated failure." },
              { text: "Discharge with oral diuretics", rationale: "He's hypoxic and needs emergency treatment." },
            ],
            explanation: "Acute pulmonary oedema: posture, oxygen if hypoxic, IV loop diuretic, nitrates if BP allows, then find and treat the trigger.",
          },
          {
            tier: 1,
            stem: "Which drug class should generally be avoided because it worsens heart failure through salt and water retention?",
            options: [
              { text: "NSAIDs", correct: true, rationale: "NSAIDs cause sodium and water retention and can precipitate decompensation." },
              { text: "Loop diuretics", rationale: "These relieve congestion." },
              { text: "SGLT2 inhibitors", rationale: "These are part of prognostic therapy." },
              { text: "Mineralocorticoid receptor antagonists", rationale: "These improve survival in HFrEF." },
            ],
            explanation: "NSAIDs are a common, avoidable trigger of decompensation. Always check the drug history.",
          },
        ],
      },
    ],
    flashcards: [
      { front: "EF cut-offs: HFrEF, HFmrEF, HFpEF", back: "HFrEF ≤ 40% · HFmrEF 41–49% · HFpEF ≥ 50%" },
      { front: "ABCDE of heart failure on chest X-ray", back: "Alveolar oedema, Kerley B lines, Cardiomegaly, Dilated upper-lobe vessels, pleural Effusions" },
      { front: "Commonest cause of heart failure in Nigeria", back: "Hypertension" },
      { front: "Do loop diuretics improve survival in HFrEF?", back: "No. They relieve congestion (symptoms); the prognostic pillars improve survival." },
      { front: "The four prognostic pillars in HFrEF", back: "RAAS blockade (ACEi/ARB/ARNI), beta-blocker, MRA, SGLT2 inhibitor" },
    ],
    boss: [
      {
        tier: 3,
        stem: "A 58-year-old hypertensive man has 3 months of exertional breathlessness, orthopnoea and ankle swelling. JVP is raised; there are bibasal crackles. Which plan is best?",
        options: [
          { text: "Natriuretic peptide and ECG, echo to confirm and classify, then treat congestion and start prognostic therapy if HFrEF, while controlling BP", correct: true, rationale: "Confirm, classify, find the cause, relieve congestion and treat for prognosis." },
          { text: "Prescribe a loop diuretic only and review in a year", rationale: "Diuretics alone don't improve survival, and there's no workup of the cause." },
          { text: "Chest X-ray only; if normal, reassure", rationale: "A normal CXR doesn't exclude HF; echo is key." },
          { text: "Refer for urgent surgery", rationale: "Nothing here indicates surgery." },
        ],
        explanation: "Approach: confirm (BNP, echo), classify by EF, find the cause (here hypertension), relieve congestion and start the prognostic pillars for HFrEF.",
        difficulty: 4,
      },
    ],
  },

  /* ───────────────────────── Surgery: Acute appendicitis ───────────────────────── */
  {
    topicSlug: "appendicitis",
    intro: "Appendicitis is the commonest surgical emergency of the abdomen. Learn why the pain moves, how to examine for it, and what not to miss.",
    sections: [
      {
        kind: "pathophysiology",
        title: "Why it happens, and why the pain moves",
        body: `**Obstruction of the appendix lumen** starts the process, by a **faecolith** or, in children and young adults, **lymphoid hyperplasia**.

1. Mucus builds up, the appendix **distends** and bacteria multiply.
2. Rising pressure compresses veins, then arteries, causing **ischaemia**.
3. Untreated, the wall becomes **gangrenous** and can **perforate**, causing localised abscess or generalised peritonitis.

### Why the pain moves (a favourite exam question)
- **Early**: distension of the appendix stimulates **visceral** afferents, which enter the cord at about **T10** (midgut). Visceral pain is poorly localised, so it is felt **around the umbilicus**.
- **Later**: inflammation reaches the **parietal peritoneum**, which has **somatic** innervation. Somatic pain is precisely localised, so it **shifts to the right iliac fossa** (around **McBurney's point**).`,
        checkpoint: [
          {
            tier: 2,
            stem: "Why does appendicitis pain typically begin around the umbilicus before moving to the right iliac fossa?",
            options: [
              { text: "Early visceral pain is referred to the T10 dermatome; later, inflamed parietal peritoneum gives well-localised somatic pain", correct: true, rationale: "The shift reflects visceral → somatic innervation." },
              { text: "The appendix physically moves during the illness", rationale: "The appendix doesn't migrate." },
              { text: "The patient misreports where the pain is", rationale: "The pattern is real and explained by innervation." },
              { text: "Gas in the colon moves the pain", rationale: "Gas isn't the mechanism." },
            ],
            explanation: "Visceral afferents from the midgut enter at about T10 (periumbilical). When the parietal peritoneum is involved, somatic nerves localise the pain to the RIF.",
          },
          {
            tier: 1,
            stem: "The commonest cause of appendiceal obstruction in children and young adults is:",
            options: [
              { text: "Lymphoid hyperplasia", correct: true, rationale: "Lymphoid tissue is abundant in the young appendix." },
              { text: "Carcinoid tumour", rationale: "Rare." },
              { text: "Foreign body", rationale: "Uncommon." },
              { text: "Volvulus", rationale: "Not a cause of appendiceal obstruction." },
            ],
            explanation: "In the young, lymphoid hyperplasia (often after viral illness) is common; in adults a faecolith is classic.",
          },
          {
            tier: 2,
            stem: "Why does delay in treating appendicitis increase the risk of perforation?",
            options: [
              { text: "Rising intraluminal pressure progressively compromises blood supply, leading to gangrene of the wall", correct: true, rationale: "Obstruction → distension → ischaemia → gangrene → perforation." },
              { text: "Antibiotics given early cause perforation", rationale: "Antibiotics don't cause perforation." },
              { text: "The appendix grows longer with time", rationale: "Length isn't the issue." },
              { text: "Perforation risk is unrelated to time", rationale: "Risk rises with time from onset." },
            ],
            explanation: "The obstructed appendix becomes ischaemic as pressure rises, which is why timely diagnosis matters.",
          },
        ],
      },
      {
        kind: "presentation",
        title: "Clinical features and examination",
        body: `### Typical history
- **Periumbilical pain migrating to the right iliac fossa**
- **Anorexia** (very common; its absence makes appendicitis less likely), nausea, sometimes vomiting *after* the pain starts
- Low-grade fever

### Examination
- Tenderness and guarding at **McBurney's point** (one-third of the way from the anterior superior iliac spine to the umbilicus)
- **Rebound tenderness** or pain on coughing (peritoneal irritation)
- **Rovsing's sign**: pressing the left iliac fossa causes pain in the right iliac fossa
- **Psoas sign**: pain on extending the right hip (retrocaecal appendix)
- **Obturator sign**: pain on internally rotating the flexed right hip (pelvic appendix)

### Scoring
The **Alvarado score** combines symptoms, signs and the white cell count to estimate probability. It helps decide who needs imaging, observation or surgery.`,
        checkpoint: [
          {
            tier: 1,
            stem: "McBurney's point lies:",
            options: [
              { text: "One-third of the way from the right anterior superior iliac spine to the umbilicus", correct: true, rationale: "Classic surface marking of the appendix base." },
              { text: "At the umbilicus", rationale: "Early pain is periumbilical, but McBurney's point is in the RIF." },
              { text: "Midway between the xiphisternum and umbilicus", rationale: "That's the epigastrium." },
              { text: "In the left iliac fossa", rationale: "That's where you press for Rovsing's sign." },
            ],
            explanation: "McBurney's point: one-third from the ASIS to the umbilicus.",
          },
          {
            tier: 2,
            stem: "Why might a patient with a retrocaecal appendix have a positive psoas sign but little anterior abdominal tenderness?",
            options: [
              { text: "The inflamed appendix lies against the psoas behind the caecum, so stretching psoas hurts while the anterior peritoneum is less irritated", correct: true, rationale: "Signs depend on where the appendix lies." },
              { text: "Retrocaecal appendicitis is painless", rationale: "It hurts; the pattern differs." },
              { text: "The psoas sign tests the bladder", rationale: "It tests irritation of the psoas muscle." },
              { text: "It means the appendix has already been removed", rationale: "No." },
            ],
            explanation: "The position of the appendix changes the signs: retrocaecal → psoas sign, pelvic → obturator sign and rectal tenderness.",
          },
          {
            tier: 1,
            stem: "Pressing in the left iliac fossa causes pain in the right iliac fossa. This is:",
            options: [
              { text: "Rovsing's sign", correct: true, rationale: "Classic sign of right iliac fossa peritoneal irritation." },
              { text: "Murphy's sign", rationale: "Murphy's sign is for cholecystitis." },
              { text: "Psoas sign", rationale: "That's pain on hip extension." },
              { text: "Cullen's sign", rationale: "That's periumbilical bruising (e.g. pancreatitis)." },
            ],
            explanation: "Rovsing's sign supports appendicitis.",
          },
        ],
      },
      {
        kind: "investigations",
        title: "Investigations and differentials",
        body: `### Investigations
- **FBC**: raised white cell count (supportive, not diagnostic)
- **Urinalysis**: to look for urinary tract infection or stones (note: an inflamed appendix near the ureter or bladder can cause a few white cells)
- **Pregnancy test in every woman of reproductive age**: never miss an ectopic pregnancy
- **Ultrasound**: first choice in children and pregnant women
- **CT abdomen**: most accurate in adults when the diagnosis is uncertain

### Differentials to think about (Nigeria and elsewhere)
- **Ectopic pregnancy**, ovarian cyst accident, pelvic inflammatory disease
- **Mesenteric adenitis** (children, often after a viral illness)
- **Typhoid perforation**: suspect with prolonged fever before abdominal pain
- Right ureteric colic, pyelonephritis, gastroenteritis, perforated peptic ulcer, Meckel's diverticulitis`,
        checkpoint: [
          {
            tier: 1,
            stem: "A 24-year-old woman presents with right iliac fossa pain. Which test must be done before assuming appendicitis?",
            options: [
              { text: "A pregnancy test", correct: true, rationale: "Ectopic pregnancy is life-threatening and must be excluded." },
              { text: "Thyroid function tests", rationale: "Not relevant here." },
              { text: "Lipid profile", rationale: "Not relevant." },
              { text: "Lumbar puncture", rationale: "Not relevant." },
            ],
            explanation: "Every woman of reproductive age with abdominal pain needs a pregnancy test: never miss an ectopic.",
          },
          {
            tier: 2,
            stem: "Why is ultrasound preferred over CT as the first imaging for suspected appendicitis in children and pregnant women?",
            options: [
              { text: "It avoids ionising radiation, and these patients are slim enough (children) or need radiation avoided (pregnancy)", correct: true, rationale: "Radiation risk drives the choice." },
              { text: "Ultrasound is always more accurate than CT", rationale: "CT is generally more accurate in adults." },
              { text: "CT cannot see the appendix", rationale: "CT visualises the appendix well." },
              { text: "Ultrasound is needed to give antibiotics", rationale: "Not true." },
            ],
            explanation: "Choose imaging by balancing accuracy against radiation: ultrasound first in children and pregnancy, CT in uncertain adult cases.",
          },
          {
            tier: 3,
            stem: "A 19-year-old with 10 days of high fever and headache now has sudden generalised abdominal pain and guarding. The most important diagnosis to consider is:",
            options: [
              { text: "Typhoid intestinal perforation", correct: true, rationale: "Prolonged fever followed by peritonitis suggests typhoid perforation." },
              { text: "Simple gastroenteritis", rationale: "Generalised guarding indicates peritonitis." },
              { text: "Mesenteric adenitis", rationale: "Doesn't explain 10 days of fever with peritonitis." },
              { text: "Ureteric colic", rationale: "Doesn't cause guarding and generalised peritonitis." },
            ],
            explanation: "In Nigeria, prolonged fever followed by peritonitis should make you think of typhoid perforation, which needs resuscitation and laparotomy.",
          },
        ],
      },
      {
        kind: "management",
        title: "Management and complications",
        body: `### Uncomplicated appendicitis
- **Resuscitate** (IV fluids, analgesia, keep nil by mouth), give **antibiotics**
- **Appendicectomy**: open or laparoscopic

### Complicated appendicitis
- **Perforation with generalised peritonitis**: resuscitate, antibiotics, then urgent surgery with peritoneal lavage
- **Appendix mass** (inflamed appendix walled off by omentum and bowel, usually presenting after several days): often managed **conservatively** with antibiotics and observation; an **interval appendicectomy** may be considered later
- **Appendix abscess**: drainage (often image-guided) plus antibiotics

### Post-operative complications to know
- Surgical site infection (the commonest), pelvic or subphrenic abscess, paralytic ileus, adhesional obstruction later

*Antibiotic choices and doses follow your hospital protocol and the Nigerian Standard Treatment Guidelines.*`,
        checkpoint: [
          {
            tier: 2,
            stem: "Why is an appendix mass presenting after several days often managed conservatively first rather than by immediate surgery?",
            options: [
              { text: "The appendix is walled off by omentum and bowel; operating through inflamed, adherent tissue risks bowel injury, so antibiotics and observation are often safer", correct: true, rationale: "Body defences have localised the process." },
              { text: "Appendix masses always resolve without antibiotics", rationale: "Antibiotics and observation are part of conservative care." },
              { text: "Surgery is never performed for appendicitis", rationale: "Appendicectomy is the standard for uncomplicated cases." },
              { text: "The mass is always a tumour", rationale: "Usually inflammatory; tumour is a differential in older patients." },
            ],
            explanation: "Operating on an established inflammatory mass is difficult and risky; conservative management is often chosen, with interval surgery considered later.",
          },
          {
            tier: 1,
            stem: "The commonest complication after appendicectomy is:",
            options: [
              { text: "Surgical site (wound) infection", correct: true, rationale: "Most common, especially after perforated appendicitis." },
              { text: "Pulmonary embolism", rationale: "Possible but much less common." },
              { text: "Stroke", rationale: "Not a typical complication." },
              { text: "Hernia at the umbilicus", rationale: "Uncommon." },
            ],
            explanation: "Wound infection is the commonest complication; the risk is highest after perforation.",
          },
          {
            tier: 3,
            stem: "A 30-year-old man has RIF pain for 18 hours, anorexia, tenderness at McBurney's point with rebound, and a raised white count. Pregnancy isn't relevant and urinalysis is clear. Best management?",
            options: [
              { text: "IV fluids, analgesia, antibiotics and appendicectomy", correct: true, rationale: "Classic uncomplicated acute appendicitis." },
              { text: "Discharge with oral analgesia", rationale: "Classic features need surgical management." },
              { text: "Wait 2 weeks for an interval appendicectomy", rationale: "Interval surgery is for appendix masses, not early acute appendicitis." },
              { text: "Colonoscopy", rationale: "Not indicated for acute appendicitis." },
            ],
            explanation: "Clinical diagnosis is strong (migratory pain, anorexia, localised peritonism, raised WCC): resuscitate, antibiotics and appendicectomy.",
          },
        ],
      },
    ],
    flashcards: [
      { front: "Why does appendicitis pain start periumbilically?", back: "Early visceral pain is referred to the T10 dermatome (midgut)." },
      { front: "McBurney's point", back: "One-third of the way from the right ASIS to the umbilicus." },
      { front: "Rovsing's sign", back: "Pressure in the LIF causes pain in the RIF." },
      { front: "First imaging for suspected appendicitis in children or pregnancy", back: "Ultrasound (avoids ionising radiation)." },
      { front: "Commonest complication after appendicectomy", back: "Surgical site (wound) infection." },
    ],
    boss: [
      {
        tier: 3,
        stem: "A 26-year-old woman has lower abdominal pain, more on the right, for 1 day, with mild vaginal spotting. She is pale; pulse 118, BP 88/56. What must you do first?",
        options: [
          { text: "Resuscitate and urgently exclude ruptured ectopic pregnancy (pregnancy test, bedside ultrasound) with gynaecology involvement", correct: true, rationale: "Shock plus RIF pain and bleeding in a woman of reproductive age: ruptured ectopic until proven otherwise." },
          { text: "Book an elective appendicectomy", rationale: "She's shocked; life-threatening causes come first." },
          { text: "Discharge with antibiotics for pelvic infection", rationale: "Shock makes this unsafe." },
          { text: "Wait for a CT scan before any resuscitation", rationale: "Resuscitation can't wait." },
        ],
        explanation: "The key safety lesson: in a woman of reproductive age with RIF pain and shock, ruptured ectopic pregnancy comes first.",
        difficulty: 4,
      },
    ],
  },
];
