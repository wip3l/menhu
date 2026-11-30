export const sourceTypes = [
  { value: 'radarEmitter', label: 'multiSourceFusion.types.radarEmitter', color: 'warning' },
  { value: 'communication', label: 'multiSourceFusion.types.communication', color: 'success' },
  { value: 'radarTrack', label: 'multiSourceFusion.types.radarTrack', color: 'primary' },
  { value: 'adsb', label: 'multiSourceFusion.types.adsb', color: 'info' },
  { value: 'other', label: 'multiSourceFusion.types.other', color: 'info' },
]
export const targetCategories = [
  { value: 'aircraft', label: 'multiSourceFusion.categories.aircraft' },
  { value: 'ship', label: 'multiSourceFusion.categories.ship' },
  { value: 'ground', label: 'multiSourceFusion.categories.ground' },
  { value: 'unknown', label: 'multiSourceFusion.categories.unknown' },
]
export const fusionStatuses = [
  { value: 'auto', label: 'multiSourceFusion.statuses.auto', color: 'success' },
  { value: 'manual', label: 'multiSourceFusion.statuses.manual', color: 'warning' },
  { value: 'pending', label: 'multiSourceFusion.statuses.pending', color: 'info' },
]
export const fusionStates = [
  { value: 'confirmed', label: 'multiSourceFusion.stateFlow.confirmed', color: 'success' },
  { value: 'unconfirmed', label: 'multiSourceFusion.stateFlow.unconfirmed', color: 'warning' },
  { value: 'invalid', label: 'multiSourceFusion.stateFlow.invalid', color: 'danger' },
]

const objectIds = {
  radarEmitter: [
    '2030110001',
    '2030110002',
    '2030210001',
    '2030210002',
    '2030310001',
    '2030310002',
  ],
  communication: [
    '4030140006',
    '4030140007',
    '4030140008',
    '4030140009',
    '4030140010',
    '4030140011',
  ],
  radarTrack: ['1010100001', '1010100002', '1010200001', '1010200002', '1010300001', '1010300002'],
  adsb: ['780A12', '781B34', '0200AC', '3C65D8', '780C56', '781D78'],
}
const models = [
  'A320-200',
  'B737-800',
  'Gulfstream G550',
  'ATR 72',
  'B777-300ER',
  'multiSourceFusion.values.unknown',
]
const makeTrajectory = (lng, lat, altitude, speed, heading, day = '2026-03-04') =>
  Array.from({ length: 6 }, (_, index) => ({
    businessTime: `${day} 12:${String(index * 2).padStart(2, '0')}:00`,
    lng: lng - (5 - index) * 0.024,
    lat: lat - (5 - index) * 0.013,
    altitude: altitude === null ? null : altitude + (5 - index) * 30,
    speed: speed - (5 - index) * 2,
    heading,
    confidence: 0.87 + index * 0.015,
  }))

