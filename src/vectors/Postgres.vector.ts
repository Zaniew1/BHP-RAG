import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { DATABASE_URL } from "../utils/constants";
import { VectorDBInterface } from "../interfaces/VectorDbInterface";
import { StoreDocInterface } from "../interfaces/StoreDocInterface";
import { StoreChunkInterface } from "../interfaces/StoreChunkInterface";
import { DatabaseSelectStoreChunkInterface } from "../interfaces/DatabaseSelectStoreChunkInterface";

export class PostgresVector implements VectorDBInterface {
  private adapter: PrismaPg;
  private prisma: PrismaClient;
  constructor() {
    this.adapter = new PrismaPg({ connectionString: DATABASE_URL });
    this.prisma = new PrismaClient({ adapter: this.adapter });
  }
  async storeChunk({ documentId, content, embedding, chunkIndex }: StoreChunkInterface) {
    const vectorString = `[${embedding.join(",")}]`;
    return this.prisma.$executeRawUnsafe(
      `
            INSERT INTO "DocumentChunk" ("documentId", "content", "chunkIndex", "embedding")
            VALUES ($1, $2, $3, $4::vector)
        `,
      documentId,
      content,
      chunkIndex,
      vectorString,
    );
  }
  async storeDoc({ title, content, sourcePath }: StoreDocInterface): Promise<number> {
    const result = await this.prisma.$queryRaw<{ id: number }[]>`
        INSERT INTO "Document" ("title", "content", "sourcePath")
        VALUES (${title}, ${content}, ${sourcePath}) RETURNING id`;
    return result[0].id;
  }

  async searchSimilarChunks(embedding: number[], limit = 5): Promise<StoreChunkInterface[]> {
    const embeddingString = `[${embedding.join(",")}]`;

    return this.prisma.$queryRawUnsafe(`
        SELECT id, content, "documentId", "chunkIndex"
        FROM "DocumentChunk"
        ORDER BY embedding <=> '${embeddingString}'::vector
        LIMIT ${limit};
    `);
  }
  async checkDocExistance(title: string): Promise<StoreDocInterface | null> {
    try {
      const existingDoc = await this.prisma.document.findFirst({ where: { title: title } });
      return existingDoc;
    } catch (err: any) {
      throw Error("Nie udało sie checkDocExistance w bazie, problem z bazą danych");
    }
  }
  async cleanDatabase(): Promise<void> {
    try {
      await this.prisma.documentChunk.deleteMany();
      await this.prisma.document.deleteMany();
    } catch (err: any) {
      throw Error("Nie udało sie cleanDatabase w bazie, problem z bazą danych");
    }
  }
  async getDocuments(): Promise<StoreDocInterface[]> {
    try {
      const documents = await this.prisma.document.findMany();
      return documents;
    } catch (err: any) {
      throw Error("Nie udało sie getDocuments w bazie, problem z bazą danych");
    }
  }
  async getDocumentChunks(id: number): Promise<DatabaseSelectStoreChunkInterface[]> {
    try {
      return await this.prisma.documentChunk.findMany({ where: { documentId: id } });
    } catch (err: any) {
      throw Error("Nie udało sie getDocumentChunks w bazie, problem z bazą danych");
    }
  }
  async getChunks(id: number[]): Promise<DatabaseSelectStoreChunkInterface[]> {
    try {
      return await this.prisma.documentChunk.findMany({
        where: {
          id: { in: id },
        },
      });
    } catch (err: any) {
      throw Error("Nie udało sie getChunks w bazie, problem z bazą danych");
    }
  }
  async searchChunksByKeywords(query: string, limit = 5): Promise<DatabaseSelectStoreChunkInterface[]> {
    try {
      return await this.prisma.$queryRawUnsafe(
        `
                SELECT id, content, "documentId", "chunkIndex"
                FROM "DocumentChunk"
                WHERE to_tsvector('simple', content) @@ plainto_tsquery('simple', $1)
                ORDER BY ts_rank(to_tsvector('simple', content), plainto_tsquery('simple', $1)) DESC
                LIMIT $2;
            `,
        query,
        limit,
      );
    } catch (err: any) {
      throw Error("Nie udało sie searchChunksByKeywords w bazie, problem z bazą danych");
    }
  }
}
