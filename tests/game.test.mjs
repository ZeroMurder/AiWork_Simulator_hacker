import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

// Load the same TS modules and local art imports that run in the browser.
const vite = await createServer({
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
after(() => vite.close())
const { createGame, buy, tick, launch, countInfected } = await vite.ssrLoadModule('/src/game/engine.ts')
const { defaultScenario, parseScenario } = await vite.ssrLoadModule('/src/game/config.ts')
const { variants, victoryPrize } = await vite.ssrLoadModule('/src/game/challenges.ts')

test('only available abilities and discovered, vulnerable targets can start a job', () => {
  const game = createGame(defaultScenario, undefined, 'classic', 25)
  const target = game.nodes[0].ip
  assert.equal(launch(game, 0, 'not a node'), game)
  assert.equal(launch(game, 0, game.nodes[game.found].ip), game)
  assert.equal(launch(game, 0, game.nodes.find(n => n.status === 'locked').ip), game)
  assert.equal(launch(game, 4, target), game)
  const first = launch(game, 0, target)
  assert.equal(launch(first, 0, game.nodes[1].ip), first)
  assert.equal(tick(first, 0), first)
  assert.equal(countInfected(tick(first, 3)), 0)
  const result = tick(first, 4)
  assert.equal(countInfected(result), 1)
  assert.equal(result.first, 0)
  assert.equal(launch(result, 0, target), result)
  assert.equal(countInfected(game), 0)
})

test('purchases charge the exact price; chain attacks have a traceable origin', () => {
  const game = createGame()
  assert.equal(buy(game, 'tool', 5), game)
  const equipped = buy(game, 'tool', 4)
  assert.equal(equipped.wallet, game.wallet - 950)
  const job = launch(equipped, 4, equipped.nodes[0].ip)
  const [origin, second, third] = job.job.targets
  const result = tick(job, 7)
  assert.equal(result.nodes[second].parent, origin)
  assert.equal(result.nodes[third].parent, second)
  assert.equal(result.wallet, equipped.wallet + job.job.reward + game.contract.reward)
  assert.equal(result.completed, 1)
  assert.equal(launch(result, 4, result.nodes.find(n => n.status === 'open').ip), result)
})

test('scenario files are declarative and reject invalid placements or impossible configurations', () => {
  const data = { version: 1, ...defaultScenario, materials: [{ type: 'map', x: 0.3, y: 0.5, red: true, text: 'A' }] }
  assert.deepEqual(parseScenario(JSON.stringify(data)).materials, data.materials)
  assert.throws(() => parseScenario('invalid'))
  assert.throws(() => parseScenario(JSON.stringify({ ...data, rules: { ...data.rules, count: 99 } })))
  assert.throws(() => parseScenario(JSON.stringify({ ...data, materials: [{ ...data.materials[0], x: 4 }] })))
  const buttons = Array(6).fill({ name: 'User', icon: 0, action: 5, message: '' })
  assert.throws(() => parseScenario(JSON.stringify({ ...data, buttons })))
})

test('headlines remain varied for a full hour of simulated time', () => {
  let game = createGame(defaultScenario, undefined, 'classic', 7821)
  for (let t = 0; t < 3600; t += 0.25) game = tick(game, 0.25)
  const headlines = game.news.map(n => n.text)
  assert.ok(headlines.length > 300)
  assert.equal(new Set(headlines).size, headlines.length)
  assert.ok(headlines.every(text => text && !text.includes('undefined')))
})

for (const mode of variants) {
  test(`${mode}: all board sizes can be completed without losing the origin`, () => {
    for (const count of [18, 24, 36, 48]) {
      const scenario = { ...defaultScenario, rules: { ...defaultScenario.rules, count, initial: 6000 } }
      let game = createGame(scenario, undefined, mode, count * 211)
      game = buy(buy(game, 'tool', 5), 'tool', 4)
      assert.equal(new Set(game.nodes.map(n => n.ip)).size, count)
      while (!game.won && game.elapsed < 500) {
        if (!game.job) {
          const target = game.nodes.slice(0, game.found).find(n => n.status === 'open')
          assert.ok(target)
          const slot = game.totalAttacks % 6
          game = launch(game, game.recharges[slot] > game.elapsed ? 0 : slot, target.ip)
          assert.ok(game.job.targets.every(id => id < game.found && game.nodes[id].status === 'open'))
        }
        game = tick(game, 0.75)
        for (let node of game.nodes.filter(n => n.status === 'infected')) {
          let hops = 0
          while (node.parent !== null) {
            node = game.nodes[node.parent]
            assert.ok(++hops <= count)
            assert.equal(node.status, 'infected')
          }
          assert.equal(node.id, game.first)
        }
      }
      assert.ok(game.won)
      assert.equal(countInfected(game), count)
      assert.ok(victoryPrize(game) > 0)
      const next = createGame(scenario, game, mode, count * 271)
      assert.equal(next.level, 2)
      assert.equal(next.wallet, game.wallet)
      assert.deepEqual(next.ranks, game.ranks)
      assert.notEqual(next.nodes[0].ip, game.nodes[0].ip)
    }
  })
}