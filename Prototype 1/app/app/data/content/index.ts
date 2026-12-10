import type { TaskContent } from "../types";
import { saddleA } from "./saddle-a";
import { saddleB } from "./saddle-b";

export const contents: Record<string, TaskContent> = { [saddleA.taskId]: saddleA, [saddleB.taskId]: saddleB };

export function contentFor(taskId: string): TaskContent | undefined {
  return contents[taskId];
}
