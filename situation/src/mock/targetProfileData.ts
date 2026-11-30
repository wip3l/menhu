import { entityTargets } from './entityData'
import { shipTargets } from './shipData'

export interface AircraftProfile {
  icaoAddress: string
  manufacturer: string
  modelFullName: string
  serialNumber: string
  manufactureYear: number
  engineModel: string
  engineCount: number
  aircraftClass: string
  wakeCategory: string
  callSign: string
  departureAirport: string
  arrivalAirport: string
  serviceType: string
}

export interface ShipProfile {
  callSign: string
  yearBuilt: number
  length: number
  width: number
  draught: number
  grossTonnage: number
  deadweight: number
  operator: string
  owner: string
  cargo: string
  portOfRegistry: string
  classificationSociety: string
  mainEngine: string
}

export const aircraftProfiles: Record<string, AircraftProfile> = {
  'et-bai': { icaoAddress: '040231', manufacturer: '波音', modelFullName: '波音 737 MAX 8', serialNumber: '62451', manufactureYear: 2021, engineModel: 'CFM LEAP-1B', engineCount: 2, aircraftClass: '窄体客机', wakeCategory: '中型', callSign: 'ETH731', departureAirport: '香港国际机场', arrivalAirport: '马尼拉尼诺伊·阿基诺国际机场', serviceType: '定期客运' },
  'et-bal': { icaoAddress: '040232', manufacturer: '波音', modelFullName: '波音 737-800', serialNumber: '40972', manufactureYear: 2018, engineModel: 'CFM56-7B', engineCount: 2, aircraftClass: '窄体客机', wakeCategory: '中型', callSign: 'ETH608', departureAirport: '台北桃园国际机场', arrivalAirport: '新加坡樟宜机场', serviceType: '定期客运' },
  'et-bao': { icaoAddress: '040233', manufacturer: '波音', modelFullName: '波音 787-9 梦想客机', serialNumber: '65091', manufactureYear: 2022, engineModel: 'GEnx-1B', engineCount: 2, aircraftClass: '宽体客机', wakeCategory: '重型', callSign: 'ETH673', departureAirport: '东京成田国际机场', arrivalAirport: '曼谷素万那普机场', serviceType: '国际客运' },
  'et-bak': { icaoAddress: '040234', manufacturer: '波音', modelFullName: '波音 777F', serialNumber: '41839', manufactureYear: 2019, engineModel: 'GE90-110B1L', engineCount: 2, aircraftClass: '宽体货机', wakeCategory: '重型', callSign: 'ETH3712', departureAirport: '仁川国际机场', arrivalAirport: '香港国际机场', serviceType: '国际货运' },
  'et-bbg': { icaoAddress: '040235', manufacturer: '波音', modelFullName: '波音 737-700', serialNumber: '33781', manufactureYear: 2016, engineModel: 'CFM56-7B', engineCount: 2, aircraftClass: '窄体客机', wakeCategory: '中型', callSign: 'ETH629', departureAirport: '高雄国际机场', arrivalAirport: '胡志明市新山一机场', serviceType: '定期客运' },
  'et-ban': { icaoAddress: '040236', manufacturer: '波音', modelFullName: '波音 737 MAX 8', serialNumber: '62458', manufactureYear: 2022, engineModel: 'CFM LEAP-1B', engineCount: 2, aircraftClass: '窄体客机', wakeCategory: '中型', callSign: 'ETH645', departureAirport: '澳门国际机场', arrivalAirport: '吉隆坡国际机场', serviceType: '定期客运' },
  'et-bar': { icaoAddress: '040237', manufacturer: '空中客车', modelFullName: '空客 A350-900', serialNumber: '521', manufactureYear: 2023, engineModel: 'Rolls-Royce Trent XWB', engineCount: 2, aircraftClass: '宽体客机', wakeCategory: '重型', callSign: 'ETH689', departureAirport: '上海浦东国际机场', arrivalAirport: '新加坡樟宜机场', serviceType: '国际客运' },
  'et-bay': { icaoAddress: '040238', manufacturer: '波音', modelFullName: '波音 787-9 梦想客机', serialNumber: '65097', manufactureYear: 2023, engineModel: 'GEnx-1B', engineCount: 2, aircraftClass: '宽体客机', wakeCategory: '重型', callSign: 'ETH611', departureAirport: '大阪关西国际机场', arrivalAirport: '马尼拉尼诺伊·阿基诺国际机场', serviceType: '国际客运' }
}

