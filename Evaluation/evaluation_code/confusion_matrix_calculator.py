def compute_tp_fp_from_cco(cco: dict) -> dict:
    tp = 0
    fp = 0
    
    #based on the mapping defined in the evaluation chapter, the tp and fp values are annotated
    insights = cco.get("clarification_dialogue_insights", [])
    for item in insights:
        method = item.get("resolution_method")
        
        if method in ("user_selected", "user_freetext"):
            tp += 1
        elif method == "auto_skipped":
            fp += 1
            
    return {"TP": tp, "FP": fp}


def compute_confusion_matrix(cco: dict, fn_annotation) -> dict:
    result = compute_tp_fp_from_cco(cco)
    
    fn_count = 0
    # count fn out of the specificly created fn json files
    if isinstance(fn_annotation, bool):
        if fn_annotation is False:
            fn_count = 1
    
    elif isinstance(fn_annotation, dict):
        for val in fn_annotation.values():
            if val is False:
                fn_count += 1

    result["FN"] = fn_count

    return result
