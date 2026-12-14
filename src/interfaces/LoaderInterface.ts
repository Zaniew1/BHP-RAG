import { DocumentLoadInterface } from "./DocumentLoadInterface";

export interface LoaderInterface {
  parseDocuments(folderPath: string): Promise<DocumentLoadInterface[]>;
}