export const shipProfiles: Record<string, ShipProfile> = {
  'ship-med-atlas': { callSign: 'CNMA7', yearBuilt: 2014, length: 294, width: 32.3, draught: 11.8, grossTonnage: 52840, deadweight: 63520, operator: 'Atlas Maritime', owner: 'Atlas Container Lines', cargo: '集装箱', portOfRegistry: '卡萨布兰卡', classificationSociety: '法国船级社', mainEngine: 'MAN B&W 6G70ME-C' },
  'ship-nador-spirit': { callSign: 'CNNS4', yearBuilt: 2017, length: 199.8, width: 26.6, draught: 7.2, grossTonnage: 32640, deadweight: 12450, operator: 'Nador RoRo Lines', owner: 'Nador Maritime', cargo: '车辆及滚装货物', portOfRegistry: '丹吉尔', classificationSociety: '意大利船级社', mainEngine: 'Wärtsilä 12V46F' },
  'ship-ghazaouet-star': { callSign: '7THG9', yearBuilt: 2012, length: 189.9, width: 32.2, draught: 10.4, grossTonnage: 31220, deadweight: 52680, operator: 'Maghreb Bulk Shipping', owner: 'Ghazaouet Marine', cargo: '散装谷物', portOfRegistry: '阿尔及尔', classificationSociety: '劳氏船级社', mainEngine: 'MAN B&W 6S50ME-B' },
  'ship-oran-energy': { callSign: '7TOE6', yearBuilt: 2015, length: 249.9, width: 44, draught: 13.6, grossTonnage: 61580, deadweight: 109300, operator: 'Oran Energy Transport', owner: 'Sonatrach Maritime', cargo: '成品油', portOfRegistry: '奥兰', classificationSociety: '美国船级社', mainEngine: 'MAN B&W 6G60ME-C' },
  'ship-rif-coast': { callSign: 'CNRF8', yearBuilt: 2018, length: 228, width: 32.3, draught: 10.9, grossTonnage: 42060, deadweight: 51740, operator: 'Rif Coast Shipping', owner: 'Rif Container SA', cargo: '集装箱', portOfRegistry: '丹吉尔', classificationSociety: '挪威船级社', mainEngine: 'MAN B&W 6G60ME-C' },
  'ship-alboran-guard': { callSign: 'CNAG2', yearBuilt: 2020, length: 58.4, width: 10.2, draught: 3.1, grossTonnage: 780, deadweight: 260, operator: '摩洛哥海岸警卫队', owner: '摩洛哥政府', cargo: '巡逻装备', portOfRegistry: '丹吉尔', classificationSociety: '法国船级社', mainEngine: 'MTU 20V 4000 M93L' },
  'ship-beni-ansar-tug': { callSign: 'CNBT3', yearBuilt: 2016, length: 32.5, width: 11.8, draught: 4.8, grossTonnage: 485, deadweight: 190, operator: 'Beni Ansar Towage', owner: 'Nador Port Services', cargo: '港作设备', portOfRegistry: '纳祖尔', classificationSociety: '法国船级社', mainEngine: 'Caterpillar 3516C' },
  'ship-saidia-carrier': { callSign: '7TSC5', yearBuilt: 2013, length: 179.8, width: 30, draught: 9.7, grossTonnage: 26840, deadweight: 43800, operator: 'Saidia Bulk Carriers', owner: 'Saidia Marine Holdings', cargo: '散装矿物', portOfRegistry: '阿尔及尔', classificationSociety: '劳氏船级社', mainEngine: 'MAN B&W 5S50ME-B' }
}

