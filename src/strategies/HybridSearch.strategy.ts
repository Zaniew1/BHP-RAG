import { embedding } from "../services/embedding.service";
import { llmModel } from "../services/llm.service";
import { EmbeddingModelInterface } from "../interfaces/EmbeddingModel";
import { VectorDBInterface } from "../interfaces/VectorDbInterface";
import { LLMModelInterface } from "../interfaces/LLMModelInterface";
import { StrategyInterface } from "../interfaces/StrategyInterface";
import { DatabaseSelectStoreChunkInterface } from "../interfaces/DatabaseSelectStoreChunkInterface";
import { StoreChunkInterface } from "../interfaces/StoreChunkInterface";

export class HybridSearchRag implements StrategyInterface {
  constructor(
    private embeddModel: EmbeddingModelInterface,
    private vectorDb: VectorDBInterface,
    private llmModel: LLMModelInterface,
  ) {}

  public async implement(prompt: string): Promise<string> {
    try {
      const embeddedPrompt = await this.embeddPrompt(prompt);
      const [semanticChunks, keywordChunks] = await Promise.all([
        this.findPromptSimilarities(embeddedPrompt, 10),
        this.findPromptKeywords(prompt, 10),
      ]);
      const fusedIds = this.fuseWithRRF([semanticChunks, keywordChunks]);
      const top5Ids = fusedIds.slice(0, 5);
      const fusedChunks = await this.vectorDb.getChunks(top5Ids);
      const context = fusedChunks.map((chunk: DatabaseSelectStoreChunkInterface) => chunk.content).join("\n\n");
      const response = await this.llmModel.generateAnswerWithRag(prompt, context);
      return response;
    } catch (e) {
      throw Error("Nie udało sie wygenerować");
    }
  }
  /**
   * Reciprocal Rank Fusion - łączy wiele list wyników w jeden ranking.
   * Chunk wysoko w obu listach (semantycznej i słownikowej) dostaje najwyższy wynik.
   */
  private fuseWithRRF(rankings: DatabaseSelectStoreChunkInterface[][], k = 60): number[] {
    const scores = new Map<number, number>();
    for (const ranking of rankings) {
      ranking.forEach((chunk, index) => {
        if (chunk.id === undefined) return;
        const currentScore = scores.get(chunk.id) ?? 0;
        scores.set(chunk.id, currentScore + 1 / (k + index + 1));
      });
    }
    return [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }
  private async embeddPrompt(prompt: string): Promise<number[]> {
    return await this.embeddModel.embedText(prompt);
  }
  private async findPromptSimilarities(embeddedPrompt: number[], numberOfResults = 5): Promise<StoreChunkInterface[]> {
    const results = await this.vectorDb.searchSimilarChunks(embeddedPrompt, numberOfResults);
    return results;
  }
  private async findPromptKeywords(prompt: string, numberOfResults = 5): Promise<DatabaseSelectStoreChunkInterface[]> {
    const results = await this.vectorDb.searchChunksByKeywords(prompt, numberOfResults);
    return results;
  }
}
