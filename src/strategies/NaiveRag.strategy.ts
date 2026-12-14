import { embedding } from "../services/embedding.service";
import { llmModel } from "../services/llm.service";
import { EmbeddingModelInterface } from "../interfaces/EmbeddingModel";
import { VectorDBInterface } from "../interfaces/VectorDbInterface";
import { LLMModelInterface } from "../interfaces/LLMModelInterface";
import { StrategyInterface } from "../interfaces/StrategyInterface";
import { StoreChunkInterface } from "../interfaces/StoreChunkInterface";

class NaiveRag implements StrategyInterface {
  constructor(
    private embeddModel: EmbeddingModelInterface,
    private vectorDb: VectorDBInterface,
    private llmModel: LLMModelInterface,
  ) {}
  public async implement(prompt: string): Promise<string> {
    const embeddedPrompt = await this.embeddPrompt(prompt);
    const similarChunks = await this.findPromptSimilarities(embeddedPrompt);
    const context = similarChunks.map((chunk) => chunk.content).join("\n\n");
    const response = await this.llmModel.generateAnswerWithRag(prompt, context);
    return response;
  }
  private async embeddPrompt(prompt: string): Promise<number[]> {
    return await this.embeddModel.embedText(prompt);
  }
  private async findPromptSimilarities(embeddedPrompt: number[], numberOfResults = 5): Promise<StoreChunkInterface[]> {
    const results = await this.vectorDb.searchSimilarChunks(embeddedPrompt, numberOfResults);
    return results;
  }
}
