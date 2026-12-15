import { ChunkStrategyInterface } from "../interfaces/ChunkStrategyInterface";
import { DocumentLoadInterface } from "../interfaces/DocumentLoadInterface";
import { EmbeddedChunkInterface } from "../interfaces/EmbbededChunkInterface";
import { EmbeddingModelInterface } from "../interfaces/EmbeddingModel";

export class SemanticChunkStrategy implements ChunkStrategyInterface {
  constructor(
    public embeddModel: EmbeddingModelInterface,
    public PERCENTILE_THRESHOLD: number = 90,
    public BUFFER_SIZE: number = 1,
    public MAX_CHUNK_SIZE: number = 2000,
  ) {}

  async chunkDocuments(docs: DocumentLoadInterface[]): Promise<DocumentLoadInterface[]> {
    const percentile = this.PERCENTILE_THRESHOLD;

    if (percentile <= 0 || percentile >= 100) {
      throw new Error("PERCENTILE_THRESHOLD must be between 0 and 100");
    }

    return await Promise.all(
      docs.map(async (doc) => {
        const sentences = this.splitSentences(doc.content);

        if (sentences.length === 0) {
          return {
            ...doc,
            chunks: [],
          };
        }

        const distances = await this.sentenceDistances(sentences);
        const breakpoints = this.findBreakpoints(distances, percentile);
        const grouped = this.groupSentences(sentences, breakpoints);

        const chunks: EmbeddedChunkInterface[] = grouped.map((chunk) => ({
          content: chunk,
          vector: [],
        }));

        return {
          ...doc,
          chunks,
        };
      }),
    );
  }

  private splitSentences(text: string): string[] {
    return text
      .split(/(?<=[.!?])\s+|\n{2,}/)
      .map((sentence) => sentence.trim())
      .filter(Boolean);
  }

  private async sentenceDistances(sentences: string[]): Promise<number[]> {
    if (sentences.length < 2) {
      return [];
    }

    const buffered = sentences.map((_, index) => {
      const start = Math.max(0, index - this.BUFFER_SIZE);
      const end = Math.min(sentences.length, index + this.BUFFER_SIZE + 1);
      return sentences.slice(start, end).join(" ");
    });

    const embedded = await this.embeddModel.embedTexts(buffered);

    const distances: number[] = [];
    for (let i = 0; i < embedded.length - 1; i++) {
      distances.push(1 - this.cosineSimilarity(embedded[i].vector, embedded[i + 1].vector));
    }
    return distances;
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error("Cannot compare vectors of different length");
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private findBreakpoints(distances: number[], percentile: number): Set<number> {
    const breakpoints = new Set<number>();

    if (distances.length === 0) {
      return breakpoints;
    }

    const sorted = [...distances].sort((a, b) => a - b);
    const index = Math.min(sorted.length - 1, Math.ceil((percentile / 100) * sorted.length) - 1);
    const threshold = sorted[Math.max(0, index)];

    distances.forEach((distance, i) => {
      const isAboveThreshold = distance >= threshold && distance > 0;
      const isLocalMaximum = distance > (distances[i - 1] ?? 0) && distance >= (distances[i + 1] ?? 0);

      if (isAboveThreshold && isLocalMaximum) {
        breakpoints.add(i);
      }
    });
    return breakpoints;
  }

  private groupSentences(sentences: string[], breakpoints: Set<number>): string[] {
    const chunks: string[] = [];
    let current: string[] = [];
    let currentLength = 0;

    sentences.forEach((sentence, index) => {
      const exceedsMax = currentLength + sentence.length > this.MAX_CHUNK_SIZE;

      if (exceedsMax && current.length > 0) {
        chunks.push(current.join(" "));
        current = [];
        currentLength = 0;
      }

      current.push(sentence);
      currentLength += sentence.length + 1;

      if (breakpoints.has(index) && current.length > 0) {
        chunks.push(current.join(" "));
        current = [];
        currentLength = 0;
      }
    });

    if (current.length > 0) {
      chunks.push(current.join(" "));
    }

    return chunks.filter(Boolean);
  }
}
