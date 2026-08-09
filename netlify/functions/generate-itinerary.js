// Netlify Function: 调用通义千问生成旅行行程
// 使用 DashScope 兼容 OpenAI 的接口格式

const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY
const DASHSCOPE_API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
const AMAP_KEY = process.env.AMAP_WEB_KEY || process.env.VITE_AMAP_KEY || process.env.AMAP_KEY

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

// 函数整体时间预算（毫秒）：必须在网关超时前主动返回，避免被强制终止
const TOTAL_BUDGET_MS = 26000
// POI 校准整体时间预算（毫秒），超时则回退使用 AI 输出的坐标，确保不触发网关超时
const GEOCODE_BUDGET_MS = 4000

// 带超时的 fetch，防止单个 POI 请求卡住整个函数
async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function geocodeSpot(spot, city) {
  if (!AMAP_KEY || !spot.name) return spot
  try {
    const keyword = spot.name.includes(city) ? spot.name : `${city}${spot.name}`
    const url = `https://restapi.amap.com/v3/place/text?keywords=${encodeURIComponent(keyword)}&city=${encodeURIComponent(city)}&key=${AMAP_KEY}&output=json&offset=1`
    const res = await fetchWithTimeout(url, {}, 5000)
    const data = await res.json()
    if (data.status === '1' && data.pois?.length > 0) {
      const [lng, lat] = data.pois[0].location.split(',').map(Number)
      return { ...spot, lng, lat }
    }
  } catch (e) {
    console.warn(`POI 搜索失败: ${spot.name}`, e.message)
  }
  return spot
}

async function geocodeItinerary(itinerary) {
  if (!AMAP_KEY || !itinerary?.schedule) return itinerary
  const city = itinerary.destination

  // 并行校准所有景点坐标，大幅缩短总耗时
  const allTasks = []
  for (const day of itinerary.schedule) {
    if (day.spots) {
      allTasks.push(...day.spots.map((spot) => geocodeSpot(spot, city)))
    }
    if (day.accommodation) {
      allTasks.push(geocodeSpot(day.accommodation, city))
    }
  }
  const results = await Promise.all(allTasks)
  let idx = 0
  for (const day of itinerary.schedule) {
    if (day.spots) {
      day.spots = results.slice(idx, idx + day.spots.length)
      idx += day.spots.length
    }
    if (day.accommodation) {
      day.accommodation = results[idx++]
    }
  }
  return itinerary
}

function buildPrompt({ destination, days, budget, preferences, origin, travelers, specialRequests, arrivalTime, arrivalStation }) {
  const budgetMap = {
    budget: '经济实惠（人均200-500元/天，住快捷酒店，吃当地平价小吃）',
    moderate: '舒适出行（人均500-1000元/天，住中档酒店，可体验特色餐厅）',
    luxury: '品质享受（人均1000元以上/天，住高端酒店，精致餐饮和私人体验）',
  }

  const prefMap = {
    food: '美食探店（当地特色美食、网红餐厅、小吃街）',
    culture: '文化历史（博物馆、古迹、人文景点、非遗体验）',
    outdoor: '户外自然（自然风光、徒步路线、公园、露营地）',
    family: '亲子游乐（主题乐园、科技馆、适合儿童的景点）',
    shopping: '购物休闲（商圈、特色市集、纪念品店）',
    nightlife: '夜生活（酒吧街、夜市、演出、灯光秀）',
  }

  const prefText = preferences
    .map((p) => prefMap[p])
    .filter(Boolean)
    .join('、')

  const originInstruction = origin
    ? `出发城市：${origin}。请在 transport_to_destination 中推荐从${origin}到${destination}的交通方式。`
    : '未指定出发城市，transport_to_destination 填到达目的地的一般建议即可。'

  const travelersInfo = travelers
    ? `出行人数：${travelers}人。请根据人数推荐合适的交通方式、住宿房型和餐厅。`
    : ''

  const specialInfo = specialRequests
    ? `特殊要求：${specialRequests}。请严格遵守，在行程中体现这些要求（如避开某些场所、调整饮食推荐等）。`
    : ''

  const arrivalInfo = (arrivalTime || arrivalStation)
    ? `到达信息：${arrivalTime ? `预计到达时间 ${arrivalTime}` : ''}${arrivalTime && arrivalStation ? '，' : ''}${arrivalStation ? `到达站点「${arrivalStation}」` : ''}。请据此规划第一天行程：用户到达后应先前往酒店办理入住、放下行李，然后再开始景点游览。根据到达时间安排第一天可游览的景点数量（如下午到达只能安排1-2个景点）。第一天第一个景点应从酒店或到达站点附近的景点开始，优先安排距离酒店近的景点。`
    : ''

  return `你是一个专业的旅行规划师。请为用户规划一个去「${destination}」旅行 ${days} 天的行程。

${originInstruction}
${travelersInfo}
${specialInfo}
${arrivalInfo}
预算等级：${budgetMap[budget] || budgetMap.moderate}
旅行偏好：${prefText || '综合推荐'}

请严格按照以下 JSON 格式输出，不要添加任何多余文字：

{
  "title": "${destination} X日XX游（起一个有吸引力的行程标题）",
  "destination": "${destination}",
  "days": ${days},
  "budget": "${budget}",
  "preferences": ${JSON.stringify(preferences)},
  "transport_to_destination": {
    "mode": "高铁/飞机/自驾/大巴",
    "description": "简要描述，含耗时和价格",
    "tips": "一句话购票建议"
  },
  "schedule": [
    {
      "day": 1,
      "title": "当天主题（8字以内）",
      "spots": [
        {
          "name": "景点名称（必须是${destination}真实存在的景点/餐厅/地点）",
          "time": "09:00",
          "duration": "1.5小时",
          "type": "food|culture|outdoor|family|shopping|nightlife",
          "description": "20字以内描述",
          "lng": 经度（数字，真实高德坐标）,
          "lat": 纬度（数字，真实高德坐标）,
          "tips": "10字以内小贴士",
          "cost": "预估花费",
          "transport": {
            "mode": "地铁/公交/打车/步行/骑行",
            "duration": "约XX分钟",
            "cost": "约X元",
            "description": "15字以内路线提示"
          }
        }
      ],
      "accommodation": {
        "name": "酒店/民宿名称（${destination}真实存在）",
        "description": "15字以内位置特点",
        "lng": 经度,
        "lat": 纬度,
        "cost": "约XXX元/晚",
        "tips": "10字以内入住建议",
        "transport": {
          "mode": "打车/地铁/步行",
          "duration": "约XX分钟"
        }
      }
    }
  ]
}

要求：
1. 每天安排 3-4 个景点/活动（含午晚餐推荐），严格控制文本长度
2. 同一天的景点要地理位置相近，减少绕路
3. lng/lat 必须是真实高德坐标（GCJ-02坐标系）
4. 每个景点（除第一个外）都必须有 transport 字段，说明从上一个地点如何到达
5. 第一天第一个景点的 transport 说明从酒店或车站如何到达
6. 每天必须有 accommodation 推荐，包含真实酒店名称和坐标
7. 午餐和晚餐推荐穿插在行程中
8. 行程安排要考虑开放时间
10. 第一天行程要考虑用户的到达时间，先入住酒店再开始游览
11. 每天的住宿推荐尽量靠近当天最后的景点或第二天第一个景点
12. 只输出 JSON`
}

