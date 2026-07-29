import os
from fastapi import APIRouter
from pydantic import BaseModel
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from app.tools import targets, alerts, iot

router = APIRouter()


class AskRequest(BaseModel):
    question: str
    token: str


@router.post("/ask")
async def ask(payload: AskRequest):
    llm = ChatOpenAI(
        model=os.getenv("LLM_MODEL", "gpt-3.5-turbo"),
        temperature=0,
        openai_api_key=os.getenv("OPENAI_API_KEY"),
        openai_api_base=os.getenv("OPENAI_BASE_URL"),
    )

    question = payload.question

    classify_prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "你是态势感知平台的分类助手。请将用户问题归类为以下之一：target（目标位置/跟踪）、alert（告警）、iot（传感器数据）、other（其他）。只输出一个单词，不要解释。",
            ),
            ("human", "{question}"),
        ]
    )
    classifier = classify_prompt | llm
    classification = (await classifier.ainvoke({"question": question})).content.strip().lower()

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
                "你是态势感知指挥决策平台的 AI 助手。基于提供的上下文，用中文简洁、专业地回答用户问题。如果上下文中没有相关信息，请明确说明。",
            ),
            ("human", "上下文：{context}\n\n问题：{question}"),
        ]
    )
    chain = answer_prompt | llm
    answer = (await chain.ainvoke({"context": str(context), "question": question})).content

    return {"answer": answer, "type": classification, "context": context}
