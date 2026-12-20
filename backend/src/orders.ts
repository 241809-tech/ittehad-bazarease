import { Controller, Injectable, Get, Patch, Body, Post, Param, Req, Module, ServiceUnavailableException } from '@nestjs/common'
import { IsBoolean, IsArray, ArrayMinSize, ArrayMaxSize, ValidateNested, Matches, IsIn, IsDefined, Min } from 'class-validator'
import { Type } from 'class-transformer'
import { SalesModule, SalesService, Line, sortLines, balance } from './sales'
import { Database, Sql, Row } from './database'
import { TextField, Optional, Public, Id, Price, valid, check, found, token, total, pick, fingerprint } from './common'

const phone = /^(?:\+92|0)3\d{9}$/
export class Checkout {
  @Matches(/^[a-zA-Z0-9_-]{16,100}$/) placement_key!: string
  @TextField() name!: string
  @Matches(phone) phone!: string
  @Optional() @IsIn(['Cash', 'Manual']) payment_preference?: string
  @IsIn(['Delivery', 'Pickup']) delivery_method!: string
  @Optional() @TextField(500) address?: string
  @Optional() @TextField(500) delivery_notes?: string
  @IsDefined() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => Line) items!: Line[]
}
class Contact {
  @Optional() @TextField() name?: string
  @Optional() @Matches(phone) phone?: string
  @Optional() @TextField(500) address?: string
  @Optional() @IsBoolean() active?: boolean
}
class Address {
  @TextField(500) address!: string
  @Optional() @TextField(500) delivery_notes?: string
}
class Transition {
  @IsIn(['Ready', 'Dispatched', 'Completed', 'Cancelled']) status!: string
  @Optional() @IsBoolean() handover?: boolean
}
export class Payment {
  @IsIn(['Cash', 'Manual']) method!: string
  @IsIn(['Successful', 'Failed']) status!: string
  @Optional() @TextField(128) reference?: string
  @Optional() @Matches(/^[a-zA-Z0-9_-]{16,100}$/) request_key?: string
  @Price() @Min(0.01) amount!: number
}
@Injectable()
export class SadaPayAdapter {
  start(): never { throw new ServiceUnavailableException('SadaPay is disabled. Choose cash or manual payment.') }
}

async function locked(tx: Sql, id: number) {
  return found(await tx.one('select * from orders where id=$1 for update', [id]))
}
function placement(order: Row): Row {
  return { ...pick(order, 'id status delivery_method total tracking_token'), notice: 'Placement does not reserve stock. Wait for owner confirmation. Delivery charges are separate.' }
}

@Injectable()
export class OrderService {
  constructor(private db: Database) { }
  async place(d: Checkout) {
    const lines = sortLines(d.items)
    valid(d.delivery_method !== 'Delivery' || (d.address?.trim().length || 0) >= 5, 'Delivery address required')
    const signature = fingerprint([d.name, d.phone, d.delivery_method, d.address, d.delivery_notes, d.payment_preference || 'Cash', lines.map(i => [i.product_id, i.quantity, i.unit_price])])
    return this.db.tx(async tx => {
      await tx.query('select pg_advisory_xact_lock(hashtext($1))', ['guest:' + d.placement_key])
      const previous = await tx.one('select * from orders where placement_key=$1', [d.placement_key])
      if (previous) {
        check(previous.fingerprint === signature, 'Placement key already used')
        return placement(previous)
      }
      const snapshots = []
      for (const i of lines) {
        const p = found(await tx.one(`select p.name,p.sku,p.online_price,i.quantity from products p join inventory i on p.id=i.product_id
          where p.id=$1 and active for share of p,i`, [i.product_id]))
        check(p.quantity >= i.quantity, 'Insufficient stock')
        check(Number(p.online_price) === i.unit_price, 'Review the latest online price')
        snapshots.push({ item_name: p.name, item_sku: p.sku, product_id: i.product_id, unit_price: p.online_price, quantity: i.quantity })
      }
      const customer = await tx.insert('customers', pick(d, 'name phone address'))
      const order = await tx.insert('orders', {
        customer_id: customer.id, payment_preference: d.payment_preference || 'Cash', total: total(snapshots), status: 'Pending',
        tracking_token: token(), fingerprint: signature, placement_key: d.placement_key, delivery_method: d.delivery_method
      })
      for (const s of snapshots) await tx.insert('order_items', { ...s, order_id: order.id })
      if (d.delivery_method === 'Delivery') await tx.insert('deliveries', { order_id: order.id, address: d.address, delivery_notes: d.delivery_notes, status: 'Pending' })
      return placement(order)
    })
  }
  async advance(id: number, d: Transition) {
    return this.db.tx(async tx => {
      const order = await locked(tx, id)
      const delivery = order.delivery_method === 'Delivery'
      const next: Record<string, string> = { Pending: 'Cancelled', Confirmed: 'Ready', Ready: delivery ? 'Dispatched' : 'Completed', Dispatched: 'Completed' }
      check(next[order.status] === d.status, 'Invalid transition. Accepted orders require an eligible sale void to cancel.')
      if (d.status === 'Completed') {
        check(d.handover && (await balance(tx, order.id)).covered, 'Record full payment and confirm handover')
        await tx.query('update sales set fulfilled_at=now() where order_id=$1', [id])
      }
      if (delivery) await tx.query('update deliveries set status=$2 where order_id=$1', [id, d.status === 'Completed' ? 'Delivered' : d.status])
      return tx.update('orders', order.id, { status: d.status })
    })
  }
}

