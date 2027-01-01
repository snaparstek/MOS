// The one definition of every tab in the two Google Sheets.
// The app is the only writer. Every row has a permanent `id` in column A.
// Changing a column list here and running `npm run init-sheets` adds the new columns.

export type Row = Record<string, string>;

export const MAIN = 'main';
export const COMMUNITY = 'community';

export interface Tab {
  sheet: typeof MAIN | typeof COMMUNITY;
  columns: string[]; // `id` is always first
}

const t = (columns: string, sheet: Tab['sheet'] = MAIN): Tab => ({ sheet, columns: ['id', ...columns.split(' ')] });

export const TABS = {
  // id = setting name: name, logo, color, vision, mission, slogan, pitch
  Mosed: t('value'),
  // id = the term's key in terms.ts, or "<key>.example" for its example. Holds only what this Mosed has reworded.
  Definitions: t('text'),
  // text is how the Mosed says it; meaning is what it looks like in practice.
  Values: t('text order meaning'),
  Plans: t('horizon text year_added'),
  Departments: t('name owner_id color'),
  People: t('name kind email director active pin_hash pin_fails locked_until invite_hash invite_expires super'),
  // A position is a set of roles held together by one person. All its roles have the position's holder.
  Positions: t('name holder_id'),
  // A role is a set of similar ownerships. reports_to is another role, or empty for a role directly under its department.
  Roles: t('name department_id reports_to holder_id temporary position_id'),
  // An item has no owner column: its owner is whoever holds its role.
  Items: t('name year copied_from type rhythm department_id role_id active live_quarter key_date mission_doc ends'),
  Goals: t('item_id year quarter target counts kind priority result'),
  TemplateTasks: t('item_id title usual_owner_id offset_days'),
  Tasks: t('title item_id owner_id source due_meeting start done times_missed personal day accepted created routine_id done_at'),
  Subtasks: t('task_id title time_frame done'),
  // pattern: day, week, 2weeks, month, year. calendar: the first date it is due, which sets the weekday, the day of the month or the yearly date.
  Recurrences: t('item_id title pattern calendar owner_id'),
  Meetings: t('type date year quarter leader_id step closed started_at'),
  CheckIns: t('meeting_id item_id owner_id status'),
  MeetingRatings: t('meeting_id person_id rating'),
  Debriefs: t('item_id worked change'),
  Issues: t('raised_by kind text rank stage meeting_id open created item_id task_id problem ideas'),
  Dreams: t('text target_year importance size x y links promoted_item'),
  Systems: t('title steps attached_kind attached_id'),
  FitRatings: t('person_id item_id zone competence passion'),
  Candidates: t('name role_id value_scores'),
  CandidateRatings: t('candidate_id item_id zone competence passion'),
  // The workshop: its state (id = name of the setting), its steps where they differ from the ones MOS comes with, what the team put on its list, and what each person answered.
  Workshop: t('value'),
  WorkshopSteps: t('kind title text minutes order on examples prompts checks notes phase'),
  WorkshopCards: t('list text by date type rhythm owner_id role department position level item_id card_id created note settled'),
  WorkshopAnswers: t('card_id person_id question value'),
  // id = "<year>:<key>", e.g. "5787:q1_start". Dates are civil ISO dates.
  Calendar: t('year key date'),
  // The community database lives in its own Sheet. Directors only.
  Community: t('name contact level level_suggested goal_level goal_touches focus_weeks notes', COMMUNITY),
  Touches: t('member_id date kind item_id logged_by synced', COMMUNITY),
} as const satisfies Record<string, Tab>;

export type TabName = keyof typeof TABS;

export const ITEM_TYPES = ['Project', 'Infrastructure', 'Product', 'Campaign', 'System'] as const;
export const RHYTHMS = ['Daily', 'Weekly', 'Monthly', 'Seasonal', 'Annual', 'One-time', 'As needed'] as const;
export const PERSON_KINDS = ['staff', 'volunteer', 'lay leader', 'donor'] as const;

/** Columns that never leave the server. */
export const SECRET_COLUMNS: Partial<Record<TabName, string[]>> = {
  People: ['pin_hash', 'pin_fails', 'locked_until', 'invite_hash', 'invite_expires'],
};

export const yes = (v: string | undefined) => v === 'yes';
export const yn = (b: boolean) => (b ? 'yes' : 'no');

/** Tabs that used to have another name. A Sheet that still uses the old one is renamed the next time the app opens it. */
export const OLD_TAB_NAMES: Record<string, TabName> = { Mosad: 'Mosed', Procedures: 'Systems' };
