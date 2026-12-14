export interface LLMModelInterface {
  generateAnswerWithRag(prompt: string, context: string): Promise<string>;
  generateAnswerWithoutRag(prompt: string): Promise<string>;
}
