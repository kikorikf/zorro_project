import { IAIService } from '../interfaces/IAIService';
import { AIValidationResult, Submission } from '../../types';

export class MockAIService implements IAIService {
  async validate(submission: Submission): Promise<AIValidationResult> {
    const gaps: string[] = [];

    if (!submission.title || submission.title.trim().length < 5)
      gaps.push('Название задачи слишком короткое или не заполнено');

    if (!submission.problemDescription || submission.problemDescription.trim().length < 100)
      gaps.push('Описание проблемы должно быть не менее 100 символов');

    if (!submission.desiredSolution || submission.desiredSolution.trim().length < 50)
      gaps.push('Раздел «Ожидаемое решение» не заполнен или слишком короткий');

    if (!submission.businessRules || submission.businessRules.trim().length < 10)
      gaps.push('Бизнес-правила и ограничения не указаны');

    if (!submission.userStory || submission.userStory.trim().length < 20)
      gaps.push('User Story не сформулирована');

    if (!submission.userStoryFormula || submission.userStoryFormula.trim().length < 20)
      gaps.push('Формула User Story (Я, как... хочу... чтобы...) не заполнена');

    if (!submission.bvScore || submission.bvScore < 1)
      gaps.push('Не указана оценка бизнес-ценности (BV)');

    if (!submission.ctScore || submission.ctScore < 1)
      gaps.push('Не указана оценка срочности (CT)');

    if (!submission.rrScore || submission.rrScore < 1)
      gaps.push('Не указана оценка рисков/возможностей (RR)');

    if (!submission.justification || submission.justification.trim().length < 30)
      gaps.push('Обоснование оценок не заполнено — укажите цифры и расчёты');

    return {
      result: gaps.length === 0 ? 'PASS' : 'FAIL',
      gaps,
    };
  }
}
