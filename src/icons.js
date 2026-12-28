import {
  Sun,
  Moon,
  Palette,
  ChevronRight,
  ChevronDown,
  CloudCheck,
  Undo2,
  Redo2,
  Download,
  Play,
  Plus,
  Minus,
  MousePointer2,
  Hand,
  StickyNote,
  Workflow,
  SlidersHorizontal,
  Scan,
  Map,
  CircleHelp,
  Ellipsis,
  Mail,
  Database,
  GitFork,
  Zap,
  Webhook,
  Code,
  Clock,
  Check,
  Trash2,
  Copy,
  Pencil,
  FilePlus,
  RotateCcw,
  Upload,
  X,
  Search,
  MessageSquare,
  Globe,
  Square,
  ArrowRight,
  TextCursorInput,
  Table2,
} from 'lucide'
const icons = {
  Sun,
  Moon,
  Palette,
  ChevronRight,
  ChevronDown,
  CloudCheck,
  Undo2,
  Redo2,
  Download,
  Play,
  Plus,
  Minus,
  MousePointer2,
  Hand,
  StickyNote,
  Workflow,
  SlidersHorizontal,
  Scan,
  Map,
  CircleHelp,
  Ellipsis,
  Mail,
  Database,
  GitFork,
  Zap,
  Webhook,
  Code,
  Clock,
  Check,
  Trash2,
  Copy,
  Pencil,
  FilePlus,
  RotateCcw,
  Upload,
  X,
  Search,
  MessageSquare,
  Globe,
  Square,
  ArrowRight,
  TextCursorInput,
  Table2,
}
export const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[
    name
  ]
    .map(
      ([tag, props]) =>
        `<${tag} ${Object.entries(props)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ')}/>`,
    )
    .join('')}</svg>`
const brands = {
  hubspot:
    '<g stroke="#ff7145" stroke-width="2.3" fill="#ff7145"><path d="M6 7l12 10m2-12v10m-9 12 7-8"/><circle cx="20" cy="18" r="6"/><circle cx="20" cy="18" r="3" fill="white" stroke="none"/><circle cx="20" cy="5" r="1.8"/><circle cx="5" cy="6" r="2"/><circle cx="11" cy="27" r="1.5"/></g>',
  gmail:
    '<path fill="#4285f4" d="M2 9v16q0 2 2 2h4V13Z"/><path fill="#34a853" d="M30 9v16q0 2-2 2h-4V13Z"/><path fill="#ea4335" d="M8 6l8 6 8-6v8l-8 6-8-6Z"/><path fill="#c5221f" d="M2 10V8a3.5 3.5 0 0 1 5.6-2.3L8 6v8Z"/><path fill="#fbbc04" d="M30 10V8a3.5 3.5 0 0 0-5.6-2.3L24 6v8Z"/>',
  slack: ['#36c5f0', '#2eb67d', '#ecb22e', '#e01e5a']
    .map(
      (c, i) =>
        `<g transform="rotate(${i * 90} 16 16)" fill="${c}"><rect x="1" y="8.5" width="14" height="6.5" rx="3.25"/><path d="M15 7.5h-3.25A3.25 3.25 0 1 1 15 4.25Z"/></g>`,
    )
    .join(''),
  sheets:
    '<path fill="#16a665" d="M5 4q0-2 2-2h12l8 8v18q0 2-2 2H7q-2 0-2-2Z"/><path fill="#89d4ac" d="M19 2v8h8Z"/><path fill="none" stroke="white" stroke-width="1.6" d="M10 15h12v10H10zM10 18h12M10 21.5h12M15 18v7"/>',
}
export const glyph = (name, symbol) =>
  Object.hasOwn(brands, name)
    ? `<svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">${brands[name]}</svg>`
    : icon(typeof symbol === 'string' && Object.hasOwn(icons, symbol) ? symbol : name, 23)
