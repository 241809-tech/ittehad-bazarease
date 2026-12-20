const {EntitySchema}=require('typeorm')
module.exports = [
  new EntitySchema({name:'staff', tableName:'staff', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    name: {type:"text"},
    email: {type:"text"},
    password_hash: {type:"text"},
    role: {type:"text"},
    active: {type:"boolean"},
    revision: {type:"integer"},
    created_at: {type:"timestamptz"}
  }}),
  new EntitySchema({name:'categories', tableName:'categories', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    name: {type:"text"},
    description: {type:"text"}
  }}),
  new EntitySchema({name:'products', tableName:'products', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    category_id: {type:"bigint"},
    sku: {type:"text"},
    design_code: {type:"text"},
    name: {type:"text"},
    description: {type:"text"},
    size: {type:"text"},
    colour: {type:"text"},
    online_price: {type:"numeric",precision:12,scale:2},
    cost_price: {type:"numeric",precision:12,scale:2},
    bargaining_flag: {type:"boolean"},
    active: {type:"boolean"},
    created_at: {type:"timestamptz"}
  }}),
  new EntitySchema({name:'product_images', tableName:'product_images', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    product_id: {type:"bigint"},
    image_url: {type:"text"},
    display_order: {type:"integer"}
  }}),
  new EntitySchema({name:'inventory', tableName:'inventory', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    product_id: {type:"bigint"},
    quantity: {type:"integer"}
  }}),
  new EntitySchema({name:'qr_records', tableName:'qr_records', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    product_id: {type:"bigint"},
    qr_value: {type:"text"},
    status: {type:"text"},
    assigned_at: {type:"timestamptz"}
  }}),
  new EntitySchema({name:'customers', tableName:'customers', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    name: {type:"text"},
    phone: {type:"text"},
    address: {type:"text",nullable:true},
    active: {type:"boolean"},
    created_at: {type:"timestamptz"}
  }}),
  new EntitySchema({name:'orders', tableName:'orders', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    customer_id: {type:"bigint"},
    placement_key: {type:"text"},
    tracking_token: {type:"text"},
    fingerprint: {type:"text"},
    total: {type:"numeric",precision:12,scale:2},
    status: {type:"text"},
    payment_preference: {type:"text"},
    delivery_method: {type:"text"},
    created_at: {type:"timestamptz"}
  }}),
  new EntitySchema({name:'order_items', tableName:'order_items', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    order_id: {type:"bigint"},
    product_id: {type:"bigint"},
    item_name: {type:"text",nullable:true},
    item_sku: {type:"text",nullable:true},
    quantity: {type:"integer"},
    unit_price: {type:"numeric",precision:12,scale:2}
  }}),
  new EntitySchema({name:'deliveries', tableName:'deliveries', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    order_id: {type:"bigint"},
    address: {type:"text"},
    delivery_notes: {type:"text"},
    status: {type:"text"}
  }}),
  new EntitySchema({name:'payments', tableName:'payments', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    order_id: {type:"bigint"},
    user_id: {type:"bigint"},
    method: {type:"text"},
    status: {type:"text"},
    amount: {type:"numeric",precision:12,scale:2},
    reference: {type:"text",nullable:true,unique:true},
    request_key: {type:"text",nullable:true,unique:true},
    refund_evidence: {type:"text",nullable:true},
    created_at: {type:"timestamptz"}
  }}),
  new EntitySchema({name:'sales', tableName:'sales', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    order_id: {type:"bigint",nullable:true},
    worker_id: {type:"bigint"},
    request_key: {type:"text"},
    fingerprint: {type:"text"},
    total: {type:"numeric",precision:12,scale:2},
    status: {type:"text"},
    sold_at: {type:"timestamptz"},
    fulfilled_at: {type:"timestamptz",nullable:true},
    voided_by: {type:"bigint",nullable:true},
    voided_at: {type:"timestamptz",nullable:true},
    void_reason: {type:"text",nullable:true},
    refund_evidence: {type:"text",nullable:true}
  }}),
  new EntitySchema({name:'sale_items', tableName:'sale_items', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    sale_id: {type:"bigint"},
    product_id: {type:"bigint"},
    sku: {type:"text"},
    name: {type:"text"},
    quantity: {type:"integer"},
    unit_price: {type:"numeric",precision:12,scale:2},
    unit_cost: {type:"numeric",precision:12,scale:2},
    remaining: {type:"integer"}
  }}),
  new EntitySchema({name:'stock_movements', tableName:'stock_movements', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    product_id: {type:"bigint"},
    user_id: {type:"bigint"},
    sale_item_id: {type:"bigint",nullable:true},
    delta: {type:"integer"},
    reason: {type:"text"},
    kind: {type:"text"},
    created_at: {type:"timestamptz"}
  }}),
  new EntitySchema({name:'reports', tableName:'reports', columns:{
    id: {type:"bigint",primary:true,generated:"identity"},
    generated_by: {type:"bigint"},
    period_start: {type:"date"},
    period_end: {type:"date"},
    total_sales: {type:"numeric",precision:12,scale:2},
    estimated_profit: {type:"numeric",precision:12,scale:2},
    units_sold: {type:"bigint"},
    generated_at: {type:"timestamptz"}
  }}),
]
