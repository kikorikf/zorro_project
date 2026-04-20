export interface Submission {
  id: string;
  status: string;
  title: string;
  authorName: string;
  department: string;
  contact: string;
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
  aiResult?: string;
  aiGaps?: string[];
  jiraKey?: string;
}

export interface AIValidationResult {
  result: 'PASS' | 'FAIL';
  gaps: string[];
}
