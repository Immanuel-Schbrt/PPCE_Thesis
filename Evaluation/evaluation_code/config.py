#this code defines paths, dataset metadata, and constants that are accessed later.
import os
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

# where is all of the data stored
PHASE_1_DIR = os.path.join(PROJECT_ROOT, "Evaluation", "Phase_1")
PHASE_2D_DIR = os.path.join(PROJECT_ROOT, "Evaluation", "Phase_2d")
PHASE_2E_DIR = os.path.join(PROJECT_ROOT, "Evaluation", "Phase_2e")
PHASE_3_DIR = os.path.join(PROJECT_ROOT, "Evaluation", "Phase_3")

#where will the results be stored
OUTPUT_DIR = os.path.join(PROJECT_ROOT, "Evaluation", "evaluation_code", "results")

# where are the original CPEE XML directories
ORIGINAL_AI_EDITED_DIR = os.path.join(PROJECT_ROOT, "Dataset", "ai_edited", "converted")
ORIGINAL_MANUALLY_EDITED_DIR = os.path.join(PROJECT_ROOT, "Dataset", "manually_edited", "converted")




# Dataset
AI_EDITED_PROCESSES = [
    "PMo_1", "PMo_3", "PMo_5", "PMo_6", "PMo_8",
    "PMo_13", "PMo_14", "PMo_15", "PMo_20",
    "PMo_26", "PMo_27", "PMo_29",
    "PMo_52", "PMo_53", "PMo_54"
]
MANUALLY_EDITED_PROCESSES = [
    "PMo_9", "PMo_46", "PMo_48", "PMo_49", "PMo_51"
]
ALL_PROCESSES = AI_EDITED_PROCESSES + MANUALLY_EDITED_PROCESSES

NO_ERROR_VARIANT = "original"
ERROR_VARIANTS = {"ambigous", "missing_information", "prompting_deficit", "multi-error"}
ERROR_CATEGORIES = ["MI", "AMB", "PD"]
VARIANT_TO_ERROR_CATEGORY = {
    "ambigous": "AMB",
    "missing_information": "MI",
    "prompting_deficit": "PD",
    "multi-error": "MULTI",
    "original": "NONE",
}

APPROACHES = [
    "only_generate", 
    "rewrite_no_clarification", 
    "generate_both",
]

# resolution methods recorded in the CCO
RESOLUTION_METHODS = {
    "user_selected", 
    "user_freetext", 
    "auto_skipped", 
}
