// The worker that finds the boat's way, while the page goes on moving. ask.ts is who talks to it.

import { findRoute, type Order, type Route, type Scene } from './routes.ts';

export interface Question {
  id: number;
  order: Order;
  scene: Scene;
}

export interface Answer {
  id: number;
  route: Route | undefined;
}

addEventListener('message', ({ data: { id, order, scene } }: MessageEvent<Question>) => {
  const answer: Answer = { id, route: findRoute(order, scene) };
  postMessage(answer);
});
