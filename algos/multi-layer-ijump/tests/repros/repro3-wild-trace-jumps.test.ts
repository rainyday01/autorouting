import { MultilayerIjump } from "algos/multi-layer-ijump/MultilayerIjump"
import { IJumpAutorouter } from "algos/infinite-grid-ijump-astar/v2"
import { test, expect } from "bun:test"
import type { SimpleRouteJson } from "solver-utils"

/**
 * Regression test for issue #92: "Multilayer Ijump: Remove wild trace jumps"
 *
 * The bug: when computing neighbors, the forward direction filter checked
 * `node.parent?.obstacleHit` instead of `node.obstacleHit`. This caused the
 * algorithm to incorrectly eliminate valid forward directions after a
 * perpendicular turn, leading to excessive zig-zag patterns ("wild jumps").
 *
 * The fix: change the filter to check `node.obstacleHit` (the current node's
 * own obstacle) instead of `node.parent?.obstacleHit` (the parent's obstacle).
 */

test("repro3: single-layer route around obstacle has no wild jumps", () => {
  const input: SimpleRouteJson = {
    layerCount: 1,
    bounds: { minX: -5, maxX: 5, minY: -5, maxY: 5 },
    obstacles: [
      {
        type: "rect",
        layers: ["top"],
        center: { x: 0, y: 0 },
        width: 1,
        height: 3,
        connectedTo: ["obstacle"],
      },
    ],
    connections: [
      {
        name: "test_connection",
        pointsToConnect: [
          { x: -4, y: 0, layers: ["top"], layer: "top" },
          { x: 4, y: 0, layers: ["top"], layer: "top" },
        ],
      },
    ],
  }

  const autorouter = new IJumpAutorouter({ input, MAX_ITERATIONS: 200 })
  const results = autorouter.solve()

  expect(results).toHaveLength(1)
  expect(results[0].solved).toBe(true)

  if (results[0].solved) {
    const route = results[0].route

    // The route should have a reasonable number of direction changes (≤ 4)
    // Wild jumps would cause many more direction changes
    let dirChanges = 0
    for (let i = 2; i < route.length; i++) {
      const prev = route[i - 1]
      const curr = route[i]
      const pprev = route[i - 2]
      const oldDx = prev.x - pprev.x
      const oldDy = prev.y - pprev.y
      const newDx = curr.x - prev.x
      const newDy = curr.y - prev.y
      const wasHorizontal = Math.abs(oldDx) > Math.abs(oldDy)
      const isHorizontal = Math.abs(newDx) > Math.abs(newDy)
      if (wasHorizontal !== isHorizontal) dirChanges++
    }

    expect(dirChanges).toBeLessThanOrEqual(4)
    expect(route.length).toBeLessThanOrEqual(6)
  }
})

test("repro3: multilayer route with obstacles has no wild jumps", () => {
  const input = {
    layerCount: 2,
    bounds: { minX: -8, maxX: 8, minY: -8, maxY: 8 },
    obstacles: [
      {
        type: "rect" as const,
        layers: ["top"],
        center: { x: -3, y: 0 },
        width: 2,
        height: 0.6,
        connectedTo: ["obs1"],
      },
      {
        type: "rect" as const,
        layers: ["top"],
        center: { x: 1, y: 0 },
        width: 2,
        height: 0.6,
        connectedTo: ["obs2"],
      },
      {
        type: "rect" as const,
        layers: ["top"],
        center: { x: -1, y: 2 },
        width: 0.6,
        height: 2,
        connectedTo: ["obs3"],
      },
    ],
    connections: [
      {
        name: "conn1",
        pointsToConnect: [
          { x: -6, y: 0, layers: ["top"], layer: "top" },
          { x: 6, y: 0, layers: ["bottom"], layer: "bottom" },
        ],
      },
    ],
  }

  const autorouter = new MultilayerIjump({
    input: input as any,
    MAX_ITERATIONS: 500,
  })

  const results = autorouter.solve()
  expect(results).toHaveLength(1)
  expect(results[0].solved).toBe(true)

  if (results[0].solved) {
    const route = results[0].route
    expect(route.length).toBeLessThanOrEqual(8)
  }
})
