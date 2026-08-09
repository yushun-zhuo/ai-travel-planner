import { PREFERENCES } from '../constants'

const typeColors = {
  food: { bg: 'bg-orange-100', text: 'text-orange-700' },
  culture: { bg: 'bg-amber-100', text: 'text-amber-700' },
  outdoor: { bg: 'bg-green-100', text: 'text-green-700' },
  family: { bg: 'bg-pink-100', text: 'text-pink-700' },
  shopping: { bg: 'bg-purple-100', text: 'text-purple-700' },
  nightlife: { bg: 'bg-indigo-100', text: 'text-indigo-700' },
}

const transportIcons = {
  '地铁': '🚇', '公交': '🚌', '打车': '🚕', '步行': '🚶',
  '自驾': '🚗', '骑行': '🚲', '高铁': '🚄', '飞机': '✈️',
  '火车': '🚆', '大巴': '🚌', '轮渡': '⛴️', '包车': '🚐',
}

function getTransportIcon(transport) {
  if (!transport) return '🚶'
  for (const [key, icon] of Object.entries(transportIcons)) {
    if (transport.includes(key)) return icon
  }
  return '🚗'
}

function getTypeColor(type) {
  return typeColors[type] || typeColors.culture
}

function getPreferenceLabel(id) {
  return PREFERENCES.find((p) => p.id === id)?.label || id
}

