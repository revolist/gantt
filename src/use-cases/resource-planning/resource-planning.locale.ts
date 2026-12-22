const english = {
  title: 'Pace Capacity',
  subtitle:
    'Bookings and available capacity for people, teams, and shared facilities',
  view: 'Planning view',
  tasks: 'Tasks',
  resources: 'Resources',
  scale: 'Capacity scale',
  day: 'Day',
  week: 'Week',
  month: 'Month',
  period: 'Capacity period',
  previous: 'Previous period',
  next: 'Next period',
  role: 'Filter by role',
  allRoles: 'All roles',
  autoLevel: 'Auto-level',
  undoLevel: 'Undo leveling',
  baseline: 'Baseline',
  criticalPath: 'Critical path',
  heatmap: 'Resource capacity heatmap',
  legend: 'Capacity legend',
  hint: 'Hover a cell for hours',
  resource: 'Resource',
  load: 'Load',
  teamTotal: 'Team total',
  partlyBooked: 'Partly booked',
  fullyBooked: 'Fully booked',
  overCapacity: 'Over capacity',
  free: 'Free',
  nonWorking: 'Non-working',
  unavailable: 'No working capacity',
  booking: '{booked} h booked of {capacity} h capacity',
  noConflicts: 'No allocation conflicts',
  leveling: '{moved} tasks moved · {conflicts} daily conflicts remain',
};

const portuguese: typeof english = {
  title: 'Pace Capacity',
  subtitle:
    'Reservas e capacidade disponível de pessoas, equipas e instalações partilhadas',
  view: 'Vista de planeamento',
  tasks: 'Tarefas',
  resources: 'Recursos',
  scale: 'Escala de capacidade',
  day: 'Dia',
  week: 'Semana',
  month: 'Mês',
  period: 'Período de capacidade',
  previous: 'Período anterior',
  next: 'Período seguinte',
  role: 'Filtrar por função',
  allRoles: 'Todas as funções',
  autoLevel: 'Nivelar automaticamente',
  undoLevel: 'Anular nivelamento',
  baseline: 'Plano de referência',
  criticalPath: 'Caminho crítico',
  heatmap: 'Mapa de capacidade dos recursos',
  legend: 'Legenda de capacidade',
  hint: 'Passe o cursor sobre uma célula para ver as horas',
  resource: 'Recurso',
  load: 'Carga',
  teamTotal: 'Total da equipa',
  partlyBooked: 'Reserva parcial',
  fullyBooked: 'Reserva total',
  overCapacity: 'Acima da capacidade',
  free: 'Livre',
  nonWorking: 'Fora do horário',
  unavailable: 'Sem capacidade de trabalho',
  booking: '{booked} h reservadas de {capacity} h disponíveis',
  noConflicts: 'Sem conflitos de alocação',
  leveling: 'Tarefas reagendadas: {moved} · Conflitos diários: {conflicts}',
};

export function resourcePlanningLocale(language: string) {
  return language.toLowerCase().split('-')[0] === 'pt'
    ? { labels: portuguese, locale: 'pt-PT' }
    : { labels: english, locale: 'en-GB' };
}

export const { labels, locale } = resourcePlanningLocale(
  typeof document === 'undefined' ? 'en' : document.documentElement.lang,
);

export function formatMessage(
  message: string,
  values: Readonly<Record<string, string>>,
) {
  return message.replace(
    /\{(\w+)\}/g,
    (token, key: string) => values[key] ?? token,
  );
}
