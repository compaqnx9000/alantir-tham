import os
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


PROMPTS = {
    "summary": "你是一位态势感知分析师。请根据以下 tracks、alerts、iot 数据，用中文生成一段不超过 300 字的态势摘要。",
    "anomaly": "你是一位异常检测专家。请根据以下 tracks、alerts、iot 数据，指出当前最突出的异常点，并给出简要原因和应对建议。",
    "forecast": "你是一位态势预测专家。请基于以下最近数据趋势，预测未来 30 分钟至 2 小时可能的发展，并给出置信度。",
    "report": "你是一位作战态势报告撰写员。请根据以下数据生成一份结构化态势报告，包含当前态势、关键威胁、资源状态和应对建议。",
}


@router.post("/analyze")
async def analyze(payload: AnalyzeRequest):
    if payload.type not in PROMPTS:
        raise HTTPException(status_code=400, detail="type must be summary, anomaly, forecast or report")

    llm = ChatOpenAI(
        model=os.getenv("LLM_MODEL", "gpt-3.5-turbo"),
        temperature=0,
        openai_api_key=os.getenv("OPENAI_API_KEY"),
        openai_api_base=os.getenv("OPENAI_BASE_URL"),
    )

    system = PROMPTS[payload.type]
    if payload.question:
        system += f"\n用户额外关注点：{payload.question}"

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
