import os
import re
import json
from typing import Optional

from config import (
    AI_EDITED_PROCESSES,
    MANUALLY_EDITED_PROCESSES,
    ALL_PROCESSES,
    ORIGINAL_AI_EDITED_DIR,
    ORIGINAL_MANUALLY_EDITED_DIR,
    VARIANT_TO_ERROR_CATEGORY,
    NO_ERROR_VARIANT,
    ERROR_VARIANTS,
)


def load_all_ccos(phase_dir: str) -> list[dict]:
    ccos = []
    if not os.path.exists(phase_dir):
        return ccos

    for filename in os.listdir(phase_dir):
        if not filename.endswith(".json") or filename == "fn_annotations.json":
            continue

        filepath = os.path.join(phase_dir, filename)
        with open(filepath, "r", encoding="utf-8") as f:
            cco = json.load(f)

        meta = parse_filename(filename)
        cco["_filename"] = filename
        cco["_process"] = meta.get("process", "")
        cco["_variant"] = meta.get("variant", "")
        cco["_approach"] = meta.get("approach", "")

        ccos.append(cco)

    print(f"Loaded {len(ccos)} CCO files from {phase_dir}")
    return ccos


def parse_filename(filename: str) -> dict: #extracts metadata from filename 
    name = filename.replace(".json", "")
    result = {"process": "", "variant": "", "approach": ""} # PMo_1_original_append_...
    known_approaches = [
        "rewrite_no_clarification",
        "generate_both",
        "only_generate",
    ]

    known_variants = [
        "missing_information",
        "prompting_deficit",
        "ground_truth",
        "multi-error",
        "ambigous",
        "original",
    ]

    detected_approach = ""
    for approach in known_approaches:
        if f"_{approach}_" in name:
            detected_approach = approach
            result["approach"] = detected_approach
            break

    detected_variant = ""
    for variant in known_variants:
        if f"_{variant}_" in name:
            detected_variant = variant
            result["variant"] = detected_variant
            break

    process_match = re.match(r"(PMo_\d+)", name)
    if process_match:
        result["process"] = process_match.group(1)

    return result


def filter_ccos(
    ccos: list[dict],
    process: Optional[str] = None,
    variant: Optional[str] = None,
    approach: Optional[str] = None,
    error_type: Optional[str] = None,
) -> list[dict]:
    filtered = ccos

    if process is not None:
        filtered = [c for c in filtered if c.get("_process") == process]

    if variant is not None:
        filtered = [c for c in filtered if c.get("_variant") == variant]

    if approach is not None:
        filtered = [c for c in filtered if c.get("_approach") == approach]

    if error_type is not None:
        filtered = [
            c for c in filtered
            if get_error_category(c.get("_variant", "")) == error_type
        ]

    return filtered


def get_error_category(variant: str) -> str:
    return VARIANT_TO_ERROR_CATEGORY.get(variant, "UNKNOWN")


def is_error_variant(variant: str) -> bool:
    return variant in ERROR_VARIANTS


def is_no_error_variant(variant: str) -> bool:
    return variant == NO_ERROR_VARIANT


def load_original_xml(process_name: str) -> Optional[str]:
    if process_name in AI_EDITED_PROCESSES:
        filepath = os.path.join(ORIGINAL_AI_EDITED_DIR, f"{process_name}.xml")
    elif process_name in MANUALLY_EDITED_PROCESSES:
        filepath = os.path.join(ORIGINAL_MANUALLY_EDITED_DIR, f"{process_name}.xml")
    else:
        return None

    if not os.path.exists(filepath):
        return None

    with open(filepath, "r", encoding="utf-8") as f:
        return f.read()


def load_all_originals() -> dict[str, str]:
    originals = {}
    for process_name in ALL_PROCESSES:
        xml = load_original_xml(process_name)
        if xml is not None:
            originals[process_name] = xml
    return originals


def load_fn_annotations(filepath: str) -> dict:
    if not os.path.exists(filepath):
        return {}
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def get_fn_key(process: str, variant: str) -> str:
    return f"{process}_{variant}"
