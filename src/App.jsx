import { useState } from 'react'
import TripForm from './components/TripForm'
import Itinerary from './components/Itinerary'
import MapView from './components/MapView'
import { generateItinerary } from './services/api'
import Logo from './components/Logo'

/**
 * 解析时长字符串为分钟数
 * 支持："1.5小时", "2小时", "30分钟", "45分"
 */
function parseDuration(duration) {
  if (!duration) return 60
  const hMatch = duration.match(/([\d.]+)\s*小时/)
  const mMatch = duration.match(/(\d+)\s*分钟?/)
  if (hMatch && mMatch) return Math.floor(parseFloat(hMatch[1]) * 60) + parseInt(mMatch[1])
  if (hMatch) return Math.floor(parseFloat(hMatch[1]) * 60)
  if (mMatch) return parseInt(mMatch[1])
  return 60
}

/**
 * 将分钟数格式化为 HH:MM
 */
function formatTime(totalMinutes) {
  const h = Math.floor(totalMinutes / 60) % 24
  const m = totalMinutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/**
 * 调换景点后，按新顺序重新计算时间和交通描述
 * 第一个景点时间不变，后续景点 = 前一个结束时间 + 15分钟缓冲
 * 第一个景点的 transport 标记为从酒店出发
 */
function recalculateTimes(spots) {
  if (!spots || spots.length === 0) return
  // 第一个景点保持原时间
  let prevEnd = parseTimeToMinutes(spots[0].time) + parseDuration(spots[0].duration)

  // 更新第一个景点的交通描述：从酒店出发
  if (spots[0].transport) {
    spots[0] = {
      ...spots[0],
      transport: { ...spots[0].transport, description: '从酒店出发' },
    }
  }

  for (let i = 1; i < spots.length; i++) {
    const buffer = 15 // 15分钟交通缓冲
    const newStart = prevEnd + buffer
    // 向上取整到15分钟
    const roundedStart = Math.ceil(newStart / 15) * 15
    spots[i] = { ...spots[i], time: formatTime(roundedStart) }
    prevEnd = roundedStart + parseDuration(spots[i].duration)
  }
}

function parseTimeToMinutes(time) {
  if (!time) return 540
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export default function App() {
  const [itinerary, setItinerary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [activeSpotIndex, setActiveSpotIndex] = useState(-1)
  const [view, setView] = useState('form')
  const [selectedDays, setSelectedDays] = useState([]) // 选中的天数，空数组=全选
  const [progress, setProgress] = useState(0)

  // 合并后端校准后的坐标（按名称匹配，保留用户已做的排序调整）
  const mergeCoords = (prev, updated) => {
    if (!prev?.schedule || !updated?.schedule) return prev
    const coordMap = new Map()
    for (const day of updated.schedule) {
      for (const s of day.spots || []) {
        if (s.lng && s.lat) coordMap.set(s.name, { lng: s.lng, lat: s.lat })
      }
      if (day.accommodation?.lng && day.accommodation?.lat) {
        coordMap.set(day.accommodation.name, { lng: day.accommodation.lng, lat: day.accommodation.lat })
      }
    }
    return {
      ...prev,
      schedule: prev.schedule.map((day) => ({
        ...day,
        spots: day.spots?.map((s) => (coordMap.has(s.name) ? { ...s, ...coordMap.get(s.name) } : s)),
        accommodation:
          day.accommodation && coordMap.has(day.accommodation.name)
            ? { ...day.accommodation, ...coordMap.get(day.accommodation.name) }
            : day.accommodation,
      })),
    }
  }

  const handleSubmit = async (params) => {
    setLoading(true)
    setError(null)
    setProgress(0)

    try {
      // 真实进度：根据流式接收的字符数估算（压缩后每天约 1100 字符）
      const estimatedChars = (params.days || 3) * 1100 + 500
      const result = await generateItinerary(
        params,
        (receivedChars) => {
          const p = Math.min(Math.round((receivedChars / estimatedChars) * 90), 90)
          setProgress(p)
        },
        (updated) => setItinerary((prev) => mergeCoords(prev, updated))
      )
      setProgress(100)
      setItinerary(result)
      setView('result')
      setActiveSpotIndex(-1)
      setSelectedDays(result.schedule?.map((d) => d.day) || [])
      setProgress(0)
    } catch (err) {
      setProgress(0)
      setError(err.message || '生成行程失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  const handleSpotClick = (spot, index) => {
    setActiveSpotIndex(index)
  }

  const handleReorderSpot = (dayNum, spotIndex, direction) => {
    setItinerary((prev) => {
      const newSchedule = prev.schedule.map((day) => ({ ...day, spots: [...(day.spots || [])] }))
      const dayIdx = newSchedule.findIndex((d) => d.day === dayNum)
      if (dayIdx === -1) return prev

      const spots = newSchedule[dayIdx].spots
      const swapIdx = direction === 'up' ? spotIndex - 1 : spotIndex + 1
      if (swapIdx < 0 || swapIdx >= spots.length) return prev

      ;[spots[spotIndex], spots[swapIdx]] = [spots[swapIdx], spots[spotIndex]]

      // 调换后重新计算时间和交通描述
      recalculateTimes(spots)

      // 更新住宿交通描述（从新的最后一个景点前往酒店）
      if (newSchedule[dayIdx].accommodation?.transport && spots.length > 0) {
        const lastSpot = spots[spots.length - 1]
        newSchedule[dayIdx].accommodation = {
          ...newSchedule[dayIdx].accommodation,
          transport: {
            ...newSchedule[dayIdx].accommodation.transport,
            description: `从${lastSpot.name}前往酒店`,
          },
        }
      }

      return { ...prev, schedule: newSchedule }
    })
    setActiveSpotIndex(-1)
  }

  const handleReset = () => {
    setView('form')
    setItinerary(null)
    setActiveSpotIndex(-1)
    setSelectedDays([])
    setError(null)
    setProgress(0)
  }

  const toggleDay = (day) => {
    setSelectedDays((prev) => {
      if (prev.includes(day)) {
        const next = prev.filter((d) => d !== day)
        return next.length === 0 ? itinerary.schedule.map((d) => d.day) : next
      }
      return [...prev, day].sort((a, b) => a - b)
    })
  }

  const allDaysSelected = itinerary?.schedule?.every((d) => selectedDays.includes(d.day))

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo size={30} />
            <h1 className="text-lg font-bold bg-gradient-to-r from-primary-600 to-accent-500 bg-clip-text text-transparent">
              AI旅行规划师
            </h1>
          </div>
          {view === 'result' && (
            <button onClick={handleReset} className="btn-secondary text-sm py-1.5 px-4">
              重新规划
            </button>
          )}
        </div>
      </header>

      {/* 主内容区 */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {view === 'form' && (
          <div className="max-w-2xl mx-auto">
            {/* Hero */}
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-3">
                想去哪里？AI 帮你规划
              </h2>
              <p className="text-gray-500 text-lg">
                输入目的地和偏好，一键生成个性化旅行行程
              </p>
            </div>

            {/* 表单 */}
            <TripForm onSubmit={handleSubmit} loading={loading} progress={progress} />

            {/* 错误提示 */}
            {error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                {error}
              </div>
            )}
          </div>
        )}

        {view === 'result' && itinerary && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 左列：行程列表 */}
            <div className="order-2 lg:order-1">
              <Itinerary
                data={itinerary}
                onSpotClick={handleSpotClick}
                onReorderSpot={handleReorderSpot}
                activeSpotIndex={activeSpotIndex}
                selectedDays={selectedDays}
              />
            </div>

            {/* 右列：地图 */}
            <div className="order-1 lg:order-2 lg:sticky lg:top-20 lg:self-start">
              {/* 天数筛选 */}
              <div className="mb-3 flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-gray-600 mr-1">显示行程：</span>
                <button
                  onClick={() => setSelectedDays(itinerary.schedule.map((d) => d.day))}
                  className={`chip text-xs ${allDaysSelected ? 'chip-active' : 'chip-inactive'}`}
                >
                  全部
                </button>
                {itinerary.schedule?.map((day, idx) => {
                  const colors = [
                    'border-blue-500 bg-blue-50 text-blue-700',
                    'border-red-500 bg-red-50 text-red-700',
                    'border-emerald-500 bg-emerald-50 text-emerald-700',
                    'border-amber-500 bg-amber-50 text-amber-700',
                    'border-violet-500 bg-violet-50 text-violet-700',
                    'border-pink-500 bg-pink-50 text-pink-700',
                    'border-cyan-500 bg-cyan-50 text-cyan-700',
                  ]
                  const isSelected = selectedDays.includes(day.day)
                  return (
                    <button
                      key={day.day}
                      onClick={() => toggleDay(day.day)}
                      className={`chip text-xs ${
                        isSelected ? colors[idx % colors.length] : 'chip-inactive'
                      }`}
                    >
                      D{day.day}
                    </button>
                  )
                })}
              </div>

              <div className="h-[400px] lg:h-[calc(100vh-10rem)]">
                <MapView
                  itinerary={itinerary}
                  activeSpotIndex={activeSpotIndex}
                  onSpotClick={handleSpotClick}
                  selectedDays={selectedDays}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* 底部 */}
      <footer className="text-center py-6 text-sm text-gray-400">
        <p>AI旅行规划师 · 外滩黑客松 AI Coding 大赛作品</p>
      </footer>
    </div>
  )
}
