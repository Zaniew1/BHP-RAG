import { EmbeddedChunkInterface } from "../interfaces/EmbbededChunkInterface";
import { EmbeddingModelInterface } from "../interfaces/EmbeddingModel";

export class EmbeddingClass implements EmbeddingModelInterface {
  constructor(private embedModel: EmbeddingModelInterface) {}
  async embedText(text: string): Promise<number[]> {
    return await this.embedModel.embedText(text);
  }
  async embedTexts(texts: string[]): Promise<EmbeddedChunkInterface[]> {
    return await this.embedModel.embedTexts(texts);
  }
}
