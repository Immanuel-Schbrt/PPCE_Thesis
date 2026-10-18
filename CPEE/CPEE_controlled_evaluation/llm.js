var last_generated_model = undefined;
var last_model_before_generation = undefined;
var default_llm = "gemini-2.5-flash-lite";
var default_approach = "append";
var process_start_time = 0;

let prompts = {};

// Load prompts dynamically from the 'prompts' folder
$(document).ready(function () {
    const prompt_files = [
        'clarify_system.txt',
        'clarify_user.txt',
        'rewrite_system.txt',
        'rewrite_user.txt',
        'rewrite_system_no_clarification.txt',
        'rewrite_user_no_clarification.txt'
    ];

    prompt_files.forEach(file => {
        $.get(`js/prompts/${file}`, function (data) {
            prompts[file] = data;
        }, 'text').fail(function () {
            console.error(`Failed to load prompt`);
        });
    });
});

function clean_llm_ui(status_id) {
    status_div = $(`#${status_id}`);
    status_div.empty();
    status_div.removeClass('error').removeClass('success');
    status_div.removeClass('error').removeClass('error');
    status_div.removeClass('error').removeClass('loading');
    $('#rewritten_description_container').addClass('hidden');
    $('#rewritten_description_text').text('');
    $('#toggle_model_button').addClass('hidden');
}

//Update status bar with pipeline step message to make transpanrt
function set_status_text(status_id, text) {
    $(`#${status_id}`).text(text);
}

//Get LLM from selected value in #llms
function get_LLM(llm_id = 'llms') {
    let myllm = $(`#${llm_id}`).find(":selected").val();
    if (myllm === undefined) { myllm = default_llm; }
    return myllm;
}

function querying_llm_ui(status_id, llm_id = 'xxxx') {
    status_div = $(`#${status_id}`);
    let myllm = get_LLM(llm_id); //Shortcut (new function)
    status_div.addClass('loading');
    status_div.text('Workflow Modelling Agent Thinks (' + myllm + ')');
}

// Dataset UI Initialization
function init_dataset_ui() {
    let types = Object.keys(evaluationDataset);
    let typeSelect = $('#dataset_type_select');
    typeSelect.empty();
    types.forEach(t => typeSelect.append(new Option(t, t)));

    typeSelect.on('change', function () {
        let selectedType = $(this).val();
        let processes = Object.keys(evaluationDataset[selectedType]);
        let procSelect = $('#dataset_process_select');
        procSelect.empty();
        processes.forEach(p => procSelect.append(new Option(p, p)));
        procSelect.trigger('change');
    });

    $('#dataset_process_select').on('change', function () {
        let selectedType = $('#dataset_type_select').val();
        let selectedProc = $(this).val();
        let variants = Object.keys(evaluationDataset[selectedType][selectedProc].variants);
        let varSelect = $('#dataset_variant_select');
        varSelect.empty();
        variants.forEach(v => varSelect.append(new Option(v, v)));
        varSelect.trigger('change');
    });

    $('#dataset_variant_select').on('change', function () {
        let selectedType = $('#dataset_type_select').val();
        let selectedProc = $('#dataset_process_select').val();
        let selectedVar = $(this).val();
        let text = evaluationDataset[selectedType][selectedProc].variants[selectedVar];
        $('#prompt').text(text);
        clean_llm_ui('status');
    });

    if (types.length > 0) {
        typeSelect.trigger('change');
    }
}

function add_prompt(prompt_id, content) {
    let input = $(`#${prompt_id}`);
    const range = document.createRange();
    const selection = window.getSelection();
    range.selectNodeContents(input[0]);
    selection.removeAllRanges();
    selection.addRange(range);
    document.execCommand('insertText', false, content);
}

