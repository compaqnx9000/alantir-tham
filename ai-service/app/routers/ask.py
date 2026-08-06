import os
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from app.tools import targets, alerts, iot, objects

router = APIRouter()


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

    question = payload.question
    object_id = (payload.object_id or "").strip() or None

    # Object-scoped ask: pin ontology detail as primary context.
    if object_id:
        try:
            raw = await objects.get_object_detail(payload.token, object_id)
            context = objects.summarize_object(raw)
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

    answer_prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "你是态势感知指挥决策平台的 AI 助手。"
                "基于提供的上下文，用中文简洁、专业地回答用户问题。"
                "若上下文是单个对象，请围绕该对象的属性、位置、关联与观测作答；"
                "如果上下文中没有相关信息，请明确说明。",
            ),
            ("human", "上下文：{context}\n\n问题：{question}"),
        ]
    )
    chain = answer_prompt | llm
    answer = (
        await chain.ainvoke({"context": str(context), "question": question})
    ).content

    return {"answer": answer, "type": classification, "context": context}
