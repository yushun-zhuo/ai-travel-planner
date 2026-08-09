// 本地开发服务器 - 处理 API 请求
// 仅在开发环境使用，生产环境由 Netlify Functions 处理

import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json())

const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY
const DASHSCOPE_API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
const AMAP_KEY = process.env.AMAP_WEB_KEY || process.env.VITE_AMAP_KEY || process.env.AMAP_KEY

/**
 * 使用高德 POI 搜索校准景点坐标
 * AI 生成的坐标可能不准确，用景点名称在城市中搜索真实坐标
 */
const delay = (ms) => new Promise((r) => setTimeout(r, ms))

// POI 校准整体时间预算（毫秒），超时则回退使用 AI 输出的坐标
const GEOCODE_BUDGET_MS = 4000

async function geocodeSpot(spot, city) {
  if (!AMAP_KEY || !spot.name) return spot
  try {
    const keyword = spot.name.includes(city) ? spot.name : `${city}${spot.name}`
    const url = `https://restapi.amap.com/v3/place/text?keywords=${encodeURIComponent(keyword)}&city=${encodeURIComponent(city)}&key=${AMAP_KEY}&output=json&offset=1`
    const res = await fetch(url)
    const data = await res.json()
    if (data.status === '1' && data.pois?.length > 0) {
      const [lng, lat] = data.pois[0].location.split(',').map(Number)
      console.log(`  📍 ${spot.name}: ${spot.lng?.toFixed(4)},${spot.lat?.toFixed(4)} → ${lng},${lat}`)
      return { ...spot, lng, lat }
    } else {
      console.log(`  ⚠️ ${spot.name}: POI 未找到 (${data.info})`)
    }
  } catch (e) {
    console.warn(`  ❌ ${spot.name}: ${e.message}`)
  }
  return spot
}

async function geocodeItinerary(itinerary) {
  if (!AMAP_KEY || !itinerary?.schedule) return itinerary
  const city = itinerary.destination
  console.log(`\n🔍 开始校准景点坐标（城市: ${city}）...`)

  // 串行执行，每个请求间隔 200ms，避免触发高德 QPS 限制
  for (const day of itinerary.schedule) {
    if (day.spots) {
      for (let i = 0; i < day.spots.length; i++) {
        day.spots[i] = await geocodeSpot(day.spots[i], city)
        await delay(200)
      }
    }
    if (day.accommodation) {
      day.accommodation = await geocodeSpot(day.accommodation, city)
      await delay(200)
    }
  }
  console.log('✅ 景点坐标校准完成\n')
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
  const prefText = preferences.map((p) => prefMap[p]).filter(Boolean).join('、')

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
    "mode": "高铁/飞机/自驾/大巴（推荐从出发地到目的地的主要交通方式）",
    "description": "简要描述，如：上海虹桥→成都东站，约12小时，二等座约800元",
    "tips": "购票建议或注意事项"
  },
  "schedule": [
    {
      "day": 1,
      "title": "当天的主题（简短有创意）",
      "spots": [
        {
          "name": "景点名称（必须是${destination}真实存在的景点/餐厅/地点）",
          "time": "09:00",
          "duration": "1.5小时",
          "type": "food|culture|outdoor|family|shopping|nightlife",
          "description": "简短描述，30字以内",
          "lng": 经度（数字，真实高德坐标）,
          "lat": 纬度（数字，真实高德坐标）,
          "tips": "一句话小贴士",
          "cost": "预估花费",
          "transport": {
            "mode": "地铁/公交/打车/步行/骑行（从上一个地点到此处的交通方式）",
            "duration": "约XX分钟",
            "cost": "约X元（如适用）",
            "description": "具体路线提示，如：地铁2号线春熙路站→天府广场站"
          }
        }
      ],
      "accommodation": {
        "name": "酒店/民宿名称（${destination}真实存在的住宿）",
        "description": "位置和一句话特点描述",
        "lng": 经度,
        "lat": 纬度,
        "cost": "约XXX元/晚",
        "tips": "入住建议",
        "transport": {
          "mode": "打车/地铁/步行（从最后一个景点到酒店）",
          "duration": "约XX分钟"
        }
      }
    }
  ]
}

要求：
1. 每天安排 3-5 个景点/活动，包含早中晚合理时间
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

app.post('/api/generate-itinerary', async (req, res) => {
  if (!DASHSCOPE_API_KEY) {
    return res.status(500).json({ error: '未配置 DASHSCOPE_API_KEY' })
  }

  try {
    const { destination, days, budget, preferences, origin, travelers, specialRequests, arrivalTime, arrivalStation } = req.body
    if (!destination || !days) {
      return res.status(400).json({ error: '缺少必要参数' })
    }

    const prompt = buildPrompt({ destination, days, budget, preferences, origin, travelers, specialRequests, arrivalTime, arrivalStation })

    const aiResponse = await fetch(DASHSCOPE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'qwen-turbo',
        messages: [
          { role: 'system', content: '你是一个专业的中国旅行规划师，擅长根据用户偏好规划合理的旅行行程。你只输出JSON格式的结果。' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 8000,
        response_format: { type: 'json_object' },
      }),
    })

    if (!aiResponse.ok) {
      const errText = await aiResponse.text()
      console.error('DashScope API error:', errText)
      return res.status(502).json({ error: 'AI 服务调用失败，请稍后重试' })
    }

    const aiData = await aiResponse.json()
    const content = aiData.choices?.[0]?.message?.content
    if (!content) return res.status(502).json({ error: 'AI 未返回有效内容' })

    let itinerary
    try {
      itinerary = JSON.parse(content)
    } catch {
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/)
      if (jsonMatch) itinerary = JSON.parse(jsonMatch[1])
      else throw new Error('无法解析 AI 返回的内容')
    }

    // 使用高德 POI 搜索校准景点坐标（带整体时间预算，超时回退 AI 坐标）
    itinerary = await Promise.race([
      geocodeItinerary(itinerary),
      delay(GEOCODE_BUDGET_MS).then(() => itinerary),
    ])

    return res.json(itinerary)
  } catch (err) {
    console.error('生成行程失败:', err)
    return res.status(500).json({ error: err.message })
  }
})

app.listen(3001, () => {
  console.log('✅ API 服务器已启动: http://localhost:3001')
  console.log(`   DashScope Key: ${DASHSCOPE_API_KEY ? '已配置' : '❌ 未配置'}`)
  console.log(`   高德地图 Key: ${AMAP_KEY ? '已配置' : '❌ 未配置（坐标校准不可用）'}`)
})
