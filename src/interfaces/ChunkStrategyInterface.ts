import { DocumentLoadInterface } from "./DocumentLoadInterface";

export interface ChunkStrategyInterface {
  chunkDocuments(docs: DocumentLoadInterface[]): DocumentLoadInterface[] | Promise<DocumentLoadInterface[]>;
}
