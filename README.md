# Proactive Pre-Generation Clarification Engine (PPCE)

Please read this file to understand what this repository contains and how to use it to replicate the results.
---

## Repository Structure

The repository is structured according to the following main folders:

- **`CPEE/`** — This folder contains all of the files needed to update or extend the old `AutoBPMN.AI` CPM system:
  - `CPEE_final/`: This folder contains all of the files currently used for the live PPCE, see [live PPCE prototype](https://lehre.bpm.in.tum.de/~go69kew/cpeeui/only_llm.html?new).
  - `CPEE_controlled_evaluation/`: This folder contains all of the files used to create the evaluation results in the empirical evaluation section of the thesis. It has extended functionalities compared to the `CPEE_final/` folder, such as running the append and rewrite approaches with the same input (generate_both).
  - `Original/`: This folder contains the original `AutoBPMN.AI` files for reference.
- **`Dataset/`** — This folder contains a total of 50 natural language process descriptions, derived from the 20 selected PMo Dataset processes:
  - `manually_edited/`: 5 PMo processes with single-error variations (AMB, MI, PD) and the original/ ground truth PMo process description. Furthermore, the ground truth PMo process model in mermaid syntax is also included for each of the 5 processes. The 'converted/' folder contains the ground truth mermaid models, converted into the `AutoBPMN.AI` format.
  - `ai_edited/`: 15 PMo processes with multi-error variations. It also contains the ground truth PMo process models in mermaid syntax and the converted ground truth mermaid models in the `AutoBPMN.AI` format for each of the 15 processes. In addition, the `ai_multi_error_prompt.txt` file contains the prompt used to generate these multi-error variations. In the multi-error folder for each PMo is a multi-error_full.txt file, which is the full output of the LLM, while the multi-error.txt represents only the natural language process description containing the errors.
- **`Evaluation/`** — This folder contains the data collected in the evaluation chapter for the controlled evaluation (Phase 1 + 2d for no threshold and Phase 2e with the determined threshold) and the user study (Phase 3). Furthermore, it contains the scripts to generate .csv files that are used for the data analysis:
  - `Phase_1/`, `Phase_2d/`, `Phase_2e/`: Raw Clarification Context Object (CCO) JSON files and the false negative annotations made manually.
  - `Phase_3/`: The model used for the user study, as well as the raw CCO JSON files and the survey answers.
  - `evaluation_code/`: Python analysis scripts.
  - `evaluation_code/results/`: Output CSV files used for the data analysis.
- **`Iterative Developement/`** — This folder contains the test runs during the implementation with the used prompts and the raw CCO JSON files from these test runs.
---

## Setup & Deployment on the Lehre Server

To run the prototype, update the following files and folders of the `AutoBPMN.AI`:

```text
~/public_html/cpeeeui/
├── only_llm.html          <-- Replace / update
├── css/
│   └── llm.css            <-- Replace / update
└── js/
    ├── llm.js             <-- Replace / update
    ├── prompts/           <-- NEW folder: place all prompt files here
    └── dataset.js         <-- Add here (only needed for controlled evaluation)
```
---

## Running the Evaluation Analysis (`main.py`)

The evaluation code extracts information from the raw CCO JSON files and writes CSV summary tables in the `results/` folder:

1. **Install dependencies:**
   ```bash
   pip install requests
   ```
2. **Run analysis:**
   ```bash
   cd Evaluation/evaluation_code
   python main.py
   ```
   Select which phase to process (`1`, `2d`, `2e`, or `3`).

> In the thesis text, data collection is described as **Runs**, which correspond to the **Phase** folders.

## User Study Survey Link
To do the user study survey yourself, click this link: [survey](https://docs.google.com/forms/d/e/1FAIpQLSd5VwjSlhvUKvwMSKlb0uNFblHHNiGu6KNDw8CyxqYrKF-VTQ/viewform?usp=sharing&ouid=107056902946120989852)

## Use of Generative AI 
- **Model Generation & Clarification Dialogue:** The PPCE uses Gemini 2.5 Flash via API for issue detection, clarification dialogue, and process model generation. 
- **Dataset:** The multi-error variants in the evaluation dataset were generated with Claude Sonnet 4.6 and reviewed manually. Prompts are included in this repository. 
- **Development assistance:** Automatic code line suggestions in my IDE were enabled. They were accepted only after I had reviewed them and confirmed that they matched my intentions.

**All AI-generated content was critically reviewed. I take full responsibility for the content of this repository, including any parts produced with AI assistance.**