function execute_generation(status_id, text, llm_id) {
    let myllm = get_LLM(llm_id);
    const formData = new FormData();
    const blob1 = new Blob([save['dslx']], { type: "text/xml" });
    formData.append("rpst_xml", blob1);
    const blob2 = new Blob([text], { type: "text/plain" });
    formData.append("user_input", blob2);
    const blob3 = new Blob([myllm], { type: "text/plain" });
    formData.append("llm", blob3);
    const blob4 = new Blob(["generate_noendpoints"], { type: "text/plain" });
    formData.append("prompt_type", blob4);

    jQuery.ajax({
        url: $('body').attr('current-llm-service'),
        data: formData,
        cache: false,
        contentType: false,
        processData: false,
        method: 'POST',
        success: function (data) {
            last_model_before_generation = save['dslx'];
            last_generated_model = data.output_cpee;
            current_cco.mermaid_model = data.output_intermediate;
            let send = $X(data.output_cpee);
            $('label', send).each((_, ele) => {
                if ($(ele).text() == "Start Fermenter") {
                    $(ele).parent().parent().attr('endpoint', 'fermenter');
                }
            });
            set_cpee_model(send.serializePrettyXML(), ["<!-- Input CPEE-Tree -->\n" + data.input_cpee, "# User Input:\n" + data.user_input, "# Used LLM:\n" + data.used_llm, "%% Input Intermediate\n" + data.input_intermediate, "%% Output Intermediate\n" + data.output_intermediate, "<!-- Output CPEE-Tree -->\n" + data.output_cpee]);
            set_success(status_id, data.status);

            // Stop timer and save in CCO
            let time_elapsed = performance.now() - process_start_time;
            current_cco.time_to_completion_seconds = parseFloat((time_elapsed / 1000).toFixed(2)); //in seconds, with 2 decimals
        },
        error: function (xhr, status, data) {
            console.log(xhr);
            set_error(status_id, xhr.responseJSON.error);
        }
    });
}

function call_llm_text_service(status_id, prompt_id, llm_id, action) {
    let myllm = $(`#${llm_id}`).find(":selected").val();
    if (myllm === undefined) { myllm = default_llm; }
    const info = save.attributes_raw.info;
    const formData = new FormData();
    const first = new Blob([save['dslx']], { type: "text/xml" });
    formData.append("rpst_xml", first);
    const second = myllm;
    formData.append("llm", second);

    jQuery.ajax({
        url: $('body').attr('current-llm-service') + '/text/llm/',
        data: formData,
        cache: false,
        contentType: false,
        processData: false,
        method: 'POST',
        success: function (data) {
            if (action == "show") {
                add_prompt(prompt_id, data["output_text"]);
            } else if (action == "file") {
                $('#savetext').attr('download', info + '.txt');
                const encodedText = encodeURIComponent(data["output_text"]);
                const dataUri = "data:text/plain;charset=utf-8," + encodedText;
                const link = document.getElementById("savetext");
                link.href = dataUri;
                link.click();
            };
            last_model_before_generation = save['dslx'];
            set_success(status_id, data.status);
        },
        error: function (xhr, status, data) {
            set_error(status_id, xhr.responseJSON.error);
        }
    });
}

function set_cpee_model(cpee_xml, expositions = []) {
    const form_data = new FormData();
    const blob = new Blob([cpee_xml], { type: "text/xml" });
    form_data.append("dslx", blob);

    for (const x of expositions) {
        const blobi = new Blob([x], { type: "text/plain" });
        form_data.append("exposition", blobi);
    }

    $.ajax({
        type: "PUT",
        url: url + "/properties/dslx/",
        contentType: false,
        processData: false,
        data: form_data
    });
}

function set_success(status_id, success_text) {
    $(`#${status_id}`).text(success_text);
    $(`#${status_id}`).addClass('success');
    $(`#${status_id}`).removeClass('loading');
    $(`#${status_id}`).removeClass('error');
}

function set_error(status_id, error_text) {
    $(`#${status_id}`).text(error_text);
    $(`#${status_id}`).addClass('error');
    $(`#${status_id}`).removeClass('success');
    $(`#${status_id}`).removeClass('loading');
}

function empty_model() {
    set_cpee_model('<description xmlns="http://cpee.org/ns/description/1.0" xmlns:a="http://cpee.org/ns/annotation/1.0"/>', ["Reset Context!"]);
    $('#dat_details').empty();
}
function load_last_generated_model() {
    set_cpee_model(last_generated_model === undefined ? save['dslx'] : last_generated_model);
}
function load_last_generated_model() {
    set_cpee_model(last_generated_model === undefined ? save['dslx'] : last_generated_model);
}

