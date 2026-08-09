// 旅行偏好选项
export const PREFERENCES = [
  { id: 'food', label: '美食探店', icon: '🍜', desc: '当地特色美食、网红餐厅' },
  { id: 'culture', label: '文化历史', icon: '🏛️', desc: '博物馆、古迹、人文景点' },
  { id: 'outdoor', label: '户外自然', icon: '🏔️', desc: '自然风光、徒步、露营' },
  { id: 'family', label: '亲子游乐', icon: '🎡', desc: '适合带孩子的景点和活动' },
  { id: 'shopping', label: '购物休闲', icon: '🛍️', desc: '商圈、特色市集、纪念品' },
  { id: 'nightlife', label: '夜生活', icon: '🌃', desc: '酒吧、夜市、演出' },
]

// 预算等级
export const BUDGET_LEVELS = [
  { id: 'budget', label: '经济实惠', icon: '💰', range: '人均 200-500/天' },
  { id: 'moderate', label: '舒适出行', icon: '💰💰', range: '人均 500-1000/天' },
  { id: 'luxury', label: '品质享受', icon: '💰💰💰', range: '人均 1000+/天' },
]

// 天数选项
// 最多 5 天：受 Serverless 函数 30 秒网关超时限制，天数越多 AI 生成越慢
export const TRIP_DAYS = [2, 3, 4, 5]

// 热门目的地
export const HOT_DESTINATIONS = [
  { name: '成都', emoji: '🐼' },
  { name: '杭州', emoji: '🌸' },
  { name: '西安', emoji: '🏯' },
  { name: '厦门', emoji: '🏖️' },
  { name: '大理', emoji: '🏔️' },
  { name: '重庆', emoji: '🌶️' },
  { name: '长沙', emoji: '🫕' },
  { name: '北京', emoji: '🏛️' },
]

// 热门出发城市
export const HOT_ORIGINS = [
  '上海', '北京', '广州', '深圳', '杭州', '成都', '武汉', '南京',
  '重庆', '长沙', '西安', '厦门',
]

// 出行人数选项
export const TRAVELER_OPTIONS = [
  { value: 1, label: '1人', desc: '独自旅行' },
  { value: 2, label: '2人', desc: '情侣/闺蜜' },
  { value: 3, label: '3-4人', desc: '小团出行' },
  { value: 5, label: '5-8人', desc: '团队出游' },
  { value: 10, label: '8人以上', desc: '大型团建' },
]

// 行程生成结果的示例结构
export const ITINERARY_EXAMPLE = {
  title: '成都 3 日深度游',
  destination: '成都',
  days: 3,
  budget: 'moderate',
  preferences: ['food', 'culture'],
  schedule: [
    {
      day: 1,
      title: '初识蓉城 · 市中心文化之旅',
      spots: [
        {
          name: '春熙路',
          time: '09:00',
          duration: '1.5小时',
          type: 'shopping',
          description: '成都最繁华的商业街，感受都市活力',
          lng: 104.080566,
          lat: 30.657383,
          tips: '建议早上去人少，可顺路逛太古里',
          cost: '免费',
        },
        {
          name: '宽窄巷子',
          time: '11:00',
          duration: '2小时',
          type: 'culture',
          description: '清代古街道，体验老成都的悠闲生活',
          lng: 104.055573,
          lat: 30.669702,
          tips: '巷子内小吃较贵，建议少量品尝',
          cost: '免费（小吃另算）',
        },
      ],
    },
  ],
}
