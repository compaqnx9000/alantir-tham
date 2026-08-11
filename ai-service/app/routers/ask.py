import os
from typing import Any, Optional

from fastapi import APIRouter
from pydantic import BaseModel
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from app.tools import targets, alerts, iot, objects

router = APIRouter()

OBJECT_BRIEF_QUESTION = "__object_brief__"
OBJECT_EXPLAIN_QUESTION = "__object_explain__"
OBJECT_NEXT_QUESTION = "__object_next__"


class AskRequest(BaseModel):
    question: str
    token: str
    object_id: Optional[str] = None


@router.post("/ask")
async def ask(payload: AskRequest):
    llm = ChatOpenAI(
        model=os.getenv("LLM_MODEL", "gpt-3.5-turbo"),
        temperature=0,
        openai_api_key=os.getenv("OPENAI_API_KEY"),
        openai_api_base=os.getenv("OPENAI_BASE_URL"),
    )

    question = (payload.question or "").strip()
    object_id = (payload.object_id or "").strip() or None
    citations: list[dict[str, Any]] = []
    suggested: list[str] = []

    # Object-scoped ask: pin ontology detail as primary context.
    if object_id:
        try:
            raw = await objects.get_object_detail(payload.token, object_id)
            context = objects.summarize_object(raw)
            citations = objects.extract_citations(raw)
            classification = "object"
        except Exception as err:
            context = f"无法加载对象 {object_id}：{err}"
            classification = "object"
    else:
        classify_prompt = ChatPromptTemplate.from_messages(
            [
                (
                    "system",
                    "你是态势感知平台的分类助手。请将用户问题归类为以下之一："
                    "target（目标位置/跟踪）、alert（告警）、iot（传感器数据）、other（其他）。"
                    "只输出一个单词，不要解释。",
                ),
                ("human", "{question}"),
            ]
        )
        classifier = classify_prompt | llm
        classification = (
            await classifier.ainvoke({"question": question})
        ).content.strip().lower()

        if "target" in classification:
            context = await targets.get_active_targets(payload.token)
        elif "alert" in classification:
            context = await alerts.get_recent_alerts(payload.token, "new")
        elif "iot" in classification:
            context = await iot.get_latest_iot(payload.token, 10)
        else:
            context = "无特定上下文。"

    is_brief = bool(object_id) and (
        not question or question == OBJECT_BRIEF_QUESTION or question.startswith("对象研判")
    )
    is_explain = bool(object_id) and (
        question == OBJECT_EXPLAIN_QUESTION or question.startswith("解释此实体")
    )
    is_next = bool(object_id) and (
        question == OBJECT_NEXT_QUESTION or question.startswith("建议下一步")
    )

    if is_brief:
        question = (
            "请基于上下文对该对象做简短作战/情报研判，输出结构："
            "1) 一句话结论；2) 3–5条要点（属性、位置、关联、观测）；"
            "3) 风险或关注点；4) 建议下一步动作。"
            "引用证据时使用上下文中的 [obs:…] / [link:…] 标记，不要编造 ID。"
        )
        suggested = [
            "这些关联的置信度如何？哪些最值得跟进？",
            "最近观测来源与时间窗口有何含义？",
            "是否建议挂入当前调查并建任务？",
        ]
    elif is_explain:
        question = (
            "请用中文解释此实体：它是什么、关键属性、当前位置/状态、与其他对象的主要关系。"
            "不超过 180 字；只依据上下文，勿编造。可用 [obs:…] / [link:…] 引用。"
        )
        suggested = [
            "哪些关联最值得打开？",
            "是否建议加入调查？",
        ]
    elif is_next:
        question = (
            "请只输出 3–5 条可执行下一步（处置/核实/关联分析），每条一行短句，"
            "按优先级排序。不要前言后语。只依据上下文。"
        )
        suggested = [
            "解释此实体的身份与风险",
            "是否建议创建处置任务？",
        ]

    if object_id:
        system = (
            "你是态势感知指挥决策平台的 AI 助手，风格简洁、可审计。"
            "基于提供的对象上下文作答；涉及证据请引用 [obs:id] 或 [link:id]。"
            "若上下文缺少信息，明确说明「上下文未提供」，禁止编造坐标、关联或观测。"
        )
    else:
        system = (
            "你是态势感知指挥决策平台的 AI 助手。"
            "基于提供的上下文，用中文简洁、专业地回答用户问题。"
            "如果上下文中没有相关信息，请明确说明。"
        )

    answer_prompt = ChatPromptTemplate.from_messages(
        [
            ("system", system),
            ("human", "上下文：{context}\n\n问题：{question}"),
        ]
    )
    chain = answer_prompt | llm
    answer = (
        await chain.ainvoke({"context": str(context), "question": question})
    ).content

    return {
        "answer": answer,
        "type": classification,
        "context": context,
        "citations": citations,
        "suggested": suggested,
    }
