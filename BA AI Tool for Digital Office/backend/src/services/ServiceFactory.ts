import { IAIService } from './interfaces/IAIService';
import { IJiraService } from './interfaces/IJiraService';
import { MockAIService } from './mocks/MockAIService';
import { MockJiraService } from './mocks/MockJiraService';

export function createAIService(): IAIService {
  if (process.env.AI_MOCK !== 'false') return new MockAIService();
  throw new Error('Real AI service not implemented yet (Iteration 2)');
}

export function createJiraService(): IJiraService {
  if (process.env.JIRA_MOCK !== 'false') return new MockJiraService();
  throw new Error('Real Jira service not implemented yet (Iteration 2)');
}
