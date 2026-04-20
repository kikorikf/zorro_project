import { JiraTicket, Submission } from '../../types';

export interface IJiraService {
  createTicket(submission: Submission): Promise<JiraTicket>;
  getTicketStatus(key: string): Promise<{ status: string; assignee: string | null }>;
}
