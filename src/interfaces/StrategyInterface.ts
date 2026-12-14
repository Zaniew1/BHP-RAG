export interface StrategyInterface {
  implement(prompt: string): Promise<string>;
}