function load_last_model_before_generation() {
    set_cpee_model(last_model_before_generation === undefined ? save['dslx'] : last_model_before_generation);
}

function load_file_content(files) {
    if (typeof window.FileReader !== 'function') {
        console.log('FileReader not yet supported');
        return;
    }
    var reader = new FileReader();
    reader.onload = function () {
        clean_llm_ui('status');
        add_prompt('prompt', reader.result);
    }
    reader.onerror = function () { console.log("reader error"); }
    reader.onabort = function () { console.log("reader abort"); }
    reader.readAsText(files[0]);
}

//Get Approach from selected value in #clarification_approach
function get_approach(approach_id = 'clarification_approach') {
    let approach = $(`#${approach_id}`).find(":selected").val();
    if (approach === undefined) { approach = default_approach; }
    return approach;
}

// approach
function start_timer_and_execute_correct_approach() {
    process_start_time = performance.now(); // Start timer
    querying_llm_ui('status', 'llms');

    let input = $('#prompt');
    let input_text = input[0].innerText;
    current_cco.original_input = input_text;

    if (get_approach() === 'only_generate') {
        execute_generation('status', input_text, 'llms');
    } else if (get_approach() === 'rewrite_no_clarification') {
        execute_rewrite_no_clarification(input_text);
    } else {
        call_clarification_engine_service('status', input_text, 'llms');
    }
}

$(document).ready(function () {
    init_dataset_ui();

    $(document).on('keydown', '#prompt', function (e) {
        clean_llm_ui('status');
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            start_timer_and_execute_correct_approach();
        }
    });

    $(document).on('click', '#prompt_submit_button', function (e) {
        clean_llm_ui('status');
        start_timer_and_execute_correct_approach();
    });
    $(document).on('click', '#toggle_model_button', function (e) {
        if ($(this).data('current') === 'rewrite') {
            last_generated_model = current_cco.append_cpee;
            current_cco.mermaid_model = current_cco.append_mermaid;
            let send = $X(current_cco.append_cpee);
            set_cpee_model(send.serializePrettyXML());
            $(this).text('Switch to Rewrite Model').data('current', 'append');
        } else {
            last_generated_model = current_cco.rewrite_cpee;
            current_cco.mermaid_model = current_cco.rewrite_mermaid;
            let send = $X(current_cco.rewrite_cpee);
            set_cpee_model(send.serializePrettyXML());
            $(this).text('Switch to Append Model').data('current', 'rewrite');
        }
    });
    $(document).on('click', '#prompt_reset_button', function (e) {
        clean_llm_ui('status');
        empty_model();
    });
    $(document).on('click', '#generate_itext_button', function (e) {
        clean_llm_ui('status');
        querying_llm_ui('status', 'llms');
        call_llm_text_service('status', 'prompt', 'llms', 'file');
    });
    $(document).on('click', '#generate_text_button', function (e) {
        clean_llm_ui('status');
        querying_llm_ui('status', 'llms');
        call_llm_text_service('status', 'prompt', 'llms', 'show');
    });
    $(document).on('click', '#prompt_undo_button', function (e) {
        clean_llm_ui('status');
        querying_llm_ui('status', 'llms');
        load_last_model_before_generation();
    });
    $(document).on('click', '#prompt_attach_button', function (e) {
        document.getElementById('loadtxt').click();
    });
    $("#loadtxt").change(function (e) {
        let files = document.getElementById('loadtxt').files;
        load_file_content(files);
    });
    $(document).on('drop', '#prompt', function (e) {
        e.preventDefault();
        e.stopPropagation();
        load_file_content(e.originalEvent.dataTransfer.files);
    });
});

