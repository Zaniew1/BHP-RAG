import { QdrantClient } from "@qdrant/js-client-rest";
import { EMBEDDING_DIMENSIONS, QDRANT_API_KEY, QDRANT_URL } from "../utils/constants";
import { VectorDBInterface } from "../interfaces/VectorDbInterface";
import { StoreDocInterface } from "../interfaces/StoreDocInterface";
import { StoreChunkInterface } from "../interfaces/StoreChunkInterface";
import { DatabaseSelectStoreChunkInterface } from "../interfaces/DatabaseSelectStoreChunkInterface";

const DOCUMENTS_COLLECTION = "documents";
const CHUNKS_COLLECTION = "document_chunks";

export class QdrantVector implements VectorDBInterface {
  private client: QdrantClient;
  private collectionsReady: Promise<void> | null = null;
  private lastId = Date.now();
  constructor() {
    this.client = new QdrantClient({
      url: QDRANT_URL,
      apiKey: QDRANT_API_KEY || undefined,
    });
  }

  async storeChunk({ documentId, content, embedding, chunkIndex }: StoreChunkInterface): Promise<number> {
    try {
      await this.ensureCollections();
      const id = this.nextId();

      await this.client.upsert(CHUNKS_COLLECTION, {
        wait: true,
        points: [
          {
            id,
            vector: embedding,
            payload: { documentId, content, chunkIndex },
          },
        ],
      });
      return id;
    } catch (err: any) {
      throw Error("Nie udało sie storeChunk w bazie, problem z bazą danych");
    }
  }
  async storeDoc({ title, content, sourcePath }: StoreDocInterface): Promise<number> {
    try {
      await this.ensureCollections();
      const id = this.nextId();

      await this.client.upsert(DOCUMENTS_COLLECTION, {
        wait: true,
        points: [
          {
            id,
            vector: [1],
            payload: { title, content, sourcePath },
          },
        ],
      });
      return id;
    } catch (err: any) {
      throw Error("Nie udało sie storeDoc w bazie, problem z bazą danych");
    }
  }

  async searchSimilarChunks(embedding: number[], limit = 5): Promise<StoreChunkInterface[]> {
    try {
      await this.ensureCollections();

      const result = await this.client.query(CHUNKS_COLLECTION, {
        query: embedding,
        limit,
        with_payload: true,
      });
      return result.points.map((point) => this.toStoreChunk(point.id, point.payload));
    } catch (err: any) {
      throw Error("Nie udało sie searchSimilarChunks w bazie, problem z bazą danych");
    }
  }
  async checkDocExistance(title: string): Promise<StoreDocInterface | null> {
    try {
      await this.ensureCollections();

      const result = await this.client.scroll(DOCUMENTS_COLLECTION, {
        filter: { must: [{ key: "title", match: { value: title } }] },
        limit: 1,
        with_payload: true,
      });

      const existingDoc = result.points[0];
      if (!existingDoc) return null;

      return this.toStoreDoc(existingDoc.id, existingDoc.payload);
    } catch (err: any) {
      throw Error("Nie udało sie checkDocExistance w bazie, problem z bazą danych");
    }
  }
  async cleanDatabase(): Promise<void> {
    try {
      for (const collection of [CHUNKS_COLLECTION, DOCUMENTS_COLLECTION]) {
        const { exists } = await this.client.collectionExists(collection);
        if (exists) {
          await this.client.deleteCollection(collection);
        }
      }
      this.collectionsReady = null;
      await this.ensureCollections();
    } catch (err: any) {
      throw Error("Nie udało sie cleanDatabase w bazie, problem z bazą danych");
    }
  }
  async getDocuments(): Promise<StoreDocInterface[]> {
    try {
      await this.ensureCollections();
      const points = await this.scrollAll(DOCUMENTS_COLLECTION);
      return points.map((point) => this.toStoreDoc(point.id, point.payload));
    } catch (err: any) {
      throw Error("Nie udało sie getDocuments w bazie, problem z bazą danych");
    }
  }
  async getDocumentChunks(id: number): Promise<DatabaseSelectStoreChunkInterface[]> {
    try {
      await this.ensureCollections();

      const points = await this.scrollAll(CHUNKS_COLLECTION, {
        must: [{ key: "documentId", match: { value: id } }],
      });
      return points
        .map((point) => this.toDatabaseChunk(point.id, point.payload))
        .sort((a, b) => a.chunkIndex - b.chunkIndex);
    } catch (err: any) {
      throw Error("Nie udało sie getDocumentChunks w bazie, problem z bazą danych");
    }
  }
  async getChunks(id: number[]): Promise<DatabaseSelectStoreChunkInterface[]> {
    try {
      await this.ensureCollections();

      const points = await this.client.retrieve(CHUNKS_COLLECTION, {
        ids: id,
        with_payload: true,
      });
      return points.map((point) => this.toDatabaseChunk(point.id, point.payload));
    } catch (err: any) {
      throw Error("Nie udało sie getChunks w bazie, problem z bazą danych");
    }
  }
  async searchChunksByKeywords(query: string, limit = 5): Promise<DatabaseSelectStoreChunkInterface[]> {
    try {
      await this.ensureCollections();

      const result = await this.client.scroll(CHUNKS_COLLECTION, {
        filter: { must: [{ key: "content", match: { text: query } }] },
        limit,
        with_payload: true,
      });
      return result.points.map((point) => this.toDatabaseChunk(point.id, point.payload));
    } catch (err: any) {
      throw Error("Nie udało sie searchChunksByKeywords w bazie, problem z bazą danych");
    }
  }

