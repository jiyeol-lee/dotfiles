# AI chat conventions

## Backend tool organization

Do group serializers by owning app under `ai.serializers` and use `*ToolSerializer` names, not a flat collection of `*ContextSerializer` classes. Use detail view and route names without an extra `context` suffix.

```python
# Do
from ai.serializers.management.user_detail import UserDetailToolSerializer

path("user-detail", GetUserDetailView.as_view())

# Not
from ai.serializers.user_detail_context import UserDetailContextSerializer

path("user-detail-context", GetUserDetailContextView.as_view())
```

## Detail-tool output

Do follow existing detail-tool names and return formatted Markdown, not introduce `_context` names and ad hoc text formats.

```python
# Do
name = "get_user_detail"
result = "## Company context\n- Name: Example Company"

# Not
name = "get_user_detail_context"
result = "Company Context: Example Company"
```

## Current capability data

Do fetch segment details from service-mida once per turn when resolving chat capabilities, not cache them across turns.

```python
# Do, during the turn's capability resolution
details = await client.get_segment_details(segment_id)
capabilities = capabilities_for_segment(details)

# Not
capabilities = capabilities_for_segment(cached_segment_details[segment_id])
```

## Model-facing errors

Do return recoverable, model-facing errors as tool results, not raise exceptions merely to pass text to the model. Leave unexpected exceptions to the tool-failure middleware.

```python
# Do
return "Error: requested plan not found."

# Not
raise RuntimeError("Error: requested plan not found.")
```

## Unconfirmed write outcomes

Do describe the outcome as unconfirmed when a tool failure leaves a write's effect unknown, not claim that no changes occurred. Tell the agent to check state before retrying. Use conditional wording, not a write-tool registry added solely for this error message.

```python
# Do
steer = (
    "The outcome is unconfirmed. "
    "If this was a write operation, it may or may not have been applied. "
    "Check the current state before retrying."
)

# Not
steer = "No changes were made. Retry."
```

## Tool-use evaluations

For tool-use evals, do run a realistic prompt through the agent, not merely check mock-registry membership. Use the universal agent when it exercises the relevant delegation path. Convert the output with `get_llm_test_case` and pair `expected_tools` with `ToolCorrectnessMetric`; supplying expected tools alone does not evaluate them.

```python
# Do
prompt = "What company and segment am I working in, and what is my first name?"
output = await universal_agent_runner(prompt)
case = get_llm_test_case(prompt, output, ["get_user_detail"])
assert_test(case, metrics=[ToolCorrectnessMetric()])

# Not sufficient as a tool-use eval
assert "get_user_detail" in MOCKED_TOOLS
```

## Retrieved context names

Do name user-supplied information returned by a tool as context or instructions, not as a custom prompt. The name should describe how the agent receives the information.

```python
# Do
ai_context = profile.ai_context

# Not
ai_custom_prompt = profile.ai_context
```

## Evaluation outcomes

Do select static mock return variants and evaluate tool use and the final reply with metrics, not enforce search wording or fixed document IDs inside mocks. Use separate successful and unresolved variants, and judge whether the reply is grounded in the returned evidence. Mock-fixed success statuses and internal supervisor transcripts are not model behavior.

Do use `ToolCorrectnessMetric` for tool checks and a final-response judge together, not standalone assertions that duplicate metrics or stop judges from running. If existing metrics cannot express a requirement, use a small shared `BaseMetric`. Configure the tool metric for the required checks; do not assume its defaults reject every extra tool.

```python
# Do
knowledge_base_search.returns(variant)
knowledge_base_retrieve.returns(variant)
prompt = "What does Total Revenue mean?"
output = await agent_runner(prompt)
case = get_llm_test_case(prompt, output, ["knowledge_base_search"])
assert_test(case, metrics=[ToolCorrectnessMetric(), DICTIONARY_DEFINITION_EVAL])

# Not
async def retrieve(document_id):
    assert document_id == "dictionary-document"
    return dictionary_document

assert_dictionary_lookup_only(output)
assert "Revenue" in str(transcript.call_args_list)
```

## Eval setup

We should not be writing unit tests to test the eval test setup. Do exercise the live agent with existing eval helpers and metrics, not add unit tests for eval fixtures, mocks, or assertion helpers. This does not prohibit unit tests of production behavior.

```python
# Do
prompt = "What does Total Revenue mean?"
output = await agent_runner(prompt)
case = get_llm_test_case(prompt, output, ["knowledge_base_search"])
assert_test(case, metrics=[ToolCorrectnessMetric(), DICTIONARY_DEFINITION_EVAL])

# Not
def test_dictionary_assertion_rejects_other_tools():
    output = SimpleNamespace(tool_calls=[SimpleNamespace(tool="other_tool", args={})])
    with pytest.raises(AssertionError):
        assert_dictionary_lookup_only(output)
```

## Judge inputs

Do reuse `get_llm_test_case`, keep the original prompt as its input, and expose structured `tools_called` through the judge's `evaluation_params`, not concatenate serialized tool records into the prompt.

```python
# Do, when configuring the final-response judge
evaluation_params = [
    SingleTurnParams.INPUT,
    SingleTurnParams.ACTUAL_OUTPUT,
    SingleTurnParams.TOOLS_CALLED,
]

# Not
case = LLMTestCase(
    input=f"Original request: {prompt}\n{json.dumps(tool_records)}",
    actual_output=output.final_reply,
)
```

## Shared executable tools

Do build executable tools once with a shared builder and use the same instances for model binding and name-based execution, not maintain separate lists or per-tool dispatch branches. A shared executor uses each tool's name and failure metadata. Keep distinct handling for handoffs, checklists, and user questions.

```python
# Do
tools = build_supervisor_tools(allowed, segment_id, user_id)
bound_model = model.bind_tools(tools)
executable_tools = {tool.name: tool for tool in tools}

# After handling handoffs, checklists, and user questions separately
if call.name in executable_tools:
    result = await execute_tool_call(executable_tools[call.name], call)

# Not
bound_model = model.bind_tools([GetUserDetailTool(user_id=user_id)])
if call.name == "get_user_detail":
    tool = GetUserDetailTool(user_id=user_id)
    result = await tool.ainvoke(call.arguments)
```
