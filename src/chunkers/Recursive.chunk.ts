import { ChunkStrategyInterface } from "../interfaces/ChunkStrategyInterface";
import { DocumentLoadInterface } from "../interfaces/DocumentLoadInterface";
import { EmbeddedChunkInterface } from "../interfaces/EmbbededChunkInterface";

export class RecursiveChunkStrategy implements ChunkStrategyInterface {
  constructor(
    public CHUNK_SIZE: number = 1000,
    public OVERLAP: number = 150,
    public SEPARATORS: string[] = ["\n\n", "\n", ". ", " ", ""],
  ) {}

  chunkDocuments(docs: DocumentLoadInterface[]): DocumentLoadInterface[] {
    return docs.map((doc) => {
      const chunkSize = this.CHUNK_SIZE;
      const overlap = this.OVERLAP;

      if (chunkSize <= overlap) {
        throw new Error("CHUNK_SIZE must be greater than OVERLAP");
      }

      const pieces = this.splitText(doc.content, this.SEPARATORS);
      const merged = this.mergePieces(pieces, chunkSize, overlap);

      const chunks: EmbeddedChunkInterface[] = merged.map((chunk) => ({
        content: chunk,
        vector: [],
      }));

      return {
        ...doc,
        chunks,
      };
    });
  }

  private splitText(text: string, separators: string[]): string[] {
    if (text.length <= this.CHUNK_SIZE) {
      return text.trim() ? [text] : [];
    }

    const [separator, ...rest] = separators;

    if (separator === undefined) {
      return [text];
    }

    if (separator === "") {
      const pieces: string[] = [];
      for (let start = 0; start < text.length; start += this.CHUNK_SIZE) {
        pieces.push(text.slice(start, start + this.CHUNK_SIZE));
      }
      return pieces;
    }

    const parts = text.split(separator).filter(Boolean);

    if (parts.length <= 1) {
      return this.splitText(text, rest);
    }

    const pieces: string[] = [];
    for (const [index, part] of parts.entries()) {
      const isLast = index === parts.length - 1;
      const piece = isLast ? part : part + separator;
      if (piece.length <= this.CHUNK_SIZE) {
        if (piece.trim()) {
          pieces.push(piece);
        }
        continue;
      }
      pieces.push(...this.splitText(piece, rest));
    }
    return pieces;
  }

  private mergePieces(pieces: string[], chunkSize: number, overlap: number): string[] {
    const chunks: string[] = [];
    let current: string[] = [];
    let currentLength = 0;

    for (const piece of pieces) {
      if (currentLength + piece.length > chunkSize && current.length > 0) {
        chunks.push(current.join("").trim());

        while (current.length > 0 && (currentLength > overlap || currentLength + piece.length > chunkSize)) {
          currentLength -= current[0].length;
          current.shift();
        }
      }
      current.push(piece);
      currentLength += piece.length;
    }

    if (current.length > 0) {
      const last = current.join("").trim();
      if (last) {
        chunks.push(last);
      }
    }

    return chunks.filter(Boolean);
  }
}
