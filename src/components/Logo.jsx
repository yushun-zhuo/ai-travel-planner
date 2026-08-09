/**
 * AI旅行规划师 Logo — 指南针风格
 * 外圈 + 四方位刻度 + 菱形指针（北橘南灰）
 */
export default function Logo({ size = 32, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* 外圈 */}
      <circle cx="20" cy="20" r="18.5" stroke="#EA580C" strokeWidth="2" />
      {/* 内圈（虚线） */}
      <circle cx="20" cy="20" r="13" stroke="#FED7AA" strokeWidth="0.8" strokeDasharray="2.5 2.5" />
      {/* 四方位刻度 */}
      <line x1="20" y1="2" x2="20" y2="7" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />
      <line x1="20" y1="33" x2="20" y2="38" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />
      <line x1="2" y1="20" x2="7" y2="20" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />
      <line x1="33" y1="20" x2="38" y2="20" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />
      {/* 指针组，倾斜 30° 增加动感 */}
      <g transform="rotate(30, 20, 20)">
        {/* 北指针（橘色） */}
        <path d="M20 7L23.5 20L20 17.5L16.5 20L20 7Z" fill="#EA580C" />
        {/* 南指针（灰色） */}
        <path d="M20 33L23.5 20L20 22.5L16.5 20L20 33Z" fill="#9CA3AF" />
      </g>
      {/* 中心点 */}
      <circle cx="20" cy="20" r="2" fill="#EA580C" />
    </svg>
  )
}
