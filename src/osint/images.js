import f5 from '../assets/osint/f5.webp'
import apache from '../assets/osint/apache.webp'
import f16 from '../assets/osint/f16.webp'
import c130 from '../assets/osint/c130.webp'
import c17 from '../assets/osint/c17.webp'
import predator from '../assets/osint/predator.webp'
import radar from '../assets/osint/radar.webp'
import radio from '../assets/osint/radio.webp'
import missile from '../assets/osint/missile-display.webp'
import runway from '../assets/osint/airfield.webp'

const commons = 'https://commons.wikimedia.org/wiki/'

const images = {
  f5: { src: f5, title: 'F-5E 战斗机', note: '同系列机型参考图', author: '美国空军国家博物馆', license: '美国政府公共领域', source: `${commons}File:Northrop_F-5E_(Tail_No._11419)_(cropped).jpg` },
  apache: { src: apache, title: 'AH-64D 阿帕奇直升机', note: '同系列机型参考图', author: '美国陆军，Tech. Sgt. Andy Dunaway', license: '美国政府公共领域', source: `${commons}File:AH-64D_Apache_Longbow.jpg` },
  f16: { src: f16, title: 'F-16 战斗机', note: '类别参考图', author: '美国空军，Master Sgt. Andy Dunaway', license: '美国政府公共领域', source: `${commons}File:F-16_June_2008.jpg` },
  c130: { src: c130, title: 'C-130“大力神”运输机', note: '类别参考图', author: '美国空军，Tech. Sgt. Howard Blair', license: '美国政府公共领域', source: `${commons}File:Lockheed_C-130_Hercules.jpg` },
  c17: { src: c17, title: 'C-17 军用运输机', note: '编队影像示意', author: '美国空军，Staff Sgt. Jacob N. Bailey', license: '美国政府公共领域', source: `${commons}File:C-17_aircraft_over_over_the_Blue_Ridge_Mountains_2005.jpg` },
  predator: { src: predator, title: 'RQ-1“捕食者”无人机', note: '同系列机型参考图', author: '美国海军，Petty Officer 3rd Class Jeffrey S. Viano', license: '美国政府公共领域', source: `${commons}File:RQ-1_Predator_in_flight_near_USS_Carl_Vinson_(CVN-70)_951205-N-3149J-006.jpg` },
  radar: { src: radar, title: '早期雷达天线', note: '类别参考图', author: '作者未注明', license: '美国政府公共领域', source: `${commons}File:Early_radar_antenna_-_US_Naval_Research_Laboratory_Anacostia.jpg` },
  radio: { src: radio, title: 'R-107 野战电台', note: '类别参考图', author: 'Bunkerfunker', license: 'CC BY-SA 3.0', source: `${commons}File:Funkstation_R-107_IMG_1396.JPG` },
  missile: { src: missile, title: 'ASM-135 反卫星导弹（博物馆展品）', note: '类别参考图', author: 'Balon Greyjoy', license: 'CC0', source: `${commons}File:20180328_ASM-135_ASAT_Udvar-Hazy.jpg` },
  runway: { src: runway, title: '机场跑道标识', note: '机场设施示意图，拍摄于美国洛矶山都会机场', author: 'Bmurphy380', license: 'CC BY-SA 4.0', source: `${commons}File:Runway_Number_Painting.jpg` },
}

function imageForEquipment(item) {
  const text = `${item.name || ''} ${item.nameEn || ''} ${item.sub || ''}`.toLowerCase()
  if (/ah[- ]?64|阿帕奇/.test(text)) return images.apache
  if (/f[- ]?5|隼/.test(text)) return images.f5
  if (/f[- ]?16|战隼/.test(text)) return images.f16
  if (/c[- ]?130|大力神/.test(text)) return images.c130
  if (/rq[- ]?1|捕食者/.test(text)) return images.predator
  if (/雷达/.test(text) || item.category === '雷达') return images.radar
  if (/通信|电台|无线电/.test(text) || item.category === '通信设备') return images.radio
  if (/导弹|火箭弹/.test(text) || item.category === '导弹') return images.missile
  return images.f16
}

export function getOsintImage(section, item) {
  if (section === 'equipment') return imageForEquipment(item)
  if (section === 'airbase') return images.runway
  if (section === 'forces') return images.c17
  return null
}