//___________________________________________________________________________________________
//CCO Definition
let current_cco = {
    timestamp: "", // Timestamp as potential identifier
    used_llm: "", // Selected LLM identifier
    approach: "", // Selected forwarding strategy (only_generate, append, rewrite, rewrite_no_clarification or generate_both)
    severity_threshold: 0.86, // Severity threshold
    temp_generate: "0.0", // Temperature for generation and rewrite
    temp_clarify: "0.2", // Temperature for clarification
    original_input: "", // User's original input
    original_llm_output: null, // Raw LLM clarification JSON
    clarification_dialogue_insights: [], // Merged, sorted, clarification dialogue items
    mermaid_model: null, // Generated Mermaid model
    cpee_tree: null, // Generated CPEE XML model
    rewritten_description: "", // Rewritten description (if applicable)
    time_to_completion_seconds: 0, // Total pipeline duration
    time_clarification_seconds: 0, // Clarification step duration
    append_output: null, // Append results (Generate Both mode)
    rewrite_output: null // Rewrite results (Generate Both mode)
};



// Generate Clarification Questions
function call_clarification_engine_service(status_id, text, llm_id) {
    set_status_text(status_id, 'Analyzing process description for issues');
    let myllm = get_LLM(llm_id);
    let system_prompt = prompts['clarify_system.txt'].replace('{{SEVERITY_THRESHOLD}}', current_cco.severity_threshold);
    let user_prompt = prompts['clarify_user.txt'].replace('{{USER_INPUT}}', text);
    const formData = new FormData();
    const blob1 = new Blob([myllm], { type: "text/plain" });
    formData.append("llm", blob1);
    const blob2 = new Blob([user_prompt], { type: "text/plain" });
    formData.append("user_input", blob2);
    const blob3 = new Blob([system_prompt], { type: "text/plain" });
    formData.append("system_prompt", blob3);
    const blob4 = new Blob(["false"], { type: "text/plain" });
    formData.append("format", blob4);
    const blob5 = new Blob([current_cco.temp_clarify], { type: "text/plain" });
    formData.append("temperature", blob5);

    jQuery.ajax({
        url: $('body').attr('current-llm-service') + '/generic/',
        data: formData,
        cache: false,
        contentType: false,
        processData: false,
        method: 'POST',
        success: function (data) {
            let responseText = data.llm_response;
            responseText = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
            let jsonData;
            try {
                jsonData = JSON.parse(responseText);
            } catch (e) {
                console.error("JSON Parse Error: ", e);
                console.error("Raw Text: ", responseText);
                set_error(status_id, "LLM did not return a valid JSON format.");
                return;
            }
            start_clarification(jsonData);
        },
        error: function (xhr, status, data) {
            set_error(status_id, xhr.responseJSON.error);
        }
    });
}

// Merge & Sort the recieved clarification JSON
function merge_and_sort(jsonData) {
    try {
        let items = [];
        if (!jsonData || !jsonData.issues) {
            return items;
        }
        //Merge all IDs 
        jsonData.issues.forEach(i => {
            const issueId = i.id;
            const issue = i;
            const severity = jsonData.severity.find(s => s.id === issueId);
            const q = jsonData.questions ? jsonData.questions.find(q => q.addresses_issue === issueId) : null; //might not have questions (if severity was to low)
            let recommendations = []
            if (q && q.options) {
                recommendations = [...q.options]; //create a copy of the array (leave original json output untouched)
            }
            recommendations = recommendations.sort((a, b) => b.confidence - a.confidence); //sort recommendations by confidence

            items.push({
                issue: issue,
                severity: severity,
                question: q ? q.question : null,
                recommendations: recommendations,
                answer: null, //Store potential User answer
                resolution_method: null //Store chosen resolution method
            });
        });
        //Sort the items by severity (highest first)
        items.sort((a, b) => (b.severity ? b.severity.severity_score : 0) - (a.severity ? a.severity.severity_score : 0));
        return items;
    } catch (e) {
        console.error("Error in merge_and_sort: ", e);
        set_error(status_id, "Error when trying to merge and sort clarification JSON");
        return [];
    }
}

