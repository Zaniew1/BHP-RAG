export interface RagInterface {
  augmentPrompt(prompt: string): Promise<string>;
  ingestDocuments(folderPath: string): Promise<void>;
}
