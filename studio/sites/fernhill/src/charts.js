// Lazy chunk: the essay chart and the goal planner.
import { initEssayChart } from './essay-chart.js';
import { initPlanner } from './planner.js';

export function start() {
  initEssayChart();
  initPlanner();
}