let interactive_questions_list = [];
let current_question_idx = 0;
function start_clarification(jsonData) {
    current_cco.original_llm_output = jsonData;
    current_cco.clarification_dialogue_insights = merge_and_sort(jsonData); //save merged and sorted JSON in CCO

    // Only ask about issues that actually have a question AND whose severity meets the threshold
    interactive_questions_list = current_cco.clarification_dialogue_insights.filter(item =>
        item.question != null &&
        item.severity != null &&
        item.severity.severity_score >= current_cco.severity_threshold
    );
    //IMPORTANT: it does not copy the cco, but references the list, therefore it is automatically updated

    //Skip clarification engine if no question
    if (interactive_questions_list.length === 0) {
        prepare_and_forward_to_generation();
        return;
    }

    set_status_text('status', 'Waiting for user clarification');

    //Insert Original Text into left part of the clarification module
    $('#clarification_original_text').text(current_cco.original_input);
    current_question_idx = 0;
    //Render clarification questions for right part of the clarification module
    render_clarification_question(current_question_idx);

    //Show clarification module
    $('#clarification_module').removeClass('hidden');
}

function render_clarification_question(idx) {
    try {
        if (idx >= interactive_questions_list.length) {
            //All questions answered, hide module and continue with the generation process
            hide_clarification_module();
            return;
        }
        const item = interactive_questions_list[idx];

        // Display question progress with severity and category
        let severityText = ` | Severity: ${item.severity.severity_score.toFixed(2)}`;
        let categoryText = ` | ${item.issue.category}`;
        $('#clarification_progress').text(`Question ${idx + 1}/${interactive_questions_list.length}${categoryText}${severityText}`);
        $('#clarification_question_text').text(item.question);

        let options_html = '';
        // Render buttons for Recommended Answers
        item.recommendations.forEach((opt, optIdx) => {
            //Restore previous selected answer if it exists
            let isSelected = (item.resolution_method === "user_selected" && item.answer === opt.recommended_answer);
            let dot = isSelected ? '●' : '○';
            let selectedClass = isSelected ? 'selected' : '';
            let confText = ` (Confidence: ${opt.confidence})`;
            options_html += `<button class="clarification_option ${selectedClass}" data-opt-idx="${optIdx}">${dot} ${opt.recommended_answer}${confText}</button>`;
        });

        $('#clarification_options_container').html(options_html);

        // Restore previous custom input if it exists
        if (item.resolution_method === "user_freetext") {
            $('#clarification_freetext_input').val(item.answer);
        } else {
            $('#clarification_freetext_input').val('');
        }

        //Disable back button if we are at the first question
        $('#clarification_btn_back').prop('disabled', idx === 0);
    } catch (e) {
        console.error("Error in render_clarification_question", e);
        set_error(status_id, "Error when trying to render clarification question");
    }
}


function hide_clarification_module() {
    $('#clarification_module').addClass('hidden');
    prepare_and_forward_to_generation();
}

//Prepare and forward to generation (Approach Based)
function prepare_and_forward_to_generation() {
    let time_elapsed = performance.now() - process_start_time;
    current_cco.time_clarification_seconds = parseFloat((time_elapsed / 1000).toFixed(2));

    const originalText = current_cco.original_input;
    let insights = current_cco.clarification_dialogue_insights;

    let approach = get_approach();

    if (approach === 'append') { // Append Approach

        set_status_text('status', 'Appending clarification insights');
        let final_text = originalText + "\n\nAdditional Clarifications:\n" + JSON.stringify(insights, null, 2);
        set_status_text('status', 'Generating process model');
        execute_generation('status', final_text, 'llms');
    } else if (approach === 'rewrite') { // Rewrite Approach
        set_status_text('status', 'Rewriting process description');
        execute_rewrite(originalText, insights);
    } else if (approach === 'generate_both') { // Generate Both
        set_status_text('status', 'Generating rewrite and append approaches');
        execute_generate_both(originalText, insights);
    }
}