export const createDemoData = () => {
  const targets = models.map((model, index) => {
    const lng = 118.32 + index * 0.18
    const lat = 31.18 + index * 0.11
    const altitude = 4200 + index * 450
    const speed = 480 + index * 32
    return {
      id: `FT-${String(index + 1001).padStart(7, '0')}`,
      name: `Fusion Target ${String(index + 1).padStart(2, '0')}`,
      category: index === 5 ? 'unknown' : 'aircraft',
      model,
      lng,
      lat,
      altitude,
      speed,
      heading: 126.4 + index * 6.2,
      businessTime: '2026-03-04 12:10:00',
      status: ['auto', 'auto', 'auto', 'manual', 'auto', 'pending'][index],
      fusionState: index === 5 ? 'unconfirmed' : 'confirmed',
      trigger:
        index === 3
          ? 'multiSourceFusion.values.manualCorrection'
          : 'multiSourceFusion.values.adsbAnchor',
      anchorId: objectIds.adsb[index],
      memberIds: [
        [objectIds.adsb[index], objectIds.radarTrack[index], objectIds.radarEmitter[index]],
        [objectIds.adsb[index], objectIds.radarTrack[index], objectIds.radarEmitter[index]],
        [objectIds.adsb[index], objectIds.radarTrack[index], objectIds.radarEmitter[index]],
        [objectIds.adsb[index], objectIds.radarTrack[index], objectIds.radarEmitter[index]],
        [objectIds.adsb[index]],
        [objectIds.adsb[index], objectIds.communication[index]],
      ][index],
      confidence: 0.96 - index * 0.018,
      remark: index === 3 ? 'multiSourceFusion.values.completedReview' : '',
      edits: [],
      trajectory: makeTrajectory(lng, lat, altitude, speed, 126.4 + index * 6.2),
      recognition: [
        {
          businessTime: '2026-03-04 12:00:00',
          source: 'multiSourceFusion.values.sourceComparison',
          model: index === 5 ? 'multiSourceFusion.values.unknown' : model,
          category: index === 5 ? 'unknown' : 'aircraft',
          confidence: 0.85,
        },
        {
          businessTime: '2026-03-04 12:10:00',
          source: 'multiSourceFusion.values.fusionRecognition',
          model,
          category: index === 5 ? 'unknown' : 'aircraft',
          confidence: 0.96 - index * 0.018,
        },
      ],
    }
  })
  const sources = sourceTypes
    .filter(({ value }) => value !== 'other')
    .flatMap(({ value: type }, typeIndex) =>
      objectIds[type].map((id, index) => {
        const target = targets[index]
        const linked = target.status !== 'pending' && target.memberIds.includes(id)
        const properties = {
          radarEmitter: {
            emitterName: `Emitter-${index + 1}`,
            band: 'X band',
            carrier: `${9200 + index * 50} MHz`,
            prf: `${850 + index * 20} Hz`,
            pulseWidth: '2.4 μs',
          },
          communication: {
            commStandard: 'VHF',
            centerFrequency: `${118 + index * 2}.50 MHz`,
            bandwidth: '25 kHz',
            modulation: 'AM',
            callsign: `COM-${index + 1}`,
          },
          radarTrack: {
            trackNumber: `TRK-${index + 101}`,
            trackingRadar: `Radar ${typeIndex + 1}`,
            rcs: `${2 + index * 0.3} m²`,
            trackQuality:
              index === 5 ? 'multiSourceFusion.values.pending' : 'multiSourceFusion.values.stable',
          },
          adsb: {
            icaoAddress: id,
            flightNumber: `DEMO${index + 101}`,
            aircraftType: models[index],
            transponderCode: `${2100 + index * 10}`,
            protocol: 'ADS-B 1090ES',
          },
        }[type]
        return {
          id,
          type,
          deviceType: type,
          deviceIndex: (index % 3) + 1,
          device: type === 'adsb' ? 'ADS-B Ground Receiver' : `${type} station ${(index % 3) + 1}`,
          businessTime: '2026-03-04 12:10:00',
          lng: target.lng + typeIndex * 0.0008,
          lat: target.lat - typeIndex * 0.0006,
          altitude: type === 'communication' ? null : target.altitude + typeIndex * 5,
          speed: target.speed + typeIndex * 0.8,
          heading: target.heading,
          activity: index === 5 && typeIndex < 2 ? 'inactive' : 'active',
          targetId: linked ? target.id : null,
          dataStatus: index === 5 && typeIndex === 0 ? 'delayed' : 'normal',
          properties,
          trajectory: makeTrajectory(
            target.lng + typeIndex * 0.0008,
            target.lat - typeIndex * 0.0006,
            type === 'communication' ? null : target.altitude + typeIndex * 5,
            target.speed + typeIndex * 0.8,
            target.heading
          ),
        }
      })
    )
  const snapshot = (record, day, minute) => ({
    ...structuredClone(record),
    businessTime: `${day} 12:${minute}:00`,
    lng: record.lng - 0.24,
    lat: record.lat - 0.13,
    trajectory: makeTrajectory(
      record.lng - 0.24,
      record.lat - 0.13,
      record.altitude,
      record.speed,
      record.heading,
      day
    ),
  })
  return {
    sources,
    targets,
    sourceHistory: ['2026-03-02', '2026-03-03', '2026-03-04'].flatMap((day) =>
      sources.map((record) => snapshot(record, day, '10'))
    ),
    targetHistory: ['2026-03-02', '2026-03-03', '2026-03-04'].flatMap((day) =>
      targets.map((record) => ({
        ...snapshot(record, day, '10'),
        recognition: record.recognition.map((item) => ({
          ...item,
          businessTime: `${day} 12:10:00`,
        })),
      }))
    ),
  }
}