export function getAircraftProfile(id: string) {
  const existing = aircraftProfiles[id]
  if (existing) return existing
  const index = Number(id.match(/\d+/)?.[0] ?? 0)
  const target = entityTargets.find((item) => item.id === id)
  if (!target) return undefined
  if (target.category === '军用飞机') {
    const model = target.model || 'F-16V战斗机'
    const manufacturer = model.includes('歼-20') ? '成都飞机工业集团'
      : model.includes('歼-16') ? '沈阳飞机工业集团'
        : model.includes('运-20') ? '西安飞机工业集团'
          : model.includes('空警-500') ? '陕西飞机工业集团'
            : model.includes('F-35') || model.includes('F-16') ? '洛克希德·马丁'
              : model.includes('F/A-18') || model.includes('E-2D') ? '波音与诺斯罗普·格鲁曼'
                : model.includes('苏-') ? '苏霍伊航空集团'
                  : model.includes('米格') ? '米高扬设计局'
                    : model.includes('图-') ? '图波列夫设计局'
                      : '军用航空制造商'
    const engineModel = model.includes('F-35') ? 'F135-PW-100涡扇发动机'
      : model.includes('F-16') ? 'F110-GE-129涡扇发动机'
        : model.includes('F/A-18') ? 'F414-GE-400涡扇发动机'
          : model.includes('歼-20') ? '涡扇-15涡扇发动机'
            : model.includes('歼-16') ? '涡扇-10B涡扇发动机'
              : model.includes('苏-') ? 'AL-31系列涡扇发动机'
                : model.includes('运-20') ? '涡扇-20大涵道比发动机'
                  : model.includes('E-2D') || model.includes('空警-500') ? '涡桨发动机' : '军用涡扇发动机'
    const aircraftClass = model.includes('预警机') || model.includes('E-2D') ? '空中预警机'
      : model.includes('运输机') || model.includes('运-20') ? '战略运输机'
        : model.includes('轰炸机') || model.includes('图-') ? '战略轰炸机'
          : model.includes('截击机') ? '远程截击机' : '多用途战斗机'
    return {
      icaoAddress: `MIL${String(index).padStart(3, '0').slice(-3)}`,
      manufacturer,
      modelFullName: model,
      serialNumber: `AF-${String(8000 + index)}`,
      manufactureYear: 2018 + index % 7,
      engineModel,
      engineCount: model.includes('F-16') || model.includes('F-35') ? 1 : model.includes('预警机') || model.includes('运输机') || model.includes('轰炸机') ? 4 : 2,
      aircraftClass,
      wakeCategory: aircraftClass === '战略运输机' || aircraftClass === '战略轰炸机' ? '重型' : '中型',
      callSign: `VIPER${String(index + 1).padStart(2, '0')}`,
      departureAirport: '区域军用机场',
      arrivalAirport: '任务空域',
      serviceType: aircraftClass === '空中预警机' ? '空中预警与指挥' : aircraftClass === '战略运输机' ? '战略运输任务' : aircraftClass === '战略轰炸机' ? '远程打击任务' : '战备巡逻与空域监视'
    }
  }
  const modelProfiles: Record<string, Pick<AircraftProfile, 'manufacturer' | 'modelFullName' | 'engineModel' | 'aircraftClass' | 'wakeCategory'>> = {
    A320: { manufacturer: '空中客车', modelFullName: '空客 A320-200', engineModel: 'CFM56-5B', aircraftClass: '窄体客机', wakeCategory: '中型' },
    A321: { manufacturer: '空中客车', modelFullName: '空客 A321neo', engineModel: 'CFM LEAP-1A', aircraftClass: '窄体客机', wakeCategory: '中型' },
    A330: { manufacturer: '空中客车', modelFullName: '空客 A330-300', engineModel: 'Rolls-Royce Trent 700', aircraftClass: '宽体客机', wakeCategory: '重型' },
    A359: { manufacturer: '空中客车', modelFullName: '空客 A350-900', engineModel: 'Rolls-Royce Trent XWB', aircraftClass: '宽体客机', wakeCategory: '重型' },
    B738: { manufacturer: '波音', modelFullName: '波音 737-800', engineModel: 'CFM56-7B', aircraftClass: '窄体客机', wakeCategory: '中型' },
    B38M: { manufacturer: '波音', modelFullName: '波音 737 MAX 8', engineModel: 'CFM LEAP-1B', aircraftClass: '窄体客机', wakeCategory: '中型' },
    B77W: { manufacturer: '波音', modelFullName: '波音 777-300ER', engineModel: 'GE90-115B', aircraftClass: '宽体客机', wakeCategory: '重型' },
    B789: { manufacturer: '波音', modelFullName: '波音 787-9', engineModel: 'GEnx-1B', aircraftClass: '宽体客机', wakeCategory: '重型' },
    E190: { manufacturer: '巴西航空工业', modelFullName: '巴航工业 E190', engineModel: 'GE CF34-10E', aircraftClass: '支线客机', wakeCategory: '中型' }
  }
  const model = modelProfiles[target.model] ?? modelProfiles.A320
  return {
    icaoAddress: (0x800000 + index).toString(16).toUpperCase().padStart(6, '0'),
    manufacturer: model.manufacturer,
    modelFullName: model.modelFullName,
    serialNumber: String(30000 + index),
    manufactureYear: 2012 + index % 13,
    engineModel: model.engineModel,
    engineCount: 2,
    aircraftClass: model.aircraftClass,
    wakeCategory: model.wakeCategory,
    callSign: target.name.replace('-', ''),
    departureAirport: target.departureAirport ?? '-',
    arrivalAirport: target.arrivalAirport ?? '-',
    serviceType: '定期客运'
  }
}