// Rewrite approach
function execute_rewrite(originalText, insights) {
    try {
        let myllm = get_LLM();
        let sys_prompt = prompts['rewrite_system.txt'];
        let user_prompt = prompts['rewrite_user.txt']
            .replace('{{ORIGINAL_USER_INPUT}}', originalText)
            .replace('{{CLARIFICATION_INSIGHTS}}', JSON.stringify(insights));

        const formData = new FormData();
        const blob1 = new Blob([myllm], { type: "text/plain" });
        formData.append("llm", blob1);
        const blob2 = new Blob([user_prompt], { type: "text/plain" });
        formData.append("user_input", blob2);
        const blob3 = new Blob([sys_prompt], { type: "text/plain" });
        formData.append("system_prompt", blob3);
        const blob4 = new Blob(["false"], { type: "text/plain" });
        formData.append("format", blob4);
        const blob5 = new Blob([current_cco.temp_generate], { type: "text/plain" });
        formData.append("temperature", blob5);

        jQuery.ajax({
            url: $('body').attr('current-llm-service') + '/generic/',
            data: formData,
            cache: false,
            contentType: false,
            processData: false,
            method: 'POST',
            success: function (data) {
                let rewritten_text = data.llm_response;
                $('#rewritten_description_text').text(rewritten_text);
                $('#rewritten_description_container').removeClass('hidden');
                set_status_text('status', 'Generating process model from rewritten description');
                execute_generation('status', rewritten_text, 'llms');
            },
            error: function (xhr, status, data) {
                let errMsg = xhr.responseJSON && xhr.responseJSON.error ? xhr.responseJSON.error : "Unknown Error";
                set_error('status', errMsg);
            }
        });
    } catch (e) {
        console.error("Error in execute_rewrite", e);
        set_error('status', "Error when trying to rewrite process description");
    }
}

// Rewrite without clarification
function execute_rewrite_no_clarification(originalText) {
    try {
        set_status_text('status', 'Rewriting process description (no clarification)');
        let myllm = get_LLM();
        let sys_prompt = prompts['rewrite_system_no_clarification.txt'];
        let user_prompt = prompts['rewrite_user_no_clarification.txt']
            .replace('{{ORIGINAL_USER_INPUT}}', originalText);

        const formData = new FormData();
        const blob1 = new Blob([myllm], { type: "text/plain" });
        formData.append("llm", blob1);
        const blob2 = new Blob([user_prompt], { type: "text/plain" });
        formData.append("user_input", blob2);
        const blob3 = new Blob([sys_prompt], { type: "text/plain" });
        formData.append("system_prompt", blob3);
        const blob4 = new Blob(["false"], { type: "text/plain" });
        formData.append("format", blob4);
        const blob5 = new Blob([current_cco.temp_generate], { type: "text/plain" });
        formData.append("temperature", blob5);

        jQuery.ajax({
            url: $('body').attr('current-llm-service') + '/generic/',
            data: formData,
            cache: false,
            contentType: false,
            processData: false,
            method: 'POST',
            success: function (data) {
                let rewritten_text = data.llm_response;
                current_cco.rewritten_description = rewritten_text;
                $('#rewritten_description_text').text(rewritten_text);
                $('#rewritten_description_container').removeClass('hidden');
                set_status_text('status', 'Generating process model from rewritten description');
                execute_generation('status', rewritten_text, 'llms');
            },
            error: function (xhr, status, data) {
                console.log(xhr);
                set_error('status', xhr.responseJSON.error);
            }
        });
    } catch (e) {
        console.error("Error in execute_rewrite_no_clarification", e);
        set_error('status', "Error when trying to rewrite (no clarification)");
    }
}