@Injectable()
export class PaymentService {
  constructor(private db: Database) { }
  async record(id: number, d: Payment, user: Row) {
    return this.db.tx(async tx => {
      const order = await locked(tx, id)
      valid(!!d.reference || !!d.request_key, 'Supply a receipt reference or a unique request_key')
      const reference = d.reference?.trim() ?? null
      const requestKey = d.request_key ?? null
      const prior = await tx.one('select * from payments where reference=$1 or request_key=$2', [reference, requestKey])
      if (prior) {
        check(prior.reference === reference && prior.request_key === requestKey &&
          Number(prior.order_id) === id && prior.method === d.method && Number(prior.amount) === d.amount && prior.status === d.status, 'Conflicting payment reference')
        return prior
      }
      check(['Confirmed', 'Ready', 'Dispatched'].includes(order.status), 'Order cannot take payments')
      check(Number((await balance(tx, order.id)).outstanding) >= d.amount, 'Payment exceeds outstanding amount')
      return tx.insert('payments', { order_id: id, user_id: user.id, reference, request_key: requestKey, ...pick(d, 'amount method status') })
    })
  }
}
@Controller()
class OrderController {
  constructor(private db: Database, private service: OrderService, private sales: SalesService,
    private payments: PaymentService, private adapter: SadaPayAdapter) { }
  @Public() @Post('orders') place(@Body() d: Checkout) { return this.service.place(d) }
  @Public() @Get('orders/track/:token') async track(@Param('token') t: string) {
    return this.db.tx(async tx => {
      await tx.query('set transaction isolation level repeatable read')
      const order = found(await tx.one(`select id,status,total,delivery_method,
        (select sum(quantity) from order_items where order_id=orders.id) units from orders where tracking_token=$1`, [t]))
      const items = await tx.query(`select coalesce(l.item_name,p.name) as name,coalesce(l.item_sku,p.sku) as sku,l.quantity,l.unit_price
        from order_items l join products p on p.id=l.product_id where l.order_id=$1 order by l.id`, [order.id])
      return { ...order, items, payment_status: (await balance(tx, order.id)).payment_status }
    })
  }
  @Get('orders') list() { return this.db.sql.query('select o.*,c.name,c.phone from orders o join customers c on c.id=o.customer_id order by o.id desc') }
  @Get('orders/:id') async detail(@Id() id: number) {
    const tx = this.db.sql
    const order = found(await tx.one('select * from orders where id=$1', [id]))
    return {
      ...order, customer: await tx.one('select * from customers where id=$1', [order.customer_id]),
      items: await tx.query('select l.*,coalesce(l.item_name,p.name) as name,coalesce(l.item_sku,p.sku) as sku from order_items l join products p on p.id=l.product_id where l.order_id=$1', [id]),
      delivery: await tx.one('select * from deliveries where order_id=$1', [id]) || null,
      sale: await tx.one('select id,status from sales where order_id=$1', [id]) || null, balance: await balance(tx, order.id)
    }
  }
  @Post('orders/:id/confirm') confirm(@Id() id: number, @Req() req: any) { return this.sales.confirm(req.user, undefined, id) }
  @Post('orders/:id/status') advance(@Id() id: number, @Body() d: Transition) { return this.service.advance(id, d) }
  @Patch('orders/:id/delivery') address(@Id() id: number, @Body() d: Address) {
    return this.db.tx(async tx => {
      const order = await locked(tx, id)
      check(order.delivery_method === 'Delivery' && ['Pending', 'Confirmed', 'Ready'].includes(order.status), 'Delivery address is locked')
      valid(d.address.trim().length >= 5, 'Address too short')
      return tx.one('update deliveries set address=$2,delivery_notes=coalesce($3,delivery_notes) where order_id=$1 returning *', [id, d.address, d.delivery_notes ?? null])
    })
  }
  @Get('customers') customers() { return this.db.sql.query('select * from customers order by id desc') }
  @Get('customers/:id') history(@Id() id: number) { return this.db.sql.query('select * from orders where customer_id=$1 order by id desc', [id]) }
  @Patch('customers/:id') async contact(@Id() id: number, @Body() d: Contact) {
    return this.db.tx(async tx => {
      found(await tx.one('select id from customers where id=$1 for update', [id]))
      const orders = await tx.query('select status from orders where customer_id=$1 order by id for update', [id])
      if (d.name !== undefined || d.phone !== undefined || d.address !== undefined) {
        check(!orders.length || orders.some(o => ['Pending', 'Confirmed', 'Ready'].includes(o.status)), 'Contact details are locked after fulfilment or cancellation')
      }
      return tx.update('customers', String(id), pick(d, 'name phone address active'))
    })
  }
  @Post('orders/:id/payments') pay(@Id() id: number, @Body() d: Payment, @Req() req: any) { return this.payments.record(id, d, req.user) }
  @Get('orders/:id/payments') async historyPayments(@Id() id: number) {
    return { balance: found(await balance(this.db.sql, String(id))), history: await this.db.sql.query('select * from payments where order_id=$1 order by id', [id]) }
  }
  @Public() @Post('payments/sadapay') disabled() { return this.adapter.start() }
}
@Module({ imports: [SalesModule], controllers: [OrderController], providers: [OrderService, PaymentService, SadaPayAdapter] })
export class OrderModule { }