  private ensureCollections(): Promise<void> {
    if (!this.collectionsReady) {
      this.collectionsReady = this.createCollections().catch((err) => {
        this.collectionsReady = null;
        throw err;
      });
    }
    return this.collectionsReady;
  }
  private async createCollections(): Promise<void> {
    const { exists: chunksExist } = await this.client.collectionExists(CHUNKS_COLLECTION);
    if (!chunksExist) {
      await this.client.createCollection(CHUNKS_COLLECTION, {
        vectors: { size: EMBEDDING_DIMENSIONS, distance: "Cosine" },
      });
      await this.client.createPayloadIndex(CHUNKS_COLLECTION, {
        field_name: "documentId",
        field_schema: "integer",
        wait: true,
      });
      await this.client.createPayloadIndex(CHUNKS_COLLECTION, {
        field_name: "content",
        field_schema: "text",
        wait: true,
      });
    }

    const { exists: documentsExist } = await this.client.collectionExists(DOCUMENTS_COLLECTION);
    if (!documentsExist) {
      await this.client.createCollection(DOCUMENTS_COLLECTION, {
        vectors: { size: 1, distance: "Dot" },
      });
      await this.client.createPayloadIndex(DOCUMENTS_COLLECTION, {
        field_name: "title",
        field_schema: "keyword",
        wait: true,
      });
    }
  }
  private async scrollAll(collection: string, filter?: Record<string, unknown>) {
    const points = [];
    let offset: string | number | undefined | null = undefined;

    do {
      const result = await this.client.scroll(collection, {
        filter,
        limit: 256,
        offset,
        with_payload: true,
      });
      points.push(...result.points);
      offset = result.next_page_offset as string | number | undefined | null;
    } while (offset !== null && offset !== undefined);

    return points;
  }
  private nextId(): number {
    this.lastId += 1;
    return this.lastId;
  }
  private toStoreDoc(id: string | number, payload?: Record<string, unknown> | null): StoreDocInterface {
    return {
      id: Number(id),
      title: String(payload?.title ?? ""),
      content: String(payload?.content ?? ""),
      sourcePath: String(payload?.sourcePath ?? ""),
    };
  }
  private toStoreChunk(id: string | number, payload?: Record<string, unknown> | null): StoreChunkInterface {
    return {
      id: Number(id),
      documentId: Number(payload?.documentId ?? 0),
      content: String(payload?.content ?? ""),
      embedding: [],
      chunkIndex: Number(payload?.chunkIndex ?? 0),
    };
  }
  private toDatabaseChunk(
    id: string | number,
    payload?: Record<string, unknown> | null,
  ): DatabaseSelectStoreChunkInterface {
    return {
      id: Number(id),
      documentId: Number(payload?.documentId ?? 0),
      content: String(payload?.content ?? ""),
      chunkIndex: Number(payload?.chunkIndex ?? 0),
    };
  }
}
