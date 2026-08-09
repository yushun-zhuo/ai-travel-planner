/**
 * 调用后端接口生成旅行行程（SSE 流式）
 * 边生成边接收增量内容，onProgress 回调接收已接收字符数用于真实进度展示
 */
export async function generateItinerary(params, onProgress) {
  const response = await fetch('/api/generate-itinerary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })

  const contentType = response.headers.get('content-type') || ''

  // 非流式响应（错误情况）：保持原有处理
  if (!response.ok || contentType.includes('application/json')) {
    const err = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(err.error || `请求失败 (${response.status})`)
    return err
  }

  // SSE 流式响应：逐块读取并解析
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let received = 0
  let result = null

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split('\n\n')
    buffer = events.pop()
    for (const event of events) {
      const line = event.replace(/^data: /, '').trim()
      if (!line) continue
      let evt
      try {
        evt = JSON.parse(line)
      } catch {
        continue
      }
      if (evt.error) throw new Error(evt.error)
      if (evt.done) {
        result = evt.itinerary
      } else if (evt.d) {
        received += evt.d.length
        onProgress?.(received)
      }
      // evt.hb 为心跳包，忽略
    }
  }

  if (!result) throw new Error('未收到完整行程数据，请重试')
  return result
}

/**
 * 使用高德地理编码将地名转为坐标
 */
export async function geocodeAddress(address, amapKey) {
  const url = `https://restapi.amap.com/v3/geocode/geo?address=${encodeURIComponent(address)}&key=${amapKey}`
  const res = await fetch(url)
  const data = await res.json()
  if (data.status === '1' && data.geocodes?.length > 0) {
    const [lng, lat] = data.geocodes[0].location.split(',').map(Number)
    return { lng, lat }
  }
  return null
}

/**
 * 使用高德 POI 搜索景点坐标
 */
export async function searchPOI(keyword, city, amapKey) {
  const url = `https://restapi.amap.com/v3/place/text?keywords=${encodeURIComponent(keyword)}&city=${encodeURIComponent(city)}&key=${amapKey}&output=json&offset=1`
  const res = await fetch(url)
  const data = await res.json()
  if (data.status === '1' && data.pois?.length > 0) {
    const [lng, lat] = data.pois[0].location.split(',').map(Number)
    return { lng, lat, name: data.pois[0].name }
  }
  return null
}
