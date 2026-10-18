import io
import xml.etree.ElementTree as ET
import requests

URL = "https://cpee.org/similarity/"


def extract_description_xml(xml_string: str) -> str:
    stripped = xml_string.strip()
    if stripped.startswith("<description") or (
        stripped.startswith("<?xml") and "<testset" not in stripped #case in json data
    ):
        return xml_string

    #case for converted
    root = ET.fromstring(xml_string)
    ns_desc = "http://cpee.org/ns/description/1.0"
    inner_desc = root.find(f".//{{{ns_desc}}}description")
    if inner_desc is not None:
        return ET.tostring(inner_desc, encoding="unicode", xml_declaration=True) #string conversion
    return xml_string


def similarity_api_call(xml_a: str, xml_b: str, sim_type: str) -> float:
    files = {
        "rpst_xml_a": ("model_a.xml", io.BytesIO(xml_a.encode("utf-8")), "text/xml"),
        "rpst_xml_b": ("model_b.xml", io.BytesIO(xml_b.encode("utf-8")), "text/xml"),
        "sim_type": (None, sim_type, "text/plain"),
        "threshold": (None, "0.55", "text/plain") # threshold value set to .55 to emphezise trace sim
    }

    response = requests.get(URL, files=files, timeout=20)
    response.raise_for_status() #check if successfull

    result = response.json()
    print(result)
    return float(result["similarity"])


def compute_similarity(cpee_xml_1: str, cpee_xml_2: str) -> dict:
    xml_a = extract_description_xml(cpee_xml_1)
    xml_b = extract_description_xml(cpee_xml_2)

    task_sim = similarity_api_call(xml_a, xml_b, "task")
    trace_sim = similarity_api_call(xml_a, xml_b, "trace")

    return {
        "task_similarity": task_sim,
        "trace_similarity": trace_sim,
    }
