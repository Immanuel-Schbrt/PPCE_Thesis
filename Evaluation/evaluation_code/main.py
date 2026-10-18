import os
import csv

from config import PHASE_1_DIR, PHASE_2D_DIR, PHASE_2E_DIR, PHASE_3_DIR, OUTPUT_DIR
from data_loader import (
    load_all_ccos,
    load_all_originals,
    load_fn_annotations,
    get_fn_key,
    get_error_category,
    is_error_variant,
)
from confusion_matrix_calculator import compute_confusion_matrix
from similarity_calculator import compute_similarity

def extract_cco_metrics(cco: dict, fn_annotations: dict, originals: dict[str, str] = None) -> dict:
    process = cco.get("_process", "")
    variant = cco.get("_variant", "")
    approach = cco.get("_approach", "")
    error_category = get_error_category(variant)
    #Metadata
    row = {
        "process": process,
        "variant": variant,
        "approach": approach,
        "error_category": error_category,
    }

    #Confusion Matrix
    fn_key = get_fn_key(process, variant)
    fn_annotation = fn_annotations.get(fn_key, None) if is_error_variant(variant) else None
    
    cm = compute_confusion_matrix(cco, fn_annotation)
    row["overall_TP"] = cm.get("TP", 0)
    row["overall_FP"] = cm.get("FP", 0)
    row["overall_FN"] = cm.get("FN", 0)

    #Word Counts
    original_text =cco.get("original_input", "")
    rewritten_text = cco.get("rewritten_description", "")
    row["original_word_count"] = len(original_text.split()) if original_text and original_text.strip() else 0
    row["rewritten_word_count"] = len(rewritten_text.split()) if rewritten_text and rewritten_text.strip() else 0

    #Time Statistics
    row["time_to_completion_seconds"] = cco.get("time_to_completion_seconds") #only for only_generate, rewrite_no_clarification approaches
    row["time_clarification_seconds"] = cco.get("time_clarification_seconds") #only for generate_both approach
    
    if approach == "generate_both":
        append_out = cco.get("append_output") or {}
        rewrite_out = cco.get("rewrite_output") or {}
        row["append_ttc_seconds"] = append_out.get("time_to_completion_seconds")
        row["rewrite_ttc_seconds"] = rewrite_out.get("time_to_completion_seconds")
    else:
        row["append_ttc_seconds"] = None
        row["rewrite_ttc_seconds"] = None

    #Syntactic Quality (Conversion Success)
    if approach == "generate_both":
        append_cpee = cco.get("append_cpee")
        rewrite_cpee = cco.get("rewrite_cpee")
        
        row["conversion_success"] = None
        row["append_conversion_success"] = 1 if append_cpee else 0
        row["rewrite_conversion_success"] = 1 if rewrite_cpee else 0
    else:
        cpee = cco.get("cpee_tree")
        row["conversion_success"] = 1 if cpee else 0
        row["append_conversion_success"] = None
        row["rewrite_conversion_success"] = None

    #M2M Similarity (Task + Trace)
    original_xml = originals.get(process) #get ground truth XML
    if original_xml is not None:
        if approach == "generate_both":
            append_cpee = cco.get("append_cpee")
            rewrite_cpee = cco.get("rewrite_cpee")

            row["task_similarity"] = None
            row["trace_similarity"] = None

            if append_cpee:
                try:
                    sim_a = compute_similarity(append_cpee, original_xml)
                    row["append_task_similarity"] = round(sim_a["task_similarity"], 3)
                    row["append_trace_similarity"] = round(sim_a["trace_similarity"], 3)
                except Exception as e:
                    row["append_task_similarity"] = None
                    row["append_trace_similarity"] = None
            else:
                row["append_task_similarity"] = None
                row["append_trace_similarity"] = None

            if rewrite_cpee:
                try:
                    sim_r = compute_similarity(rewrite_cpee, original_xml)
                    row["rewrite_task_similarity"] = round(sim_r["task_similarity"], 3)
                    row["rewrite_trace_similarity"] = round(sim_r["trace_similarity"], 3)
                except Exception as e:
                    row["rewrite_task_similarity"] = None
                    row["rewrite_trace_similarity"] = None
            else:
                row["rewrite_task_similarity"] = None
                row["rewrite_trace_similarity"] = None
        else:
            cpee_xml = cco.get("cpee_tree")
            row["append_task_similarity"] = None
            row["append_trace_similarity"] = None
            row["rewrite_task_similarity"] = None
            row["rewrite_trace_similarity"] = None

            if cpee_xml:
                try:
                    sim = compute_similarity(cpee_xml, original_xml)
                    row["task_similarity"] = round(sim["task_similarity"], 3)
                    row["trace_similarity"] = round(sim["trace_similarity"], 3)
                except Exception as e:
                    row["task_similarity"] = None
                    row["trace_similarity"] = None
            else:
                row["task_similarity"] = None
                row["trace_similarity"] = None
    else:
        row["task_similarity"] = None
        row["trace_similarity"] = None
        row["append_task_similarity"] = None
        row["append_trace_similarity"] = None
        row["rewrite_task_similarity"] = None
        row["rewrite_trace_similarity"] = None

    #Per-Question Insights
    insights = cco.get("clarification_dialogue_insights", [])
    
    for i, item in enumerate(insights, 1):
        method = item.get("resolution_method")
        row[f"q{i}_method"] = method
        
        recs = item.get("recommendations", [])
        row[f"q{i}_rec_count"] = len(recs) if recs else 0
        
        selected_idx = None
        if method == "user_selected":
            answer = item.get("answer")
            if recs:
                for idx, rec in enumerate(recs, 1):
                    if answer == rec.get("recommended_answer"):
                        selected_idx = idx
                        break
        row[f"q{i}_rec_selected_index"] = selected_idx
            
        severity = item.get("severity", {})
        severity_score = severity.get("severity_score") if isinstance(severity, dict) else None
        
        row[f"q{i}_severity"] = round(severity_score, 2) if severity_score is not None else None

    #Threshold used
    row["threshold_used"] = cco.get("severity_threshold")
    return row


