import { AIValidationResult, Submission } from '../../types';

export interface IAIService {
  validate(submission: Submission): Promise<AIValidationResult>;
}
