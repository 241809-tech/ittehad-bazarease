import test from 'node:test'
import assert from 'node:assert/strict'
import { addLine, total, filterProducts, nextStep } from '../src/logic.js'
const p = {
  id: '4',
  name: 'Lawn',
  quantity: 2,
  colour: 'Rose',
  size: 'M',
  online_price: '12.30',
  available: true,
}
test('merge quantities within available stock', () => {
  const first = addLine([], p, 1)
  assert.equal(addLine(first, p, 1)[0].quantity, 2)
  assert.throws(() => addLine(first, p, 2))
  assert.throws(() => addLine([], p, 0))
  assert.equal(first[0].quantity, 1)
})
test('preserve reviewed price until accepted', () =>
  assert.equal(addLine(addLine([], p, 1), { ...p, online_price: 14 }, 1)[0].unit_price, 12.3))
test('amounts use paisa', () =>
  assert.equal(
    total([
      { unit_price: 0.1, quantity: 3 },
      { unit_price: 0.2, quantity: 1 },
    ]),
    0.5,
  ))
test('combine stock, price, size, colour and text', () => {
  assert.equal(
    filterProducts([p], { stock: 'Available', size: 'M', q: 'LA', colour: 'Rose', max: 13, min: 12 })
      .length,
    1,
  )
  for (const q of [{ stock: 'Sold out' }, { min: 13 }, { size: 'L' }, { colour: 'Blue' }])
    assert.equal(filterProducts([p], q).length, 0)
})
test('delivery requires dispatch and terminal states stop', () => {
  assert.equal(nextStep({ status: 'Ready', delivery_method: 'Pickup' }), 'Completed')
  assert.equal(nextStep({ status: 'Ready', delivery_method: 'Delivery' }), 'Dispatched')
  for (const status of ['Completed', 'Cancelled']) assert.equal(nextStep({ status }), undefined)
})
