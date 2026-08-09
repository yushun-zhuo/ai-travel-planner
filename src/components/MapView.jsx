import { useEffect, useRef, useState, useCallback } from 'react'
import AMapLoader from '@amap/amap-jsapi-loader'

const AMAP_KEY = import.meta.env.VITE_AMAP_KEY
const AMAP_SECURITY_CODE = import.meta.env.VITE_AMAP_SECURITY_CODE

// 不同天数的路线颜色
const DAY_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4',
]

export default function MapView({ itinerary, activeSpotIndex, onSpotClick, selectedDays = [] }) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const markersRef = useRef([])
  const polylinesRef = useRef([])
  const [amapReady, setAmapReady] = useState(false)

  // 初始化地图
  useEffect(() => {
    if (!mapRef.current || !AMAP_KEY || AMAP_KEY === 'your_amap_key_here') return

    // 设置安全密钥（必须在 load 之前）
    window._AMapSecurityConfig = {
      securityJsCode: AMAP_SECURITY_CODE,
    }

    AMapLoader.load({
      key: AMAP_KEY,
      version: '2.0',
      plugins: ['AMap.Driving', 'AMap.Walking'],
    })
      .then((AMap) => {
        const map = new AMap.Map(mapRef.current, {
          zoom: 11,
          viewMode: '2D',
          mapStyle: 'amap://styles/whitesmoke',
        })
        mapInstance.current = map
        setAmapReady(true) // 关键：标记 AMap 已就绪
      })
      .catch((e) => {
        console.error('高德地图加载失败:', e)
      })

    return () => {
      mapInstance.current?.destroy()
    }
  }, [])

  // 清除旧的标记和路线
  const clearOverlays = useCallback(() => {
    markersRef.current.forEach((m) => m.setMap(null))
    polylinesRef.current.forEach((p) => p.setMap(null))
    markersRef.current = []
    polylinesRef.current = []
  }, [])

  // 绘制行程标记（amapReady 加入依赖，解决时序问题）
  useEffect(() => {
    const map = mapInstance.current
    if (!amapReady || !map || !itinerary?.schedule) return

    clearOverlays()

    const AMap = window.AMap
    if (!AMap) return

    const allPoints = []
    let globalIdx = 0

    itinerary.schedule.forEach((day, dayIdx) => {
      // 按天筛选：只显示选中的天数
      if (selectedDays.length > 0 && !selectedDays.includes(day.day)) {
        globalIdx += (day.spots?.length || 0)
        return
      }

      const dayPoints = []
      const color = DAY_COLORS[dayIdx % DAY_COLORS.length]

      // 收集当天所有景点坐标（包含住宿点）
      const allDaySpots = [...(day.spots || [])]
      if (day.accommodation?.lng && day.accommodation?.lat) {
        allDaySpots.push({ ...day.accommodation, type: 'accommodation' })
      }

      allDaySpots.forEach((spot) => {
        if (!spot.lng || !spot.lat) return

        const position = new AMap.LngLat(spot.lng, spot.lat)
        dayPoints.push(position)

        // 只有非住宿点才计入全局编号
        const isAccommodation = spot.type === 'accommodation'
        if (!isAccommodation) {
          allPoints.push({ position, spot, globalIdx, dayIdx, color })
        }

        // 创建自定义标记
        const markerContent = document.createElement('div')

        if (isAccommodation) {
          // 住宿标记：用🏨图标
          markerContent.className = 'flex items-center justify-center w-9 h-9 rounded-full text-base shadow-lg cursor-pointer'
          markerContent.style.backgroundColor = '#1e293b'
          markerContent.innerHTML = '<span>🏨</span>'
        } else {
          markerContent.className = 'flex items-center justify-center w-8 h-8 rounded-full text-white text-xs font-bold shadow-lg cursor-pointer transition-transform hover:scale-125'
          markerContent.style.backgroundColor = color
          markerContent.innerHTML = `<span>${globalIdx + 1}</span>`

          if (globalIdx === activeSpotIndex) {
            markerContent.style.transform = 'scale(1.4)'
            markerContent.style.zIndex = '999'
            markerContent.style.boxShadow = `0 0 0 4px ${color}40`
          }
        }

        const marker = new AMap.Marker({
          position,
          content: markerContent,
          offset: new AMap.Pixel(-16, -16),
        })

        // 信息窗体
        const infoContent = isAccommodation
          ? `<div style="padding:8px;min-width:180px;">
              <div style="font-weight:bold;font-size:14px;margin-bottom:4px;">🏨 ${spot.name}</div>
              <div style="font-size:12px;color:#666;">${spot.description || ''}</div>
              ${spot.cost ? `<div style="font-size:12px;color:#888;margin-top:4px;">💰 ${spot.cost}</div>` : ''}
            </div>`
          : `<div style="padding:8px;min-width:180px;">
              <div style="font-weight:bold;font-size:14px;margin-bottom:4px;">${spot.name}</div>
              <div style="font-size:12px;color:#666;margin-bottom:4px;">${spot.time} · ${spot.duration}</div>
              <div style="font-size:12px;color:#888;">${spot.description || ''}</div>
              ${spot.tips ? `<div style="font-size:11px;color:#d97706;margin-top:4px;">💡 ${spot.tips}</div>` : ''}
            </div>`

        const infoWindow = new AMap.InfoWindow({
          content: infoContent,
          offset: new AMap.Pixel(0, -20),
        })

        marker.on('click', () => {
          infoWindow.open(map, position)
          if (!isAccommodation) {
            onSpotClick?.(spot, globalIdx)
          }
        })

        marker.setMap(map)
        markersRef.current.push(marker)

        if (!isAccommodation) globalIdx++
      })

      // 绘制每天的路线（包含住宿点作为终点）
      if (dayPoints.length > 1) {
        const polyline = new AMap.Polyline({
          path: dayPoints,
          strokeColor: color,
          strokeWeight: 4,
          strokeOpacity: 0.8,
          strokeStyle: 'solid',
          lineJoin: 'round',
          lineCap: 'round',
          showDir: true,
        })
        polyline.setMap(map)
        polylinesRef.current.push(polyline)
      }
    })

    // 自适应视野
    if (markersRef.current.length > 0) {
      map.setFitView(markersRef.current, false, [60, 60, 60, 60], 15)
    }
  }, [itinerary, activeSpotIndex, amapReady, clearOverlays, onSpotClick, selectedDays])

  // 没有 Key 时的提示
  if (!AMAP_KEY || AMAP_KEY === 'your_amap_key_here') {
    return (
      <div className="h-full min-h-[300px] flex items-center justify-center bg-gray-100 rounded-2xl border-2 border-dashed border-gray-300">
        <div className="text-center text-gray-500 p-6">
          <div className="text-4xl mb-3">🗺️</div>
          <p className="font-semibold mb-1">地图待配置</p>
          <p className="text-sm">请在 .env 文件中配置高德地图 API Key</p>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={mapRef}
      className="h-full min-h-[300px] w-full rounded-2xl overflow-hidden shadow-inner"
    />
  )
}
