// The water a boat sails in: at each whole metre, how far the nearest shore is.

const { max, min, hypot, round, ceil } = Math;

export interface Point {
  x: number;
  y: number;
}

/** Something to keep off, in metres from the page's upper left corner. */
export interface Shore {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Water {
  /** Metres to the nearest shore, or edge. Less than nothing outside. */
  room(at: Point): number;
  /** Whether the straight way from `a` to `b` keeps `berth` metres off. From a tight spot, any way that opens will do. */
  clear(a: Point, b: Point, berth: number): boolean;
  /** The nearest place with `berth` metres of room, if there is one. */
  nearest(spot: Point, berth: number): Point | undefined;
  /** The same water, with a shoal marked in it. */
  shyOf(spot: Point): Water;
}

/** A page to sail on, in metres. */
export interface Chart {
  width: number;
  height: number;
  shores: Shore[];
}

export function chartWater({ width, height, shores }: Chart): Water {
  const w = ceil(width) + 1, h = ceil(height) + 1, rooms = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let room = min(x, y, width - x, height - y);
      for (const { left, top, right, bottom } of shores) {
        room = min(room, hypot(max(left - x, 0, x - right), max(top - y, 0, y - bottom)));
      }
      rooms[y * w + x] = room;
    }
  }
  return waters(width, height, rooms);
}

function waters(width: number, height: number, rooms: Float32Array): Water {
  const w = ceil(width) + 1, h = ceil(height) + 1;

  const room = ({ x, y }: Point) =>
    x >= 0 && y >= 0 && x <= width && y <= height ? rooms[round(y) * w + round(x)] : min(x, y, width - x, height - y);

  const clear = (a: Point, b: Point, berth: number) => {
    const steps = ceil(hypot(b.x - a.x, b.y - a.y)), tight = room(a);
    for (let i = 1; i <= steps; i++) {
      const here = room({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps });
      if (here < berth && here < tight + 0.3 * i) return false;
    }
    return true;
  };

  const nearest = (spot: Point, berth: number) => {
    if (room(spot) >= berth) return spot;
    let best: Point | undefined, least = Infinity;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const away = hypot(x - spot.x, y - spot.y);
        if (rooms[y * w + x] < berth || away >= least) continue;
        least = away;
        best = { x, y };
      }
    }
    return best;
  };

  const shyOf = (spot: Point) => {
    const marked = rooms.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) marked[y * w + x] -= max(0, 4 - hypot(x - spot.x, y - spot.y) / 2);
    }
    return waters(width, height, marked);
  };

  return { room, clear, nearest, shyOf };
}
