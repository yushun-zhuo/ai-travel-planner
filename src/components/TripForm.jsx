import { useState, useRef } from 'react'
import {
  PREFERENCES, BUDGET_LEVELS, TRIP_DAYS,
  HOT_DESTINATIONS, HOT_ORIGINS, TRAVELER_OPTIONS,
} from '../constants'

export default function TripForm({ onSubmit, loading, progress = 0 }) {
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [days, setDays] = useState(3)
  const [budget, setBudget] = useState('moderate')
  const [travelers, setTravelers] = useState(2)
  const [preferences, setPreferences] = useState([])
  const [specialRequests, setSpecialRequests] = useState('')
  const [arrivalTime, setArrivalTime] = useState('')
  const [arrivalStation, setArrivalStation] = useState('')
  const textareaRef = useRef(null)

  const togglePreference = (id) => {
    setPreferences((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    )
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!destination.trim()) return
    onSubmit({
      origin: origin.trim(),
      destination: destination.trim(),
      days,
      budget,
      travelers,
      preferences,
      specialRequests: specialRequests.trim(),
      arrivalTime: arrivalTime.trim(),
      arrivalStation: arrivalStation.trim(),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 出发城市 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          从哪里出发？
        </label>
        <input
          type="text"
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
          placeholder="输入出发城市，如：上海、北京、广州..."
          className="input-field"
        />
        <div className="flex flex-wrap gap-2 mt-3">
          {HOT_ORIGINS.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setOrigin(city)}
              className={`chip text-xs ${
                origin === city ? 'chip-active' : 'chip-inactive'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* 目的地 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          想去哪里？
        </label>
        <input
          type="text"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder="输入城市名，如：成都、杭州、西安..."
          className="input-field text-lg"
        />
        <div className="flex flex-wrap gap-2 mt-3">
          {HOT_DESTINATIONS.map((d) => (
            <button
              key={d.name}
              type="button"
              onClick={() => setDestination(d.name)}
              className={`chip text-xs ${
                destination === d.name ? 'chip-active' : 'chip-inactive'
              }`}
            >
              {d.emoji} {d.name}
            </button>
          ))}
        </div>
      </div>

      {/* 到达信息 */}
      <div className="card bg-blue-50 border-blue-200">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg">🛬</span>
          <label className="text-sm font-semibold text-gray-700">
            到达信息
            <span className="text-gray-400 font-normal ml-1">（选填，帮助优化第一天行程）</span>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">预计到达时间</label>
            <input
              type="time"
              value={arrivalTime}
              onChange={(e) => setArrivalTime(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">到达站点</label>
            <input
              type="text"
              value={arrivalStation}
              onChange={(e) => setArrivalStation(e.target.value)}
              placeholder="如：成都东站、双流机场"
              className="input-field"
            />
          </div>
        </div>
      </div>

      {/* 天数 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          旅行天数
        </label>
        <div className="flex gap-2">
          {TRIP_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`chip flex-1 justify-center ${
                days === d ? 'chip-active' : 'chip-inactive'
              }`}
            >
              {d}天
            </button>
          ))}
        </div>
      </div>

      {/* 出行人数 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          出行人数
        </label>
        <div className="grid grid-cols-5 gap-2">
          {TRAVELER_OPTIONS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setTravelers(t.value)}
              className={`card text-center py-3 px-2 ${
                travelers === t.value
                  ? 'ring-2 ring-primary-500 bg-primary-50'
                  : ''
              }`}
            >
              <div className="text-sm font-semibold text-gray-800">{t.label}</div>
              <div className="text-xs text-gray-500 mt-0.5">{t.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 预算 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          预算水平
        </label>
        <div className="grid grid-cols-3 gap-3">
          {BUDGET_LEVELS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBudget(b.id)}
              className={`card text-center py-3 px-3 ${
                budget === b.id
                  ? 'ring-2 ring-primary-500 bg-primary-50'
                  : ''
              }`}
            >
              <div className="text-lg mb-1">{b.icon}</div>
              <div className="text-sm font-semibold text-gray-800">{b.label}</div>
              <div className="text-xs text-gray-500 mt-0.5">{b.range}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 偏好 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          旅行偏好（可多选）
        </label>
        <div className="grid grid-cols-2 gap-3">
          {PREFERENCES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => togglePreference(p.id)}
              className={`card text-left py-3 px-4 flex items-start gap-3 ${
                preferences.includes(p.id)
                  ? 'ring-2 ring-primary-500 bg-primary-50'
                  : ''
              }`}
            >
              <span className="text-2xl">{p.icon}</span>
              <div>
                <div className="text-sm font-semibold text-gray-800">
                  {p.label}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">{p.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 特殊要求 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          特殊要求 / 注意事项
          <span className="text-gray-400 font-normal ml-1">（选填）</span>
        </label>
        <textarea
          ref={textareaRef}
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
          placeholder="例如：全程素食、不去寺庙、需要无障碍通道、有老人同行、一定要去某个景点..."
          className="input-field min-h-[80px] resize-y"
          rows={3}
        />
        <div className="flex flex-wrap gap-2 mt-2">
          {['一定要去XX景点', '素食主义', '不去寺庙', '有老人同行', '有婴儿车', '想拍婚纱照', '需要无障碍'].map(
            (tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  if (tag === '一定要去XX景点') {
                    setSpecialRequests((prev) => {
                      const text = prev ? `${prev}、一定要去` : '一定要去'
                      // 延迟聚焦并定位光标到末尾
                      setTimeout(() => {
                        textareaRef.current?.focus()
                        const pos = text.length
                        textareaRef.current?.setSelectionRange(pos, pos)
                      }, 0)
                      return text
                    })
                  } else {
                    setSpecialRequests((prev) =>
                      prev.includes(tag) ? prev : prev ? `${prev}、${tag}` : tag
                    )
                  }
                }}
                className="chip chip-inactive text-xs"
              >
                {tag}
              </button>
            )
          )}
        </div>
      </div>

      {/* 提交按钮 */}
      <button
        type="submit"
        disabled={!destination.trim() || loading}
        className="btn-primary w-full text-lg py-4"
      >
        {loading ? (
          <span className="flex flex-col items-center gap-1">
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              AI 正在规划行程... {progress}%
            </span>
            {/* 进度条 */}
            <span className="w-full bg-white/30 rounded-full h-1.5 overflow-hidden">
              <span
                className="block h-full bg-white rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </span>
            <span className="text-xs opacity-70">
              {progress < 30 ? '正在分析您的旅行偏好...' : progress < 60 ? 'AI 正在规划最佳行程...' : progress < 90 ? '正在校准景点坐标和路线...' : '即将完成...'}
            </span>
          </span>
        ) : (
          '开始智能规划'
        )}
      </button>
    </form>
  )
}
