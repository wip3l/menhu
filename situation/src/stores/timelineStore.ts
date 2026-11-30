import { bottomPanelState, openTimelineTab } from './bottomPanelStore'

export function expandTimeline() {
  bottomPanelState.expanded = true
  openTimelineTab()
}