// Generate Both
async function execute_generate_both(originalText, insights) {
    let rewrite_start_time = performance.now();
    const current_base_dslx = save['dslx'];
    try {
        let myllm = get_LLM();
        let system_prompt = prompts['rewrite_system.txt'];
        let user_prompt = prompts['rewrite_user.txt']
            .replace('{{ORIGINAL_USER_INPUT}}', originalText)
            .replace('{{CLARIFICATION_INSIGHTS}}', JSON.stringify(insights));

        const formData = new FormData();
        const blob1 = new Blob([myllm], { type: "text/plain" });
        formData.append("llm", blob1);
        const blob2 = new Blob([user_prompt], { type: "text/plain" });
        formData.append("user_input", blob2);
        const blob3 = new Blob([system_prompt], { type: "text/plain" });
        formData.append("system_prompt", blob3);
        const blob4 = new Blob(["false"], { type: "text/plain" });
        formData.append("format", blob4);
        const blob5 = new Blob([current_cco.temp_generate], { type: "text/plain" });
        formData.append("temperature", blob5);

        set_status_text('status', 'Generate Both: Rewriting process description');

        let generic_data = await new Promise((resolve, reject) => {
            jQuery.ajax({
                url: $('body').attr('current-llm-service') + '/generic/',
                data: formData,
                cache: false,
                contentType: false,
                processData: false,
                method: 'POST',
                success: resolve,
                error: reject
            });
        });

        let rewritten_text = generic_data.llm_response;
        current_cco.rewritten_description = rewritten_text;
        $('#rewritten_description_text').text(rewritten_text);
        $('#rewritten_description_container').removeClass('hidden');

        // Step 2: Generate Rewrite Model
        set_status_text('status', 'Generate Both: Generating rewrite model');

        let formDataRewrite = new FormData();
        formDataRewrite.append("rpst_xml", new Blob([current_base_dslx], { type: "text/xml" }));
        formDataRewrite.append("user_input", new Blob([rewritten_text], { type: "text/plain" }));
        formDataRewrite.append("llm", new Blob([myllm], { type: "text/plain" }));
        formDataRewrite.append("prompt_type", new Blob(["generate_noendpoints"], { type: "text/plain" }));

        let rewrite_data = await new Promise((resolve, reject) => {
            jQuery.ajax({
                url: $('body').attr('current-llm-service'),
                data: formDataRewrite,
                cache: false,
                contentType: false,
                processData: false,
                method: 'POST',
                success: resolve,
                error: reject
            });
        });

        let rewrite_duration = (performance.now() - rewrite_start_time) / 1000;
        current_cco.rewrite_output = {
            mermaid: rewrite_data.output_intermediate,
            cpee: rewrite_data.output_cpee,
            rewritten_description: rewritten_text,
            time_to_completion_seconds: parseFloat((current_cco.time_clarification_seconds + rewrite_duration).toFixed(2))
        };
        current_cco.rewrite_mermaid = rewrite_data.output_intermediate;
        current_cco.rewrite_cpee = rewrite_data.output_cpee;

        // Step 3: Generate Append Model
        set_status_text('status', 'Generate Both: Generating append model');
        let append_start_time = performance.now();
        let append_text = originalText + "\n\nAdditional Clarifications:\n" + JSON.stringify(insights, null, 2);

        let formDataAppend = new FormData();
        formDataAppend.append("rpst_xml", new Blob([current_base_dslx], { type: "text/xml" }));
        formDataAppend.append("user_input", new Blob([append_text], { type: "text/plain" }));
        formDataAppend.append("llm", new Blob([myllm], { type: "text/plain" }));
        formDataAppend.append("prompt_type", new Blob(["generate_noendpoints"], { type: "text/plain" }));

        let append_data = await new Promise((resolve, reject) => {
            jQuery.ajax({
                url: $('body').attr('current-llm-service'),
                data: formDataAppend,
                cache: false,
                contentType: false,
                processData: false,
                method: 'POST',
                success: resolve,
                error: reject
            });
        });

        let append_duration = (performance.now() - append_start_time) / 1000;
        current_cco.append_output = {
            mermaid: append_data.output_intermediate,
            cpee: append_data.output_cpee,
            time_to_completion_seconds: parseFloat((current_cco.time_clarification_seconds + append_duration).toFixed(2))
        };
        current_cco.append_mermaid = append_data.output_intermediate;
        current_cco.append_cpee = append_data.output_cpee;

        last_model_before_generation = current_base_dslx;

        // Display Rewrite Result
        last_generated_model = current_cco.rewrite_cpee;
        current_cco.mermaid_model = current_cco.rewrite_mermaid;

        let send = $X(current_cco.rewrite_cpee);
        $('label', send).each((_, ele) => {
            if ($(ele).text() == "Start Fermenter") {
                $(ele).parent().parent().attr('endpoint', 'fermenter');
            }
        });

        set_cpee_model(send.serializePrettyXML(), ["<!-- Input CPEE-Tree -->\n" + rewrite_data.input_cpee, "# User Input:\n" + rewrite_data.user_input, "# Used LLM:\n" + rewrite_data.used_llm, "%% Input Intermediate\n" + rewrite_data.input_intermediate, "%% Output Intermediate\n" + rewrite_data.output_intermediate, "<!-- Output CPEE-Tree -->\n" + rewrite_data.output_cpee]);

        $('#toggle_model_button').removeClass('hidden').text('Switch to Append Model').data('current', 'rewrite');
        set_success('status', 'Both approaches generated successfully.');

    } catch (e) {
        console.error("Error in execute_generate_both", e);
        let errMsg = e.responseJSON && e.responseJSON.error ? e.responseJSON.error : (e.responseText || e.status || "Unknown Error");
        set_error('status', errMsg);
    }
}

