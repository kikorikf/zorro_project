export type SubmissionStatus =
  | 'draft'
  | 'ai_failed'
  | 'submitted'
  | 'jira_created'
  | 'in_progress'
  | 'in_review'
  | 'done';

export type Department =
  | 'contact_center'
  | 'retail_sales'
  | 'online_sales'
  | 'tech'
  | 'other';

export type AffectedParty =
  | 'subscribers'
  | 'contact_center_operators'
  | 'branch_managers'
  | 'installers'
  | 'other';

export interface Submission {
  id: string;
  status: SubmissionStatus;
  createdAt: string;
  updatedAt: string;
  authorId?: string;

  // Раздел 1
  authorName: string;
  department: Department | '';
  contact: string;
  title: string;

  // Раздел 2
  problemDescription: string;
  affectedParties: AffectedParty[];

  // Раздел 3
  desiredSolution: string;
  businessRules: string;
  userStory: string;
  userStoryFormula: string;

  // Раздел 4
  businessValue: string;
  bvScore: number;
  urgencyReason: string;
  ctScore: number;
  riskOpportunity: string;
  rrScore: number;
  justification: string;

  // AI
  aiResult?: 'PASS' | 'FAIL';
  aiGaps?: string[];

  // ZorroBPM
  zorroInstanceId?: string;

  // Jira
  jiraKey?: string;
  jiraAssignee?: string | null;

  // Приоритет
  priorityOrder?: number;
  priorityComment?: string;

  // Схема
  diagramData?: string;
}

export interface User {
  id: string;
  email: string;
  password: string;
  role: 'business' | 'ba_analyst' | 'admin';
  name: string;
}

export interface AIValidationResult {
  result: 'PASS' | 'FAIL';
  gaps: string[];
}

export interface JiraTicket {
  key: string;
  url: string;
  status: string;
  assignee: string | null;
}
