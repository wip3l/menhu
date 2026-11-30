import aircraft1 from '../static/image/飞机/民航飞机1.png'
import aircraft2 from '../static/image/飞机/民航飞机2.png'
import aircraft3 from '../static/image/飞机/民航飞机3.png'
import aircraft4 from '../static/image/飞机/民航飞机4.png'
import aircraft5 from '../static/image/飞机/民航飞机5.png'
import aircraft6 from '../static/image/飞机/民航飞机6.png'
import aircraft7 from '../static/image/飞机/民航飞机7.png'
import aircraft8 from '../static/image/飞机/民航飞机8.png'
import ship1 from '../static/image/船/船1.png'
import ship2 from '../static/image/船/船2.png'
import ship3 from '../static/image/船/船3.png'
import ship4 from '../static/image/船/船4.png'
import ship5 from '../static/image/船/船5.png'
import ship6 from '../static/image/船/船6.png'
import ship7 from '../static/image/船/船7.png'
import ship8 from '../static/image/船/船8.png'
import type { EntityTarget } from '../types/entity'
import type { MilitaryBaseTarget } from '../types/militaryBase'
import type { PortTarget } from '../types/port'
import type { ShipTarget } from '../types/ship'

const aircraftImages = [aircraft4, aircraft1, aircraft7, aircraft3, aircraft8, aircraft2, aircraft6, aircraft5]
const shipImages = [ship6, ship2, ship8, ship1, ship5, ship3, ship7, ship4]
const airportImageModules = import.meta.glob('../static/image/机场/*.{jpg,jpeg,png}', { eager: true, import: 'default' }) as Record<string, string>
const militaryAircraftImageModules = import.meta.glob('../static/image/军用飞机/*.{jpg,jpeg,png}', { eager: true, import: 'default' }) as Record<string, string>
const warshipImageModules = import.meta.glob('../static/image/军舰/*.{jpg,jpeg,png}', { eager: true, import: 'default' }) as Record<string, string>
const militaryBaseImageModules = import.meta.glob('../static/image/军事基地/*.{jpg,jpeg,png}', { eager: true, import: 'default' }) as Record<string, string>
const portImageModules = import.meta.glob('../static/image/港口/*.{jpg,jpeg,png}', { eager: true, import: 'default' }) as Record<string, string>

type ImageEntry = { path: string; name: string; normalizedName: string; url: string }

function normalizeAssetText(value: string) {
  return value.toLocaleLowerCase('zh-CN').replace(/[^\p{L}\p{N}]/gu, '')
}

function imageEntries(modules: Record<string, string>): ImageEntry[] {
  return Object.entries(modules).map(([path, url]) => {
    const filename = path.split('/').pop() ?? path
    const name = filename.replace(/\.(?:jpe?g|png)$/i, '')
    return { path, name, normalizedName: normalizeAssetText(name), url }
  })
}

const airportImageEntries = imageEntries(airportImageModules).sort((left, right) => left.path.localeCompare(right.path))
const militaryAircraftImageEntries = imageEntries(militaryAircraftImageModules)
const warshipImageEntries = imageEntries(warshipImageModules)
const militaryBaseImageEntries = imageEntries(militaryBaseImageModules)
const portImageEntries = imageEntries(portImageModules)

function stableImage(images: string[], id: string) {
  const value = [...id].reduce((total, character) => ((total * 31) + character.charCodeAt(0)) >>> 0, 7)
  return images[value % images.length]
}

function militaryAircraftImage(aircraft: Pick<EntityTarget, 'id' | 'model'>) {
  const model = normalizeAssetText(aircraft.model)
  const best = militaryAircraftImageEntries.map((entry) => {
    let score = 0
    if (model === entry.normalizedName) score = 120
    else if (model.startsWith(entry.normalizedName) || entry.normalizedName.startsWith(model)) score = 80 + Math.min(model.length, entry.normalizedName.length)
    return { entry, score }
  }).reduce<{ entry: ImageEntry; score: number } | null>((current, candidate) => (
    !current || candidate.score > current.score ? candidate : current
  ), null)

  return best && best.score >= 80 ? best.entry.url : stableEntry(militaryAircraftImageEntries, aircraft.id)
}

export function getAircraftImage(aircraft: string | Pick<EntityTarget, 'id' | 'category' | 'model'>) {
  if (typeof aircraft === 'string') return stableImage(aircraftImages, aircraft)
  if (aircraft.category === '机场') return stableEntry(airportImageEntries, aircraft.id)
  return aircraft.category === '军用飞机' ? militaryAircraftImage(aircraft) : stableImage(aircraftImages, aircraft.id)
}

export function getShipImage(id: string) {
  return stableImage(shipImages, id)
}

function stableEntry(entries: ImageEntry[], id: string) {
  if (entries.length === 0) return ''
  return stableImage(entries.map((item) => item.url), id)
}

function exactEntityImage(entries: ImageEntry[], id: string, names: string[]) {
  const normalizedNames = names.filter(Boolean).map(normalizeAssetText)
  const exact = entries.find((entry) => normalizedNames.some((name) => entry.normalizedName === name))
  return exact?.url ?? stableEntry(entries, id)
}

function warshipImage(ship: ShipTarget) {
  const name = normalizeAssetText(ship.name)
  const hullNumber = normalizeAssetText(ship.imo.replace(/^舷号/i, ''))
  const model = normalizeAssetText(ship.model ?? '')
  const className = normalizeAssetText(ship.model?.match(/^.+?级/)?.[0] ?? '')
  const category = normalizeAssetText(ship.category)
  const best = warshipImageEntries.map((entry) => {
    let score = 0
    if (name && entry.normalizedName.startsWith(name)) score += 100
    if (hullNumber && entry.normalizedName.includes(hullNumber)) score += 30
    if (className && entry.normalizedName.includes(className)) score += 50
    if (model && entry.normalizedName.includes(model)) score += 20
    if (category && entry.normalizedName.includes(category)) score += 10
    return { entry, score }
  }).reduce<{ entry: ImageEntry; score: number } | null>((current, candidate) => (
    !current || candidate.score > current.score ? candidate : current
  ), null)

  return best && best.score >= 50 ? best.entry.url : stableEntry(warshipImageEntries, ship.id)
}

export function getTargetShipImage(ship: ShipTarget) {
  return ship.targetType === '军舰' ? warshipImage(ship) : getShipImage(ship.id)
}

export function getMilitaryBaseImage(base: MilitaryBaseTarget) {
  return exactEntityImage(militaryBaseImageEntries, base.id, [base.name, ...(base.aliases ?? [])])
}

export function getPortImage(port: PortTarget) {
  return exactEntityImage(portImageEntries, port.id, [port.name])
}
