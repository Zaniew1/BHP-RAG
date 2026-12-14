import { EmbeddedChunkInterface } from "./EmbbededChunkInterface";

export interface DocumentLoadInterface {
  title: string;
  source: string;
  content: string;
  chunks?: EmbeddedChunkInterface[];
}
