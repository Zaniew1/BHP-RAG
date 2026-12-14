import { DatabaseSelectStoreChunkInterface } from "./DatabaseSelectStoreChunkInterface";
import { StoreChunkInterface } from "./StoreChunkInterface";
import { StoreDocInterface } from "./StoreDocInterface";

export interface VectorDBInterface {
  storeChunk(params: StoreChunkInterface): Promise<number>;
  storeDoc(params: StoreDocInterface): Promise<number>;
  checkDocExistance(title: string): Promise<StoreDocInterface | null>;
  searchSimilarChunks(embedding: number[], limit: number): Promise<StoreChunkInterface[]>;
  cleanDatabase(): Promise<void>;
  getDocuments(): Promise<StoreDocInterface[]>;
  getDocumentChunks(id: number): Promise<DatabaseSelectStoreChunkInterface[]>;
  getChunks(id: number[]): Promise<DatabaseSelectStoreChunkInterface[]>;
  searchChunksByKeywords(query: string, limit: number): Promise<DatabaseSelectStoreChunkInterface[]>;
}
