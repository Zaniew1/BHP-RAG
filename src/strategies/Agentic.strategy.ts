import { embedding } from "../services/embedding.service";
import { llmModel } from "../services/llm.service";
import { EmbeddingModelInterface } from "../interfaces/EmbeddingModel";
import { StrategyInterface } from "../interfaces/StrategyInterface";
import { VectorDBInterface } from "../interfaces/VectorDbInterface";
import { LLMModelInterface } from "../interfaces/LLMModelInterface";
import { DatabaseSelectStoreChunkInterface } from "../interfaces/DatabaseSelectStoreChunkInterface";
import { StoreChunkInterface } from "../interfaces/StoreChunkInterface";

class AgenticRag implements StrategyInterface {
  public MAX_ITERATIONS = 3;
  constructor(
    private embeddModel: EmbeddingModelInterface,
    private vectorDb: VectorDBInterface,
    private llmModel: LLMModelInterface,
  ) {}

  /**
   * Agent sam decyduje czego jeszcze mu brakuje:
   * szuka -> ocenia zebrany kontekst -> dopytuje bazę nowym zapytaniem -> dopiero na końcu odpowiada.
   */
  public async implement(prompt: string): Promise<string> {
    try {
      const collectedChunks: DatabaseSelectStoreChunkInterface[] = [];
      const seenIds = new Set<number>();
      let currentQuery = prompt;

      for (let iteration = 0; iteration < this.MAX_ITERATIONS; iteration++) {
        const newChunks = await this.retrieve(currentQuery, 5);
        this.collectChunks(newChunks, collectedChunks, seenIds);

        const context = this.buildContext(collectedChunks);
        const nextQuery = await this.planNextQuery(prompt, context);

        if (nextQuery === null) {
          break;
        }
        currentQuery = nextQuery;
      }

      const context = this.buildContext(collectedChunks);
      const response = await this.llmModel.generateAnswerWithRag(prompt, context);
      return response;
    } catch (e) {
      throw Error("Nie udało sie wygenerować");
    }
  }
  /**
   * Pyta model czy zebrany kontekst wystarczy.
   * Zwraca null gdy wystarczy, albo kolejne zapytanie do bazy wektorowej.
   */
  private async planNextQuery(prompt: string, context: string): Promise<string | null> {
    const evaluationPrompt = `Jesteś agentem RAG. Oceń czy poniższy kontekst wystarczy, aby w pełni odpowiedzieć na pytanie użytkownika.

                                    Pytanie użytkownika: ${prompt}

                                    Zebrany kontekst:
                                    ${context}

                                    Jeżeli kontekst wystarcza, odpowiedz dokładnie jednym słowem: WYSTARCZY.
                                    Jeżeli czegoś brakuje, odpowiedz jednym zapytaniem wyszukiwania (po polsku), które pozwoli znaleźć brakującą informację.
                                    NIE PISZ NICZEGO INNEGO, NIE DODAWAJ WYJAŚNIEŃ, NIE ROZDZIELAJ WIERSZY`;

    const decision = await this.llmModel.generateAnswerWithoutRag(evaluationPrompt);
    const cleanedDecision = decision.trim();

    if (!cleanedDecision || cleanedDecision.toUpperCase().includes("WYSTARCZY")) {
      return null;
    }
    return cleanedDecision;
  }
  private collectChunks(
    newChunks: DatabaseSelectStoreChunkInterface[],
    collectedChunks: DatabaseSelectStoreChunkInterface[],
    seenIds: Set<number>,
  ): void {
    for (const chunk of newChunks) {
      if (chunk.id !== undefined && !seenIds.has(chunk.id)) {
        seenIds.add(chunk.id);
        collectedChunks.push(chunk);
      }
    }
  }
  private buildContext(chunks: DatabaseSelectStoreChunkInterface[]): string {
    return chunks.map((chunk) => chunk.content).join("\n\n");
  }
  private async retrieve(query: string, numberOfResults = 5): Promise<StoreChunkInterface[]> {
    const embeddedQuery = await this.embeddPrompt(query);
    return await this.findPromptSimilarities(embeddedQuery, numberOfResults);
  }
  private async embeddPrompt(prompt: string): Promise<number[]> {
    return await this.embeddModel.embedText(prompt);
  }
  private async findPromptSimilarities(embeddedPrompt: number[], numberOfResults = 5): Promise<StoreChunkInterface[]> {
    const results = await this.vectorDb.searchSimilarChunks(embeddedPrompt, numberOfResults);
    return results;
  }
}
