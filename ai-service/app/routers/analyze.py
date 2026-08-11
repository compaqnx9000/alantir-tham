import os
from typing import Any, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from app.tools import targets, alerts, iot

router = APIRouter()


class AnalyzeRequest(BaseModel):
    type: str
    token: str
    question: str = ""
    # Investigation-scoped briefing context from COP (pins + nearby + alerts).
    context: Optional[dict[str, Any]] = None


PROMPTS = {
    "summary": "你是一位态势感知分析师。请根据以下 tracks、alerts、iot 数据，用中文生成一段不超过 300 字的态势摘要。",
    "anomaly": "你是一位异常检测专家。请根据以下 tracks、alerts、iot 数据，指出当前最突出的异常点，并给出简要原因和应对建议。",
    "forecast": "你是一位态势预测专家。请基于以下最近数据趋势，预测未来 30 分钟至 2 小时可能的发展，并给出置信度。",
    "report": "你是一位作战态势报告撰写员。请根据以下数据生成一份结构化态势报告，包含当前态势、关键威胁、资源状态和应对建议。",
    "investigation": (
        "你是一位调查案件作战简报撰写员。请仅依据用户提供的调查上下文（案件备注、钉选对象、邻近对象、关联告警/任务），"
        "用中文生成结构化作战简报，严格使用以下小节标题（按顺序）：\n"
        "1. 态势概述\n"
        "2. 关键实体与邻近关系\n"
        "3. 告警与风险\n"
        "4. 建议行动\n"
        "要求：不超过 450 字；只使用给定事实，不要编造坐标/身份；若某类数据缺失请明确写「无」。"
        "不要输出 Markdown 代码块。"
    ),
    "coa": (
        "你是作战行动方案（COA）参谋。仅依据给定调查/告警上下文，生成 2～4 个互斥备选行动方案。\n"
        "必须只输出一个 JSON 数组（不要 Markdown 代码围栏、不要前后说明），元素形如：\n"
        '{"title":"短标题","summary":"含评分理由的中文摘要≤120字",'
        '"score":{"risk":1-5,"cost":1-5,"time":1-5,"feasibility":1-5,"rationale":"一句评分理由"},'
        '"steps":[{"id":"s1","label":"步骤中文"}]}\n'
        "规则：分数为整数 1–5；steps 3～6 步；方案之间策略差异明显；勿编造未给出的坐标/身份。"
    ),
    "coa_review": (
        "你是 COA 参谋。仅依据给定的单个行动方案 JSON（及可选调查上下文），用中文输出：\n"
        "1) 方案要点；2) 风险与假设；3) 建议下一步（3–5 条短句）。\n"
        "不超过 250 字；勿编造未给出的事实；不要输出 Markdown 代码围栏。"
    ),
}


@router.post("/analyze")
async def analyze(payload: AnalyzeRequest):
    if payload.type not in PROMPTS:
        raise HTTPException(
            status_code=400,
            detail="type must be summary, anomaly, forecast, report, investigation, coa or coa_review",
        )

    llm = ChatOpenAI(
        model=os.getenv("LLM_MODEL", "gpt-3.5-turbo"),
        temperature=0.2 if payload.type in ("coa", "coa_review") else 0,
        openai_api_key=os.getenv("OPENAI_API_KEY"),
        openai_api_base=os.getenv("OPENAI_BASE_URL"),
    )

    system = PROMPTS[payload.type]
    if payload.question:
        system += f"\n用户额外关注点：{payload.question}"

    if payload.type in ("investigation", "coa", "coa_review"):
        if not payload.context or not isinstance(payload.context, dict):
            raise HTTPException(
                status_code=400, detail=f"{payload.type} analyze requires context"
            )
        context = payload.context
    else:
        tracks = await targets.get_active_targets(payload.token)
        active_alerts = await alerts.get_recent_alerts(payload.token, "new")
        iot_data = await iot.get_latest_iot(payload.token, 20)
        context = {
            "active_tracks": tracks,
            "active_alerts": active_alerts,
            "recent_iot": iot_data,
        }

    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", system),
            ("human", "数据：{context}"),
        ]
    )
    chain = prompt | llm
    result = (await chain.ainvoke({"context": str(context)})).content

    return {"result": result, "type": payload.type, "context": context}