// 精简版 Prompt：输出量约为完整版一半，用于完整生成超时后的快速重试
function buildCompactPrompt({ destination, days, preferences, specialRequests }) {
  const prefText = preferences?.length ? preferences.join('、') : '综合'
  return `规划「${destination}${days}天旅行，偏好：${prefText}。${specialRequests ? `要求：${specialRequests}。` : ''}直接输出JSON，格式：{"title":"标题","destination":"${destination}","days":${days},"schedule":[{"day":1,"title":"主题","spots":[{"name":"真实景点名","time":"09:00","duration":"1.5小时","type":"culture","description":"15字内","lng":经度,"lat":纬度,"tips":"10字内","cost":"花费","transport":{"mode":"地铁","duration":"约15分钟","description":"10字内"}}],"accommodation":{"name":"真实酒店名","description":"10字内","lng":经度,"lat":纬度,"cost":"约300元/晚"}}]}。每天3个景点，坐标用真实高德GCJ-02值，只输出JSON。`
}

// 工具函数：返回 JSON Response
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  })
}

export default async (req, context) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  if (!DASHSCOPE_API_KEY) {
    return jsonResponse({ error: '未配置 DASHSCOPE_API_KEY' }, 500)
  }

  try {
    const { destination, days, budget, preferences, origin, travelers, specialRequests, arrivalTime, arrivalStation } = await req.json()

    if (!destination || !days) {
      return jsonResponse({ error: '缺少必要参数：destination, days' }, 400)
    }

    const prompt = buildPrompt({ destination, days, budget, preferences, origin, travelers, specialRequests, arrivalTime, arrivalStation })

    const startTime = Date.now()
    const remainingBudget = () => TOTAL_BUDGET_MS - (Date.now() - startTime) - GEOCODE_BUDGET_MS - 500

    // 带超时的 AI 调用
    const callAI = async (content, budgetMs) => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), budgetMs)
      try {
        const res = await fetch(DASHSCOPE_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'qwen-turbo',
            messages: [
              { role: 'system', content: '你是一个专业的中国旅行规划师，擅长根据用户偏好规划合理的旅行行程。你只输出JSON格式的结果。' },
              { role: 'user', content },
            ],
            temperature: 0.7,
            max_tokens: 6000,
            response_format: { type: 'json_object' },
          }),
          signal: controller.signal,
        })
        if (!res.ok) {
          const errText = await res.text()
          console.error('DashScope API error:', errText)
          return null
        }
        const data = await res.json()
        return data.choices?.[0]?.message?.content || null
      } catch (e) {
        if (e.name === 'AbortError') return null
        throw e
      } finally {
        clearTimeout(timer)
      }
    }

    // 两级策略：先试完整版（14秒预算），超时则用精简版重试剩余预算
    let content = await callAI(prompt, Math.min(14000, remainingBudget()))
    if (!content && remainingBudget() > 5000) {
      console.log('完整版生成超时，使用精简版重试')
      content = await callAI(buildCompactPrompt({ destination, days, preferences, specialRequests }), remainingBudget())
    }

    if (!content) {
      return jsonResponse({ error: 'AI 生成超时，请减少旅行天数或稍后重试' }, 504)
    }

    // 解析 JSON 结果
    let itinerary
    try {
      itinerary = JSON.parse(content)
    } catch {
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/)
      if (jsonMatch) itinerary = JSON.parse(jsonMatch[1])
      else throw new Error('无法解析 AI 返回的内容')
    }

    // 使用高德 POI 搜索校准景点坐标（带整体时间预算，超时回退 AI 坐标）
    const elapsed = Date.now() - startTime
    const geocodeBudget = Math.max(0, Math.min(GEOCODE_BUDGET_MS, TOTAL_BUDGET_MS - elapsed - 500))
    itinerary = await Promise.race([
      geocodeItinerary(itinerary),
      delay(geocodeBudget).then(() => itinerary),
    ])

    return jsonResponse(itinerary, 200)
  } catch (err) {
    console.error('生成行程失败:', err)
    return jsonResponse({ error: err.message || '服务器内部错误' }, 500)
  }
}
