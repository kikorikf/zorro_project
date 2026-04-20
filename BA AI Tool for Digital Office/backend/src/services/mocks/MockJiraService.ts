import { IJiraService } from '../interfaces/IJiraService';
import { JiraTicket, Submission } from '../../types';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export class MockJiraService implements IJiraService {
  private counter = 1000;

  async createTicket(submission: Submission): Promise<JiraTicket> {
    await sleep(600);
    const key = `BA-MOCK-${++this.counter}`;
    console.log(`[jira mock] created ticket ${key} for "${submission.title}"`);
    return {
      key,
      url: `https://jira.example.com/browse/${key}`,
      status: 'To Do',
      assignee: null,
    };
  }

  async getTicketStatus(key: string): Promise<{ status: string; assignee: string | null }> {
    await sleep(100);
    return { status: 'To Do', assignee: null };
  }
}
