import type { MilitaryBaseTarget } from '../types/militaryBase'

function base(data: Omit<MilitaryBaseTarget, 'color'>): MilitaryBaseTarget {
  return { ...data, color: data.country === '阿尔及利亚' ? '#66a9ff' : '#ff7c96' }
}

// 坐标为公开设施的代表点，不是精确位置数据。
export const militaryBaseTargets: MilitaryBaseTarget[] = [
  base({ id: 'base-ma-ben-guerir', name: '本盖里尔空军基地', aliases: ['Ben Guerir Air Base', '第六空军基地'], country: '摩洛哥', region: '马拉喀什-萨菲大区·本盖里尔', category: '空军基地', operator: '摩洛哥皇家空军', hostStatus: '摩洛哥本土基地', status: '现役', longitude: -7.9470, latitude: 32.1220, strategicRole: '战斗机部署、训练与联合演训保障', stationedAssets: ['F-16 系列战斗机', '训练与保障设施'], description: '位于马拉喀什以北，是摩洛哥皇家空军重要基地，并曾用于多国联合演训。', coordinateNote: '采用公开机场中心代表点' }),
  base({ id: 'base-ma-sidi-slimane', name: '西迪斯利曼空军基地', aliases: ['Sidi Slimane Air Base'], country: '摩洛哥', region: '拉巴特-塞拉-盖尼特拉大区·西迪斯利曼', category: '空军基地', operator: '摩洛哥皇家空军', hostStatus: '摩洛哥本土基地', status: '现役', longitude: -6.0500, latitude: 34.2300, strategicRole: '战术航空兵部署与训练保障', stationedAssets: ['战斗航空单位', '基地保障设施'], description: '位于摩洛哥西北部农业平原，是皇家空军长期使用的航空基地。', coordinateNote: '采用公开跑道中心代表点' }),
  base({ id: 'base-ma-meknes', name: '梅克内斯巴萨廷空军基地', aliases: ['Bassatine Air Base'], country: '摩洛哥', region: '非斯-梅克内斯大区·梅克内斯', category: '空军基地', operator: '摩洛哥皇家空军', hostStatus: '摩洛哥本土基地', status: '现役', longitude: -5.5150, latitude: 33.8790, strategicRole: '飞行训练和航空保障', stationedAssets: ['教练机', '训练保障单位'], description: '位于梅克内斯附近的军用机场，承担飞行训练和航空保障任务。', coordinateNote: '采用公开机场中心代表点' }),
  base({ id: 'base-ma-kenitra', name: '盖尼特拉空军基地', aliases: ['Kenitra Air Base'], country: '摩洛哥', region: '拉巴特-塞拉-盖尼特拉大区·盖尼特拉', category: '空军基地', operator: '摩洛哥皇家空军', hostStatus: '摩洛哥本土基地', status: '现役', longitude: -6.5960, latitude: 34.2980, strategicRole: '运输航空与西北部空中保障', stationedAssets: ['运输机', '航空保障单位'], description: '位于盖尼特拉附近，历史上称克劳机场，是摩洛哥西北部重要航空设施。', coordinateNote: '采用公开跑道中心代表点' }),
  base({ id: 'base-ma-ksar-sghir', name: '卡萨塞吉尔海军基地', aliases: ['Ksar Sghir Naval Base'], country: '摩洛哥', region: '丹吉尔-得土安-胡塞马大区·直布罗陀海峡', category: '海军基地', operator: '摩洛哥皇家海军', hostStatus: '摩洛哥本土基地', status: '现役', longitude: -5.5580, latitude: 35.8420, strategicRole: '直布罗陀海峡南岸海上监视与舰艇保障', stationedAssets: ['巡逻舰艇', '海军保障设施'], description: '位于摩洛哥北部地中海岸，是皇家海军面向直布罗陀海峡的重要基地。', coordinateNote: '采用公开港池中心代表点' }),
  base({ id: 'base-dz-mecheria', name: '迈舍里耶空军基地', aliases: ['Mecheria Air Base'], country: '阿尔及利亚', region: '纳马省·迈舍里耶', category: '空军基地', operator: '阿尔及利亚空军', hostStatus: '阿尔及利亚本土基地', status: '现役', longitude: -0.2420, latitude: 33.5350, strategicRole: '阿尔及利亚西部空域保障', stationedAssets: ['军用航空设施', '跑道与保障区'], description: '位于阿尔及利亚西部高原，靠近摩洛哥东部边境方向。', coordinateNote: '采用公开机场中心代表点' }),
  base({ id: 'base-dz-tafraoui', name: '塔弗拉维空军基地', aliases: ['Tafraoui Air Base'], country: '阿尔及利亚', region: '奥兰省·塔弗拉维', category: '空军基地', operator: '阿尔及利亚空军', hostStatus: '阿尔及利亚本土基地', status: '现役', longitude: -0.5320, latitude: 35.5420, strategicRole: '阿尔及利亚西北部航空训练与保障', stationedAssets: ['训练航空单位', '基地保障设施'], description: '位于奥兰以南，是阿尔及利亚西北部公开可识别的军用航空设施。', coordinateNote: '采用公开跑道中心代表点' })
]
