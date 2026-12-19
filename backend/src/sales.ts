import { Body, Controller, Get, Post, Injectable, Module, Req } from '@nestjs/common'
import { Type } from 'class-transformer'
import { IsArray, ArrayMinSize, ArrayMaxSize, ValidateNested, Equals, Matches, IsDefined } from 'class-validator'
import { Database, Sql, Row } from './database'
import { Price, Positive, TextField, Reason, Id, Staff, Optional, check, valid, found, owner, total, fingerprint } from './common'

export class Line {
  @Positive() product_id!: number
  @Positive() quantity!: number
  @Price() unit_price!: number
}
class CounterLine extends Line { @Matches(/^[a-f0-9]{48}$/) qr_value!: string }
export class CounterSale {
  @Matches(/^[a-zA-Z0-9_-]{16,100}$/) request_key!: string
  @Equals(true) cash_received!: boolean
  @IsDefined() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => CounterLine) items!: CounterLine[]
}
class VoidSale extends Reason { @Optional() @TextField(400) refund_evidence?: string }
export function sortLines<T extends Line>(lines: T[]) {
  valid(new Set(lines.map(i => i.product_id)).size === lines.length, 'Combine duplicate product lines')
  return [...lines].sort((a, b) => a.product_id - b.product_id)
}
export async function balance(tx: Sql, id: string) {
  return tx.one(`select total, paid, refunded,
    case when status in ('Pending','Cancelled') then 0 else total-paid end as outstanding,
    status not in ('Pending','Cancelled') and paid>=total as covered,
    case when status='Cancelled' and refunded>0 then 'Refunded'
         when status in ('Pending','Cancelled') then 'NotDue'
         when paid>=total then 'Paid' when paid>0 then 'Partial' else 'Unpaid' end as payment_status
    from orders
    cross join lateral (select coalesce(sum(amount) filter(where status='Successful'),0) paid,
    coalesce(sum(amount) filter(where status='Refunded'),0) refunded
    from payments where order_id=orders.id) as p where orders.id=$1`, [id])
}
@Injectable()
export class SalesService {
  constructor(private db: Database) { }
  async receipt(tx: Sql, sale: Row) {
    const items = await tx.query('select product_id,sku,name,quantity,unit_price,remaining from sale_items where sale_id=$1 order by product_id', [sale.id])
    const payment = sale.order_id ? await balance(tx, sale.order_id) : {
      payment_status: sale.status === 'Confirmed' ? 'Paid' : 'Refunded',
      paid: sale.status === 'Confirmed' ? sale.total : '0.00',
      refunded: sale.status === 'Voided' ? sale.total : '0.00',
      outstanding: '0.00', covered: sale.status === 'Confirmed'
    }
    return {
      payment, id: sale.id, status: sale.status, order_id: sale.order_id, worker_id: sale.worker_id, total: sale.total,
      sold_at: sale.sold_at, fulfilled_at: sale.fulfilled_at, currency: 'PKR', items
    }
  }
  async confirm(user: Row, dto?: CounterSale, orderId?: number) {
    if (orderId !== undefined) owner(user)
    return this.db.tx(async tx => {
      let lines: Row[], key: string, signature: string
      if (orderId !== undefined) {
        const order = found(await tx.one('select * from orders where id=$1 for update', [orderId]))
        const existing = await tx.one('select * from sales where order_id=$1', [orderId])
        if (existing) return this.receipt(tx, existing)
        check(order.status === 'Pending', 'Order cannot be confirmed')
        lines = await tx.query('select * from order_items where order_id=$1 order by product_id', [orderId])
        key = 'order:' + orderId
        signature = order.fingerprint
      } else {
        valid(dto?.cash_received === true, 'Confirm cash receipt')
        lines = sortLines(dto!.items)
        signature = fingerprint([user.id, lines.map(i => [i.product_id, i.quantity, i.unit_price, i.qr_value])])
        key = 'counter:' + dto!.request_key
        await tx.query('select pg_advisory_xact_lock(hashtext($1))', [key])
        const existing = await tx.one('select * from sales where request_key=$1', [key])
        if (existing) {
          check(existing.fingerprint === signature, 'Request key already used for a different sale')
          return this.receipt(tx, existing)
        }
      }
      valid(lines.length, 'Empty sale')
      const entries = []
      for (const line of lines) {
        const p = found(await tx.one(`select p.*,i.quantity from products p join inventory i on i.product_id=p.id
          where p.id=$1 for update of p,i`, [line.product_id]))
        check(p.active && p.quantity >= line.quantity, 'Unavailable product or insufficient stock')
        if (!orderId) {
          check(await tx.one("select id from qr_records where product_id=$1 and qr_value=$2 and status='Active' for share", [p.id, line.qr_value]), 'Scan the current QR label')
          check(p.bargaining_flag || Number(p.online_price) === line.unit_price, 'Fixed-price item')
        }
        entries.push({
          product_id: p.id, sku: p.sku, name: p.name, quantity: line.quantity, unit_price: line.unit_price,
          unit_cost: p.cost_price, remaining: p.quantity - line.quantity
        })
      }
      const sale = await tx.insert('sales', { order_id: orderId, worker_id: user.id, request_key: key, fingerprint: signature, total: total(entries), status: 'Confirmed' })
      for (const row of entries) {
        const item = await tx.insert('sale_items', { sale_id: sale.id, ...row })
        await tx.query('update inventory set quantity=$2 where product_id=$1', [row.product_id, row.remaining])
        await tx.insert('stock_movements', { product_id: row.product_id, user_id: user.id, sale_item_id: item.id, delta: -row.quantity, reason: key, kind: 'Sale' })
      }
      if (orderId) await tx.update('orders', String(orderId), { status: 'Confirmed' })
      return this.receipt(tx, sale)
    })
  }
  async voidSale(id: number, d: VoidSale, user: Row) {
    owner(user)
    return this.db.tx(async tx => {
      const ref = found(await tx.one('select order_id from sales where id=$1', [id]))
      const order = ref.order_id ? await tx.one('select * from orders where id=$1 for update', [ref.order_id]) : null
      const sale = found(await tx.one('select * from sales where id=$1 for update', [id]))
      if (sale.status === 'Voided') return this.receipt(tx, sale)
      check(!sale.fulfilled_at && (!order || ['Confirmed', 'Ready'].includes(order.status)), 'Sale already dispatched or fulfilled')
      const paid = order ? (await balance(tx, order.id)).paid : sale.total
      check(!Number(paid) || d.refund_evidence, 'Reconcile the refund and supply evidence before voiding')
      if (order) {
        await tx.query("update payments set status='Refunded',refund_evidence=$2 where order_id=$1 and status='Successful'", [order.id, d.refund_evidence ?? null])
        await tx.query("update deliveries set status='Cancelled' where order_id=$1", [order.id])
        await tx.update('orders', order.id, { status: 'Cancelled' })
      }
      const lines = await tx.query('select * from sale_items where sale_id=$1 order by product_id', [id])
      for (const item of lines) {
        await tx.query('update inventory set quantity=quantity+$2 where product_id=$1', [item.product_id, item.quantity])
        await tx.insert('stock_movements', { product_id: item.product_id, user_id: user.id, sale_item_id: item.id, delta: item.quantity, reason: d.reason, kind: 'Reversal' })
      }
      const updated = await tx.one(`update sales set voided_at=now(),voided_by=$2,void_reason=$3,
        refund_evidence=$4,status='Voided' where id=$1 returning *`, [id, user.id, d.reason, d.refund_evidence ?? null])
      return this.receipt(tx, updated)
    })
  }
}
@Controller('sales')
class SalesController {
  constructor(private db: Database, private service: SalesService) { }
  @Staff() @Post() counter(@Body() d: CounterSale, @Req() req: any) { return this.service.confirm(req.user, d) }
  @Get() history() { return this.db.sql.query('select * from sales order by id desc') }
  @Get(':id') async receipt(@Id() id: number) { return this.service.receipt(this.db.sql, found(await this.db.sql.one('select * from sales where id=$1', [id]))) }
  @Post(':id/void') void(@Id() id: number, @Body() d: VoidSale, @Req() req: any) { return this.service.voidSale(id, d, req.user) }
  @Staff() @Post(':id/handover') async handover(@Id() id: number, @Req() req: any) {
    return this.service.receipt(this.db.sql, found(await this.db.sql.one(`update sales set fulfilled_at=coalesce(fulfilled_at,now())
      where id=$1 and status='Confirmed' and order_id is null and (worker_id=$2 or $3) returning *`, [id, req.user.id, req.user.role === 'Owner'])))
  }
}
@Module({ controllers: [SalesController], providers: [SalesService], exports: [SalesService] })
export class SalesModule { }
