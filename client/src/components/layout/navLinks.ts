import { Bookmark, KanbanSquare, LayoutDashboard, Search, Settings } from 'lucide-react'

export const NAV_LINKS = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/jobs', label: 'Job search', icon: Search },
  { to: '/app/pipeline', label: 'Pipeline', icon: KanbanSquare },
  { to: '/app/saved-searches', label: 'Saved searches', icon: Bookmark },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]
