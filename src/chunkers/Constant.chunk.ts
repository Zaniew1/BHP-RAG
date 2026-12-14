import { ChunkStrategyInterface } from "../interfaces/ChunkStrategyInterface";
import { DocumentLoadInterface } from "../interfaces/DocumentLoadInterface";
import { EmbeddedChunkInterface } from "../interfaces/EmbbededChunkInterface";

export class ConstantChunkStrategy implements ChunkStrategyInterface {
  constructor(
    private readonly CHUNK_SIZE: number = 1000,
    private readonly OVERLAP: number = 150,
  ) {}
  chunkDocuments(docs: DocumentLoadInterface[]): DocumentLoadInterface[] {
    return docs.map((doc) => {
      const words = doc.content.split(/\s+/).filter(Boolean);

      const chunkSize = this.CHUNK_SIZE;
      const overlap = this.OVERLAP;

      if (chunkSize <= overlap) {
        throw new Error("CHUNK_SIZE must be greater than OVERLAP");
      }

      const chunks: EmbeddedChunkInterface[] = [];

      let start = 0;
      while (start < words.length) {
        const end = Math.min(start + chunkSize, words.length);
        const chunk = words.slice(start, end).join(" ");
        chunks.push({
          content: chunk,
          vector: [],
        });
        start += chunkSize - overlap;
      }
      return {
        ...doc,
        chunks,
      };
    });
  }
}
