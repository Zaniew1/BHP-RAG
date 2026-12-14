import { DatabaseSelectStoreChunkInterface } from "../interfaces/DatabaseSelectStoreChunkInterface";
import { StoreChunkInterface } from "../interfaces/StoreChunkInterface";
import { StoreDocInterface } from "../interfaces/StoreDocInterface";
import { VectorDBInterface } from "../interfaces/VectorDbInterface";

export class Vector implements VectorDBInterface {
  constructor(private dbInstance: VectorDBInterface) {}
  storeChunk(params: StoreChunkInterface): Promise<number> {
    return this.dbInstance.storeChunk(params);
  }
  storeDoc(params: StoreDocInterface) {
    return this.dbInstance.storeDoc(params);
  }
  searchSimilarChunks(embedding: number[], limit: number = 5): Promise<StoreChunkInterface[]> {
    return this.dbInstance.searchSimilarChunks(embedding, limit);
  }
  checkDocExistance(title: string) {
    return this.dbInstance.checkDocExistance(title);
  }
  cleanDatabase(): Promise<void> {
    return this.dbInstance.cleanDatabase();
  }
  getDocuments(): Promise<StoreDocInterface[]> {
    return this.dbInstance.getDocuments();
  }
  getDocumentChunks(id: number): Promise<DatabaseSelectStoreChunkInterface[]> {
    return this.dbInstance.getDocumentChunks(id);
  }
  getChunks(id: number[]): Promise<DatabaseSelectStoreChunkInterface[]> {
    return this.dbInstance.getChunks(id);
  }
  searchChunksByKeywords(query: string, limit: number = 5): Promise<DatabaseSelectStoreChunkInterface[]> {
    return this.dbInstance.searchChunksByKeywords(query, limit);
  }
}