export default function Itinerary({ data, onSpotClick, onReorderSpot, activeSpotIndex, selectedDays = [] }) {
  if (!data) return null

  const { title, schedule, preferences, transport_to_destination } = data

  // 按选中天数筛选
  const filteredSchedule = selectedDays.length > 0
    ? schedule?.filter((d) => selectedDays.includes(d.day))
    : schedule

  const totalSpots = filteredSchedule?.reduce((sum, day) => sum + (day.spots?.length || 0), 0) || 0

  // 计算景点在地图上的编号（与 MapView 的 globalIdx 一致）
  // MapView 遍历全量 schedule，过滤掉的天跳过，globalIdx 只对非过滤天递增
  const getSpotMapIndex = (dayObj, spotIdx) => {
    let index = 0
    for (const day of schedule) {
      if (selectedDays.length > 0 && !selectedDays.includes(day.day)) continue
      if (day.day === dayObj.day) return index + spotIdx
      index += day.spots?.length || 0
    }
    return index + spotIdx
  }

  return (
    <div className="space-y-4">
      {/* 行程概览 */}
      <div className="card bg-gradient-to-r from-primary-600 to-accent-600 text-white">
        <h2 className="text-xl font-bold mb-2">{title}</h2>
        <div className="flex flex-wrap gap-3 text-sm opacity-90">
          <span>{filteredSchedule?.length || 0} 天行程</span>
          <span>·</span>
          <span>{totalSpots} 个景点</span>
          <span>·</span>
          <span>{preferences?.map(getPreferenceLabel).join('、')}</span>
        </div>
      </div>

      {/* 大交通：出发地 → 目的地 */}
      {transport_to_destination && (
        <div className="card border-l-4 border-l-blue-500 bg-blue-50">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">{getTransportIcon(transport_to_destination.mode)}</span>
            <span className="font-bold text-blue-800">前往目的地</span>
          </div>
          <p className="text-sm text-blue-700">
            {transport_to_destination.mode} · {transport_to_destination.description}
          </p>
          {transport_to_destination.tips && (
            <p className="text-xs text-blue-600 mt-1">💡 {transport_to_destination.tips}</p>
          )}
        </div>
      )}

      {/* 按天展示 */}
      {filteredSchedule?.map((day) => (
        <div key={day.day} className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm">
              D{day.day}
            </div>
            <div>
              <h3 className="font-bold text-gray-800">{day.title}</h3>
            </div>
          </div>

          <div className="ml-5 border-l-2 border-primary-200 pl-5 space-y-2">
            {day.spots?.map((spot, idx) => {
              const colors = getTypeColor(spot.type)
              const mapIdx = getSpotMapIndex(day, idx)
              const isActive = mapIdx === activeSpotIndex
              const isFirst = idx === 0
              const isLast = idx === (day.spots?.length || 0) - 1

              return (
                <div key={idx} className="space-y-2">
                  {/* 交通信息（从上一个地点到当前地点） */}
                  {spot.transport && (
                    <div className="flex items-center gap-2 text-xs text-gray-500 py-1">
                      <span>{getTransportIcon(spot.transport.mode)}</span>
                      <span className="font-medium">{spot.transport.mode}</span>
                      <span>·</span>
                      <span>{spot.transport.duration}</span>
                      {spot.transport.cost && (
                        <>
                          <span>·</span>
                          <span>{spot.transport.cost}</span>
                        </>
                      )}
                      {spot.transport.description && (
                        <span className="text-gray-400">({spot.transport.description})</span>
                      )}
                    </div>
                  )}

                  {/* 景点卡片 */}
                  <div
                    onClick={() => onSpotClick?.(spot, mapIdx)}
                    className={`card cursor-pointer transition-all duration-200 ${
                      isActive
                        ? 'ring-2 ring-primary-500 shadow-md'
                        : 'hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {/* 编号徽章，与地图数字对应 */}
                        <span
                          className="flex-shrink-0 w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shadow"
                          style={{ backgroundColor: ['#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6','#ec4899','#06b6d4'][(schedule?.findIndex(d => d.day === day.day) ?? 0) % 7] }}
                        >
                          {mapIdx + 1}
                        </span>
                        <span className="text-sm font-mono text-primary-600 font-semibold bg-primary-50 px-2 py-0.5 rounded-lg">
                          {spot.time}
                        </span>
                        <h4 className="font-bold text-gray-800">{spot.name}</h4>
                      </div>
                      <div className="flex items-center gap-1">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full ${colors.bg} ${colors.text}`}
                        >
                          {getPreferenceLabel(spot.type)}
                        </span>
                        {/* 排序按钮 */}
                        <div className="flex flex-col ml-1 -mr-1">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onReorderSpot?.(day.day, idx, 'up') }}
                            disabled={isFirst}
                            className={`p-0.5 rounded text-xs leading-none ${isFirst ? 'text-gray-200 cursor-not-allowed' : 'text-gray-400 hover:text-primary-600 hover:bg-primary-50'}`}
                            title="上移"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onReorderSpot?.(day.day, idx, 'down') }}
                            disabled={isLast}
                            className={`p-0.5 rounded text-xs leading-none ${isLast ? 'text-gray-200 cursor-not-allowed' : 'text-gray-400 hover:text-primary-600 hover:bg-primary-50'}`}
                            title="下移"
                          >
                            ▼
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="text-sm text-gray-600 mb-2">{spot.description}</p>

                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span>⏱ {spot.duration}</span>
                      <span>💵 {spot.cost}</span>
                    </div>

                    {spot.tips && (
                      <div className="mt-2 text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-1.5">
                        💡 {spot.tips}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}

            {/* 住宿推荐 */}
            {day.accommodation && (
              <div className="space-y-2">
                {/* 从最后景点到酒店的交通 */}
                {day.accommodation.transport && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 py-1">
                    <span>{getTransportIcon(day.accommodation.transport.mode)}</span>
                    <span className="font-medium">{day.accommodation.transport.mode}</span>
                    <span>·</span>
                    <span>{day.accommodation.transport.duration}</span>
                    <span className="text-gray-400">→ 前往酒店</span>
                  </div>
                )}
                <div className="card bg-slate-50 border-slate-200 border-l-4 border-l-slate-600">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">🏨</span>
                      <h4 className="font-bold text-gray-800">{day.accommodation.name}</h4>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                        住宿
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <span>📌</span> 位置固定 · 次日出发点
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">
                    {day.accommodation.description}
                  </p>
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span>💰 {day.accommodation.cost}</span>
                  </div>
                  {day.accommodation.tips && (
                    <div className="mt-2 text-xs text-slate-600 bg-slate-100 rounded-lg px-3 py-1.5">
                      💡 {day.accommodation.tips}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
