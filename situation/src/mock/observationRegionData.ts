import type { ActivityBounds } from '../stores/activityAnalysisStore'

export type ObservationRegion = { id: string; name: string; color: string; path: [number, number][]; label: [number, number] }

// 观察分区采用独立边界，不将查询范围的外包矩形绘制成业务区域。
export const observationRegions: ObservationRegion[] = [
  { id: 'nador-coast', name: '纳祖尔沿岸观察区', color: '#65b9f3', label: [-3.10, 35.30], path: [[-3.32,35.17],[-3.19,35.29],[-3.02,35.32],[-2.83,35.25],[-2.75,35.12],[-2.86,35.02],[-3.04,35.00],[-3.25,35.05]] },
  { id: 'oujda-corridor', name: '乌季达观察区', color: '#5dd2b1', label: [-2.17, 34.83], path: [[-2.29,34.70],[-2.18,34.84],[-1.98,34.88],[-1.79,34.77],[-1.65,34.57],[-1.53,34.39],[-1.68,34.24],[-1.88,34.30],[-2.11,34.26],[-2.23,34.43]] },
  { id: 'taourirt-inland', name: '陶里尔特观察区', color: '#ba96ed', label: [-2.84, 34.60], path: [[-3.24,34.55],[-3.08,34.68],[-2.86,34.71],[-2.61,34.57],[-2.49,34.37],[-2.62,34.18],[-2.86,34.12],[-3.11,34.26],[-3.28,34.37]] },
  { id: 'figuig-restricted', name: '菲吉格边境禁区', color: '#f16d83', label: [-1.50, 32.32], path: [[-1.67,32.23],[-1.59,32.35],[-1.43,32.33],[-1.31,32.26],[-1.15,32.23],[-1.10,32.13],[-1.18,32.04],[-1.33,32.02],[-1.45,32.10],[-1.60,32.13],[-1.68,32.17]] }
]

export const figuigRestrictedRegion = observationRegions.find(region => region.id === 'figuig-restricted')!

// 多边形仅裁剪到当前查询外包范围；原始分区边界与统计筛选条件各自保留。
export function observationRegionsInBounds(bounds: ActivityBounds): ObservationRegion[] {
  const edges: { inside: (p: [number, number]) => boolean; intersection: (a: [number, number], b: [number, number]) => [number, number] }[] = [
    { inside: p => p[0] >= bounds.west, intersection: (a,b) => [bounds.west, a[1] + (b[1]-a[1]) * (bounds.west-a[0])/(b[0]-a[0])] },
    { inside: p => p[0] <= bounds.east, intersection: (a,b) => [bounds.east, a[1] + (b[1]-a[1]) * (bounds.east-a[0])/(b[0]-a[0])] },
    { inside: p => p[1] >= bounds.south, intersection: (a,b) => [a[0] + (b[0]-a[0]) * (bounds.south-a[1])/(b[1]-a[1]), bounds.south] },
    { inside: p => p[1] <= bounds.north, intersection: (a,b) => [a[0] + (b[0]-a[0]) * (bounds.north-a[1])/(b[1]-a[1]), bounds.north] }
  ]
  return observationRegions.flatMap(region => {
    let path = region.path.map(p => [...p] as [number, number])
    for (const edge of edges) {
      const input = path; path = []
      input.forEach((b,i) => { const a = input[(i + input.length - 1) % input.length], aIn = edge.inside(a), bIn = edge.inside(b); if (aIn !== bIn) path.push(edge.intersection(a,b)); if (bIn) path.push(b) })
    }
    if (path.length < 3) return []
    const labelInBounds = region.label[0] >= bounds.west && region.label[0] <= bounds.east && region.label[1] >= bounds.south && region.label[1] <= bounds.north
    const label: [number, number] = labelInBounds ? [...region.label] : [path.reduce((s,p) => s+p[0],0)/path.length, path.reduce((s,p) => s+p[1],0)/path.length]
    return [{ ...region, path, label }]
  })
}
