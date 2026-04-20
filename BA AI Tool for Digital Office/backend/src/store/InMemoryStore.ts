import fs from 'fs';
import { Submission } from '../types';

class InMemoryStore {
  private submissions = new Map<string, Submission>();
  private priorities = new Map<string, string[]>();
  private diagrams = new Map<string, Buffer>();

  load(seedFile: string) {
    if (!fs.existsSync(seedFile)) return;
    const data: Submission[] = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    for (const s of data) {
      this.submissions.set(s.id, s);
    }
    console.log(`[store] loaded ${data.length} submissions from seed`);
  }

  getAllSubmissions(): Submission[] {
    return Array.from(this.submissions.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getSubmission(id: string): Submission | undefined {
    return this.submissions.get(id);
  }

  saveSubmission(s: Submission): Submission {
    s.updatedAt = new Date().toISOString();
    this.submissions.set(s.id, s);
    return s;
  }

  deleteSubmission(id: string) {
    this.submissions.delete(id);
  }

  getSubmissionByZorroInstance(instanceId: string): Submission | undefined {
    return Array.from(this.submissions.values()).find(s => s.zorroInstanceId === instanceId);
  }

  getPriorities(userId: string): string[] {
    return this.priorities.get(userId) ?? [];
  }

  savePriorities(userId: string, order: string[]) {
    this.priorities.set(userId, order);
  }

  saveDiagram(submissionId: string, data: Buffer) {
    this.diagrams.set(submissionId, data);
  }

  getDiagram(submissionId: string): Buffer | undefined {
    return this.diagrams.get(submissionId);
  }
}

export const store = new InMemoryStore();
