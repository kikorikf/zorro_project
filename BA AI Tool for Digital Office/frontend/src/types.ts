export type SubmissionStatus =
  | 'draft' | 'ai_failed' | 'submitted'
  | 'jira_created' | 'in_progress' | 'in_review' | 'done';

export interface Submission {
  id: string;
  status: SubmissionStatus;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  department: string;
  contact: string;
  title: string;
  problemDescription: string;
  affectedParties: string[];
  desiredSolution: string;
  businessRules: string;
  userStory: string;
  userStoryFormula: string;
  businessValue: string;
  bvScore: number;
  urgencyReason: string;
  ctScore: number;
  riskOpportunity: string;
  rrScore: number;
  justification: string;
  aiResult?: 'PASS' | 'FAIL';
  aiGaps?: string[];
  jiraKey?: string;
  jiraAssignee?: string | null;
  priorityOrder?: number;
  zorroInstanceId?: string;
}