def process_phase(phase_label: str, phase_dir: str, outdir: str):
    ccos = load_all_ccos(phase_dir) 
    originals = load_all_originals() #(xml-gt)
    fn_annotations_path = os.path.join(phase_dir, "fn_annotations.json")
    fn_annotations = load_fn_annotations(fn_annotations_path)
    os.makedirs(outdir, exist_ok=True)
    output_path = os.path.join(outdir, f"results_{phase_label}.csv")

    all_rows = []
    all_fieldnames = set()

    total = len(ccos)
    for i, cco in enumerate(ccos, 1):
        p = cco.get("_process", ""); v = cco.get("_variant", ""); a = cco.get("_approach", "")
        print(f"  [{i}/{total}] Processing {p}/{v}/{a}...")
        row = extract_cco_metrics(cco, fn_annotations, originals)
        all_rows.append(row)
        all_fieldnames.update(row.keys())

    #CSV column order
    base_fields = [
        "process", "variant", "approach", "error_category", "threshold_used",
        "overall_TP", "overall_FP", "overall_FN",
        "conversion_success", "append_conversion_success", "rewrite_conversion_success",
        "task_similarity", "trace_similarity",
        "append_task_similarity", "append_trace_similarity",
        "rewrite_task_similarity", "rewrite_trace_similarity",
        "time_to_completion_seconds", "time_clarification_seconds", "append_ttc_seconds", "rewrite_ttc_seconds",
        "original_word_count", "rewritten_word_count"
    ]
    
    #Sort CSV columns based on question number
    q_fields = sorted([f for f in all_fieldnames if f.startswith("q") and any(s in f for s in ["_method", "_rec_count", "_rec_selected_index", "_severity"])])
    final_fieldnames = base_fields + q_fields

    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=final_fieldnames)
        writer.writeheader()
        writer.writerows(all_rows)


def main():
    choice = input("Enter phase (1, 2d, 2e, 3): ").strip().lower()
    
    if choice == "1":
        process_phase("phase1", PHASE_1_DIR, os.path.join(OUTPUT_DIR, "phase1"))
    elif choice == "2d":
        process_phase("phase2_detection", PHASE_2D_DIR, os.path.join(OUTPUT_DIR, "phase2_detection"))
    elif choice == "2e":
        process_phase("phase2_escalation", PHASE_2E_DIR, os.path.join(OUTPUT_DIR, "phase2_escalation"))
    elif choice == "3":
        process_phase("phase3", PHASE_3_DIR, os.path.join(OUTPUT_DIR, "phase3"))

if __name__ == "__main__":
    main()
