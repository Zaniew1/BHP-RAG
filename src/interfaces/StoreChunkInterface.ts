export interface StoreChunkInterface {
  id?: number;
  documentId: number;
  content: string;
  embedding: number[];
  chunkIndex: number;
}
