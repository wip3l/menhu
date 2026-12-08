export interface SharedGeofence {
  id: string
  name: string
  type: string
  intent: string
  riskLevel: string
  riskScore: number
  visible: boolean
  color: string
  linkedTargetIds: string[]
  polygon: [number, number][]
  createdAt: string
}

export interface SharedRiskAlert {
  id: string
  level: string
  severity: 'critical' | 'warning' | 'info'
  targetId: string
  targetName: string
  fenceId: string
  fenceName: string
  riskScore: number
  time: string
  summary: string
  read: boolean
}

export interface SharedOntologyItem {
  id: string
  name: string
  status: string
  statusLabel: string
  creator: string
  createdAt: string
  updatedAt: string
  description: string
  stats: Record<string, number>
}

export declare const EXTENDED_STORAGE_KEYS: Record<string, string>
export declare const DEFAULT_ONTOLOGIES: SharedOntologyItem[]
export declare const DEFAULT_GEOFENCES: SharedGeofence[]
export declare const DEFAULT_RISK_ALERTS: SharedRiskAlert[]
export declare function getSharedOntologies(): SharedOntologyItem[]
export declare function saveSharedOntologies(list: SharedOntologyItem[]): void
export declare function getActiveOntologyId(): string
export declare function setActiveOntologyId(id: string): void
export declare function getSharedGeofences(): SharedGeofence[]
export declare function saveSharedGeofences(list: SharedGeofence[]): void
export declare function getSharedRiskAlerts(): SharedRiskAlert[]
export declare function saveSharedRiskAlerts(list: SharedRiskAlert[]): void
export declare function pushSharedRiskAlert(alert: Omit<SharedRiskAlert, 'read'> & { read?: boolean }): SharedRiskAlert[]
export declare function getSharedDailyReports(): any[]
export declare function saveSharedDailyReports(list: any[]): void
