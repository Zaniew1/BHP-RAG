import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { DATABASE_URL } from "../utils/constants";
import { VectorDBInterface } from "../interfaces/VectorDbInterface";
import { StoreDocInterface } from "../interfaces/StoreDocInterface";
import { StoreChunkInterface } from "../interfaces/StoreChunkInterface";
import { DatabaseSelectStoreChunkInterface } from "../interfaces/DatabaseSelectStoreChunkInterface";

const adapter = new PrismaPg({ connectionString: DATABASE_URL });
export const prisma = new PrismaClient({ adapter });
