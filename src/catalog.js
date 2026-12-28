export const types = {
  trigger: ['Zap', 'Trigger', 'New lead', 'Form submitted'],
  condition: ['GitFork', 'Condition', 'Lead score', 'Score is 70 or higher'],
  hubspot: ['hubspot', 'HubSpot', 'Create deal', 'HubSpot'],
  slack: ['slack', 'Slack', 'Notify sales', '#sales-team'],
  gmail: ['gmail', 'Gmail', 'Send email', 'Nurture sequence'],
  sheets: ['sheets', 'Google Sheets', 'Log lead', 'Google Sheets'],
  request: ['Globe', 'HTTP request', 'HTTP request', 'GET'],
  delay: ['Clock', 'Delay', 'Wait', '5 minutes'],
  code: ['Code', 'Code', 'Transform', 'Process data'],
  database: ['Database', 'Database', 'Save record', 'Database'],
  custom: ['TextCursorInput', 'Custom content', 'Custom block', 'Double-click to add content'],
  note: ['StickyNote', 'Note', 'Note', 'Double-click to edit'],
}
export function node(type, x, y, id = crypto.randomUUID()) {
  const [, , label, description] = types[type]
  return { id, type, position: { x, y }, width: 222, height: 122, data: { label, description } }
}
export function sample() {
  const nodes = [
    node('trigger', 0, 0, '1'),
    node('condition', 314, 0, '2'),
    node('hubspot', 684, -147, '3'),
    node('slack', 998, -147, '4'),
    node('gmail', 684, 147, '5'),
    node('sheets', 998, 147, '6'),
  ]
  const edges = [
    ['1', '2'],
    ['2', '3', 'Yes'],
    ['2', '5', 'No'],
    ['3', '4'],
    ['5', '6'],
  ].map(([source, target, label], i) => ({ source, target, id: 'e' + i, label }))
  return { name: 'Lead routing', nodes, edges }
}