export function getShipProfile(id: string) {
  const existing = shipProfiles[id]
  if (existing) return existing
  const index = Number(id.match(/\d+/)?.[0] ?? 0)
  const target = shipTargets.find((item) => item.id === id)
  if (!target) return undefined
  if (target.targetType === '军舰') {
    const capitalShip = target.category === '巡洋舰' || target.category === '两栖攻击舰'
    return {
      callSign: `NAVY-${String(index).padStart(3, '0').slice(-3)}`,
      yearBuilt: 2010 + index % 15,
      length: capitalShip ? 210 + index % 45 : target.category === '潜艇' ? 82 + index % 28 : 132 + index % 35,
      width: capitalShip ? 28 + index % 8 : target.category === '潜艇' ? 9 + index % 4 : 16 + index % 5,
      draught: Number((target.category === '潜艇' ? 7.6 : 5.8 + index % 35 / 10).toFixed(1)),
      grossTonnage: capitalShip ? 26000 + index % 18000 : 5200 + index % 8200,
      deadweight: capitalShip ? 9200 + index % 5600 : 1800 + index % 3600,
      operator: `${target.flag}海军`,
      owner: `${target.flag}国防部门`,
      cargo: target.category === '综合补给舰' ? '燃油、弹药与海上补给物资' : '舰载武器、传感器与任务装备',
      portOfRegistry: target.nearbyPort,
      classificationSociety: '军用舰艇建造规范',
      mainEngine: target.category === '潜艇' ? '柴电推进与静音电机系统' : '燃气轮机与柴油机联合动力'
    }
  }
  const largeShip = target.category === '集装箱船' || target.category === '油轮'
  return {
    callSign: `V7${String(index).padStart(4, '0').slice(-4)}`,
    yearBuilt: 2008 + index % 17,
    length: largeShip ? 245 + index % 85 : 175 + index % 55,
    width: largeShip ? 38 + index % 12 : 28 + index % 8,
    draught: Number((8.5 + index % 60 / 10).toFixed(1)),
    grossTonnage: 28000 + index % 62000,
    deadweight: 42000 + index % 98000,
    operator: `${target.flag}国际航运`,
    owner: `${target.flag}远洋船务`,
    cargo: target.category === '油轮' ? '原油及成品油' : target.category === '散货船' ? '散装矿物及谷物' : target.category === '滚装船' ? '车辆及滚装货物' : '集装箱',
    portOfRegistry: target.nearbyPort,
    classificationSociety: index % 2 ? '挪威船级社' : '劳氏船级社',
    mainEngine: largeShip ? 'MAN B&W 6G70ME-C' : 'MAN B&W 6S50ME-C'
  }
}
