import { EmbeddedChunkInterface } from "./EmbbededChunkInterface";

export interface EmbeddingModelInterface {
  embedText(text: string): Promise<number[]>;
  embedTexts(texts: string[]): Promise<EmbeddedChunkInterface[]>;
}
