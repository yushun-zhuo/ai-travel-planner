/**
 * 调用通义千问 API 生成旅行行程
 * 使用 DashScope 兼容 OpenAI 的接口格式
 */
export async function generateItinerary({ destination, days, budget, preferences }) {
  const response = await fetch('/api/generate-itinerary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destination, days, budget, preferences }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err.error || `请求失败 (${response.status})`)
  }

  return response.json()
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