//Select Recommended Answer Button Functionality
$(document).on('click', '.clarification_option', function (e) {
    //Get current question item
    const item = interactive_questions_list[current_question_idx];
    //Get index of clicked option (identifier)
    const optIdx = $(this).data('opt-idx');
    //Get the clicked recommendation item
    const opt = item.recommendations[optIdx];
    //Set answer to current recommendation text
    item.answer = opt.recommended_answer;
    //Set resolution method
    item.resolution_method = "user_selected";
    //Render following clarification question
    current_question_idx++;
    render_clarification_question(current_question_idx);
});

//Freetext Answer Confirmation Button Functionality
$(document).on('click', '#clarification_confirm_freetext', function (e) {
    //Get user freetext answer
    const textVal = $('#clarification_freetext_input').val().trim();
    //Get current question item
    const item = interactive_questions_list[current_question_idx];
    //Set answer
    item.answer = textVal;
    //Set resolution method
    item.resolution_method = "user_freetext";
    //Render following clarification question
    current_question_idx++;
    render_clarification_question(current_question_idx);
});


//Backwards Button Functionality
$(document).on('click', '#clarification_btn_back', function (e) {
    if (current_question_idx > 0) {
        current_question_idx--;
        render_clarification_question(current_question_idx);
    }
});

//Skip Functionality
function skip_quesiton(idx) {
    //Get current question item
    const item = interactive_questions_list[idx];
    //Set answer to the first recommendation
    item.answer = item.recommendations[0].recommended_answer;
    //Set resolution method
    item.resolution_method = "auto_skipped";
}

//Skip Current Question Button Functionality
$(document).on('click', '#clarification_btn_skip', function (e) {
    //Skip current question
    skip_quesiton(current_question_idx);
    //Render next question
    current_question_idx++;
    render_clarification_question(current_question_idx);
});

//Skip all remaining questions button functionality
$(document).on('click', '#clarification_btn_skip_all', function (e) {
    //For all following questions
    for (let i = current_question_idx; i < interactive_questions_list.length; i++) {
        skip_quesiton(i);
    }
    hide_clarification_module();
});

// Clarification Export Button Functionality
$(document).on('click', 'button[name="saveclarification"]', function (e) {
    //Ensure CCO is most current version
    current_cco.cpee_tree = last_generated_model;
    current_cco.rewritten_description = $('#rewritten_description_text').text();

    let approach = get_approach();
    let used_llm = get_LLM().replace(/[\/\\]/g, '_'); // Replace slashes with underscores for valid filename

    // Set metadata fields
    current_cco.used_llm = get_LLM();
    current_cco.approach = approach;
    current_cco.timestamp = new Date().toISOString();

    let ds_process = $('#dataset_process_select').val() || "Process";
    let ds_variant = $('#dataset_variant_select').val() || "Variant";
    let filename = `${ds_process}_${ds_variant}_${approach}_${used_llm}.json`;

    const link = document.getElementById("saveclarification");
    link.download = filename;
    link.href = URL.createObjectURL(new Blob([JSON.stringify(current_cco, null, 2)]));
    link.click();
});